import L from 'leaflet';
import { getSavedStories, removeSavedStory } from '../js/db.js';
import { navigate } from '../js/navigation.js';
import { updateSavedBadge } from '../js/ui.js';

let mapInstance = null;

export async function renderSavedStoriesView() {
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
            <h1>💾 Saved Stories</h1>
            <p style="color: var(--muted); margin-bottom: 1rem;">
              Stories yang Anda simpan untuk dibaca nanti
            </p>
            <div id="savedStoriesList" class="stories">
              <div class="loading">Memuat saved stories...</div>
            </div>
          </div>
        </div>
        <div class="card">
          <h2>📍 Peta Saved Stories</h2>
          <div id="mapSavedStories" style="height: 400px;"></div> 
        </div>
      </div>
    </div>
  `;

  try {
    const savedStories = await getSavedStories();
    const container = document.getElementById('savedStoriesList');

    // ✅ PERBAIKAN: Hapus map instance yang lama
    if (mapInstance) {
      mapInstance.remove();
      mapInstance = null;
    }

    // ✅ PERBAIKAN: Initialize map dengan delay
    setTimeout(() => {
      try {
        const mapContainer = document.getElementById('mapSavedStories');
        if (!mapContainer) {
          console.error('Map container not found');
          return;
        }

        mapInstance = L.map('mapSavedStories').setView([-2.5, 118], 5);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 18,
        }).addTo(mapInstance);

        // ✅ PERBAIKAN: Add markers dengan fungsi yang sama
        addMarkersToMap(savedStories, mapInstance);

        // ✅ PERBAIKAN: Trigger resize
        setTimeout(() => {
          mapInstance.invalidateSize();
        }, 100);

      } catch (mapError) {
        console.error('Error creating saved stories map:', mapError);
      }
    }, 100);

    if (savedStories.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2rem;">
          <p style="font-size: 1.1rem; color: var(--muted);">
            Belum ada story yang disimpan
          </p>
          <p style="color: var(--muted); margin-bottom: 1rem;">
            Simpan story menarik dari halaman Stories untuk melihatnya di sini
          </p>
          <button class="btn" id="goToStories">
            Jelajahi Stories
          </button>
        </div>
      `;
      document.getElementById('goToStories').addEventListener('click', () => {
        navigate('#/stories');
      });
    } else {
      container.innerHTML = '';
      
      savedStories.reverse().forEach(story => {
        const div = document.createElement('div');
        div.className = 'story-card card';
        div.innerHTML = `
          <div style="flex:1">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
              <strong>${story.name}</strong>
              <button class="btn btn-danger small" data-story-id="${story.id}">
                🗑️ Hapus
              </button>
            </div>
            <div style="font-size:0.85rem;color:var(--muted)">
              Disimpan: ${new Date(story.savedAt).toLocaleString('id-ID')}
            </div>
            <div style="font-size:0.85rem;color:var(--muted)">
              Dibuat: ${new Date(story.createdAt).toLocaleString('id-ID')}
            </div>
            <p>${story.description}</p>
            ${story.lat && story.lon ? 
              `<div style="font-size:0.85rem;color:var(--muted)">
                📍 ${parseFloat(story.lat).toFixed(4)}, ${parseFloat(story.lon).toFixed(4)}
              </div>` : ''
            }
          </div>
          <div>
            ${story.photoUrl ? 
              `<img src="${story.photoUrl}" alt="photo" style="width:120px;height:80px;object-fit:cover;border-radius:8px;" />` :
              '<div style="width:120px;height:80px;background:#e5e7eb;border-radius:8px;"></div>'
            }
          </div>
        `;
        
        // Delete button handler
        const deleteBtn = div.querySelector(`[data-story-id="${story.id}"]`);
        deleteBtn.addEventListener('click', async () => {
          if (confirm('Hapus story dari saved stories?')) {
            try {
              await removeSavedStory(story.id);
              alert('Story dihapus dari saved stories!');
              renderSavedStoriesView(); // Reload view
              updateSavedBadge(); // Update badge
            } catch (error) {
              console.error('Error removing saved story:', error);
              alert('Gagal menghapus story: ' + error.message);
            }
          }
        });

        container.appendChild(div);
      });
    }
  } catch (error) {
    console.error('Error loading saved stories:', error);
    document.getElementById('savedStoriesList').innerHTML = `
      <p style="color: var(--danger);">Gagal memuat saved stories: ${error.message}</p>
    `;
  }
}

// ✅ FUNGSI YANG SAMA: Untuk konsistensi
function addMarkersToMap(stories, map) {
  const markers = [];
  const bounds = L.latLngBounds();
  let hasValidMarkers = false;

  stories.forEach(story => {
    if (story.lat && story.lon) {
      const lat = parseFloat(story.lat);
      const lon = parseFloat(story.lon);
      
      if (isNaN(lat) || isNaN(lon)) return;
      
      const marker = L.marker([lat, lon]).addTo(map);
      const popupContent = `
        <b>${story.name}</b><br>
        <small>Disimpan: ${new Date(story.savedAt).toLocaleString('id-ID')}</small><br>
        ${story.description}<br>
        ${story.photoUrl ? `<img src="${story.photoUrl}" width="150" style="margin-top:8px;border-radius:4px;" alt="photo" />` : ''}
      `;
      marker.bindPopup(popupContent);
      
      markers.push(marker);
      bounds.extend([lat, lon]);
      hasValidMarkers = true;
    }
  });

  if (hasValidMarkers) {
    if (markers.length === 1) {
      map.setView(bounds.getCenter(), 13);
    } else {
      map.fitBounds(bounds, { padding: [20, 20] });
    }
  } else {
    map.setView([-2.5, 118], 5);
  }

  return markers;
}

export default renderSavedStoriesView;