import L from 'leaflet';
import { apiGetStories } from '../js/api.js';
import { getAllStoriesFromDB, saveStory, isStorySaved, removeSavedStory } from '../js/db.js';
import { updateSavedBadge } from '../js/ui.js';

let mapInstance = null;

export async function renderStoriesView() {
  const token = localStorage.getItem('token');
  const main = document.getElementById('main');
  const isOnline = navigator.onLine;
  
  if (!token) {
    main.innerHTML = `
      <div class="container">
        <div class="card">
          <h1>Daftar Story Pengguna lain</h1>
          <p>Silakan login untuk melihat story lengkap.</p>
          <button class="btn" id="toLogin">Login</button>
          <button class="btn secondary" id="toRegister">Register</button>
        </div>
      </div>
    `;
    document.getElementById('toLogin').onclick = () => window.location.hash = '#/login';
    document.getElementById('toRegister').onclick = () => window.location.hash = '#/register';
    return;
  }

  main.innerHTML = `
    <div class="container">
      ${!isOnline ? '<div class="offline-indicator">📵 Mode Offline - Menampilkan data dari cache</div>' : ''}
      <div class="main-grid">
        <div>
          <div class="card">
            <h1>Daftar Story Pengguna lain</h1>
            <div id="storiesList" class="stories">
              <div class="loading">Memuat stories...</div>
            </div>
          </div>
        </div>
        <div class="card">
          <h2>Peta</h2>
          <div id="map"></div>
        </div>
      </div>
    </div>
  `;

  try {
    const res = await apiGetStories(token);
    const list = res.listStory || [];
    const container = document.getElementById('storiesList');

    if (mapInstance) mapInstance.remove();
    mapInstance = L.map("map").setView([-2.5, 118], 5);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(mapInstance);

    if (list.length === 0) {
      // If online API returns empty, try local cache
      if (!isOnline) {
        const localStories = await getAllStoriesFromDB();
        if (localStories.length > 0) {
          container.innerHTML = '<p><em>Menampilkan My Stories (offline)</em></p>';
          renderStoriesList(localStories, container, mapInstance);
          return;
        }
      }
      container.innerHTML = '<p>Tidak ada story.</p>';
    } else {
      await renderStoriesList(list, container, mapInstance); // ✅ TAMBAHKAN AWAIT
    }
  } catch (error) {
    console.error('Failed to load stories:', error);
    
    // Try to load from local IndexedDB
    try {
      const localStories = await getAllStoriesFromDB();
      const container = document.getElementById('storiesList');
      
      container.innerHTML = `
        <div class="offline-mode-notice">
          <p>⚠️ Tidak dapat memuat dari server</p>
          <p><small>Menampilkan My Stories dari penyimpanan lokal</small></p>
        </div>
      `;
      
      if (localStories.length > 0) {
        renderStoriesList(localStories, container, mapInstance, true);
      } else {
        container.innerHTML += '<p>Tidak ada story tersimpan.</p>';
      }
    } catch (dbError) {
      console.error('Failed to load from IndexedDB:', dbError);
      document.getElementById('storiesList').innerHTML = 
        '<p style="color: var(--danger);">Gagal memuat stories. Periksa koneksi internet Anda.</p>';
    }
  }
}

async function renderStoriesList(stories, container, map, isLocal = false) {
  container.innerHTML = ''; // Clear loading
  
  for (const story of stories) {
    const div = document.createElement('div');
    div.className = 'story-card card';
    
    const photoUrl = isLocal ? story.photoPreview : story.photoUrl;
    
    // ✅ CHECK IF STORY IS ALREADY SAVED
    const isSaved = isLocal ? false : await isStorySaved(story.id);
    
    div.innerHTML = `
      <div style="flex:1">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
          <strong>${story.name}</strong>
          ${!isLocal ? `
            <button class="btn small ${isSaved ? 'secondary' : ''}" data-story-id="${story.id}" data-saved="${isSaved}">
              ${isSaved ? '💾 Tersimpan' : '💾 Simpan'}
            </button>
          ` : ''}
        </div>
        <div style="font-size:0.85rem;color:var(--muted)">${new Date(story.createdAt).toLocaleString()}</div>
        <p>${story.description}</p>
        ${story.lat && story.lon ? `<div style="font-size:0.85rem;color:var(--muted)">📍 ${parseFloat(story.lat).toFixed(4)}, ${parseFloat(story.lon).toFixed(4)}</div>` : ''}
      </div>
      <div>
        ${photoUrl ? `<img src="${photoUrl}" alt="photo" style="width:120px;height:80px;object-fit:cover;border-radius:8px;" />` : ''}
      </div>
    `;
    container.appendChild(div);
    
    // ✅ ADD SAVE BUTTON EVENT LISTENER
    if (!isLocal) {
      const saveButton = div.querySelector(`[data-story-id="${story.id}"]`);
      saveButton.addEventListener('click', async () => {
        await handleSaveStory(story, saveButton);
      });
    }
    
    if (story.lat && story.lon) {
      L.marker([story.lat, story.lon]).addTo(map)
        .bindPopup(`<b>${story.name}</b><br>${story.description}${photoUrl ? `<br><img src="${photoUrl}" width="150" style="border-radius:4px;" alt="photo" />` : ''}`);
    }
  }
}

// ✅ HANDLE SAVE/UNSAVE STORY
async function handleSaveStory(story, button) {
  const isCurrentlySaved = button.dataset.saved === 'true';
  
  try {
    if (isCurrentlySaved) {
      // Unsave story
      await removeSavedStory(story.id);
      button.textContent = '💾 Simpan';
      button.classList.remove('secondary');
      button.dataset.saved = 'false';
      showSaveNotification('🗑️ Story dihapus dari saved', false);
    } else {
      // Save story
      await saveStory(story);
      button.textContent = '💾 Tersimpan';
      button.classList.add('secondary');
      button.dataset.saved = 'true';
      showSaveNotification('✅ Story disimpan!', true);
    }
    
    // Update saved badge count
    updateSavedBadge();
  } catch (error) {
    console.error('Error saving story:', error);
    alert('Gagal menyimpan story: ' + error.message);
  }
}

// ✅ SHOW SAVE NOTIFICATION
function showSaveNotification(message, isSuccess) {
  const notification = document.createElement('div');
  notification.className = `save-notification ${isSuccess ? 'success' : 'info'}`;
  notification.innerHTML = `
    <span>${message}</span>
  `;
  
  // Add styles if not exists
  if (!document.querySelector('#saveNotificationStyles')) {
    const styles = document.createElement('style');
    styles.id = 'saveNotificationStyles';
    styles.textContent = `
      .save-notification {
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 16px;
        border-radius: 8px;
        color: white;
        font-weight: 600;
        z-index: 10000;
        animation: slideInRight 0.3s ease-out;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
      }
      .save-notification.success {
        background: #4caf50;
      }
      .save-notification.info {
        background: #ff9800;
      }
      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
    `;
    document.head.appendChild(styles);
  }
  
  document.body.appendChild(notification);
  
  // Auto remove after 3 seconds
  setTimeout(() => {
    notification.style.animation = 'slideInRight 0.3s ease-out reverse';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

export default renderStoriesView;