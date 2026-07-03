import L from 'leaflet';
import { getAllStoriesFromDB, deleteStoryFromDB } from '../js/db.js';
import { navigate } from '../js/navigation.js';
import { notifyStoryDeleted } from '../js/notification.js'; 

let mapInstance = null;

export async function renderMyStoriesView() {
  const token = localStorage.getItem('token');
  const main = document.getElementById('main');
  
  if (!token) {
    alert('Silakan login terlebih dahulu.');
    navigate('#/login');
    return;
  }

  main.innerHTML = `
    <div class="container">
      <div class="main-grid">
        <div>
          <div class="card">
            <h1>📚 My Stories</h1>
            <p style="color: var(--muted); margin-bottom: 1rem;">
              Stories yang Anda buat, tersimpan di perangkat Anda
            </p>
            <div id="myStoriesList" class="stories">
              <div class="loading">Memuat stories...</div>
            </div>
          </div>
        </div>
        <div class="card">
          <h2>📍 Peta My Stories</h2>
          <div id="mapMyStories" style="height: 400px;"></div> 
        </div>
      </div>
    </div>
  `;

  try {
    const stories = await getAllStoriesFromDB();
    const container = document.getElementById('myStoriesList');

    // ✅ PERBAIKAN: Hapus map instance yang lama dengan benar
    if (mapInstance) {
      mapInstance.remove();
      mapInstance = null;
    }

    // ✅ PERBAIKAN: Initialize map dengan container yang benar
    const mapContainer = document.getElementById('mapMyStories');
    if (!mapContainer) {
      console.error('Map container not found');
      return;
    }

    // ✅ PERBAIKAN: Tunggu sampai DOM selesai render
    setTimeout(() => {
      try {
        mapInstance = L.map('mapMyStories').setView([-2.5, 118], 5);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 18,
        }).addTo(mapInstance);

        // ✅ PERBAIKAN: Add markers dan adjust viewport
        addMarkersToMap(stories, mapInstance);

        // ✅ PERBAIKAN: Trigger resize setelah map dibuat
        setTimeout(() => {
          mapInstance.invalidateSize();
        }, 100);

      } catch (mapError) {
        console.error('Error creating map:', mapError);
      }
    }, 100);

    if (stories.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2rem;">
          <p style="font-size: 1.1rem; color: var(--muted);">
            Belum ada story yang tersimpan
          </p>
          <button class="btn" id="goToAdd" style="margin-top: 1rem;">
            Tambah Story Pertama
          </button>
        </div>
      `;
      document.getElementById('goToAdd').addEventListener('click', () => {
        navigate('#/add-story');
      });
    } else {
      container.innerHTML = '';
      
      stories.reverse().forEach(story => {
        const div = document.createElement('div');
        div.className = 'story-card card';
        div.innerHTML = `
          <div style="flex:1">
            <strong>${story.name || 'Anonymous'}</strong>
            <div style="font-size:0.85rem;color:var(--muted)">
              ${new Date(story.createdAt).toLocaleString('id-ID')}
            </div>
            <p>${story.description}</p>
            ${story.lat && story.lon ? 
              `<div style="font-size:0.85rem;color:var(--muted)">
                📍 ${parseFloat(story.lat).toFixed(4)}, ${parseFloat(story.lon).toFixed(4)}
              </div>` : ''
            }
          </div>
          <div>
            ${story.photoPreview ? 
              `<img src="${story.photoPreview}" alt="photo" style="width:120px;height:80px;object-fit:cover;border-radius:8px;" />` :
              '<div style="width:120px;height:80px;background:#e5e7eb;border-radius:8px;"></div>'
            }
            <button class="btn btn-danger small" data-id="${story.id}" style="width:100%;margin-top:8px;">
              🗑️ Hapus
            </button>
          </div>
        `;
        
        // Delete button handler
        const deleteBtn = div.querySelector(`[data-id="${story.id}"]`);
        deleteBtn.addEventListener('click', async () => {
          if (confirm('Yakin ingin menghapus story ini?')) {
            try {
              await deleteStoryFromDB(story.id);
              notifyStoryDeleted(); 
              alert('Story berhasil dihapus!');
              renderMyStoriesView();
            } catch (error) {
              console.error('Error deleting story:', error);
              alert('Gagal menghapus story: ' + error.message);
            }
          }
        });

        container.appendChild(div);
      });
    }
  } catch (error) {
    console.error('Error loading my stories:', error);
    document.getElementById('myStoriesList').innerHTML = `
      <p style="color: var(--danger);">Gagal memuat stories: ${error.message}</p>
    `;
  }
}

// ✅ FUNGSI BARU: Handle markers dan viewport adjustment
function addMarkersToMap(stories, map) {
  const markers = [];
  const bounds = L.latLngBounds();
  let hasValidMarkers = false;

  stories.forEach(story => {
    if (story.lat && story.lon) {
      const lat = parseFloat(story.lat);
      const lon = parseFloat(story.lon);
      
      // Validasi koordinat
      if (isNaN(lat) || isNaN(lon)) return;
      
      const marker = L.marker([lat, lon]).addTo(map);
      const popupContent = `
        <b>${story.name || 'Anonymous'}</b><br>
        <small>${new Date(story.createdAt).toLocaleString('id-ID')}</small><br>
        ${story.description}<br>
        ${story.photoPreview ? `<img src="${story.photoPreview}" width="150" style="margin-top:8px;border-radius:4px;" alt="photo" />` : ''}
      `;
      marker.bindPopup(popupContent);
      
      markers.push(marker);
      bounds.extend([lat, lon]);
      hasValidMarkers = true;
    }
  });

  // ✅ PERBAIKAN: Adjust viewport berdasarkan markers
  if (hasValidMarkers) {
    if (markers.length === 1) {
      // Jika hanya 1 marker, set zoom yang reasonable
      map.setView(bounds.getCenter(), 13);
    } else {
      // Jika multiple markers, fit bounds dengan padding
      map.fitBounds(bounds, { padding: [20, 20] });
    }
  } else {
    // ✅ PERBAIKAN: Fallback viewport untuk Indonesia
    map.setView([-2.5, 118], 5);
  }

  return markers;
}

export default renderMyStoriesView;