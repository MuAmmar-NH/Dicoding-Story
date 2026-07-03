import L from 'leaflet';
import { navigate } from '../js/navigation.js';
import { saveStoryToDB, addPendingUpload, getPendingCount } from '../js/db.js';
import { requestNotificationPermission } from '../js/notification.js';
import { registerBackgroundSync } from '../js/sync.js';

export function renderAddStoryView() {
  const token = localStorage.getItem('token');
  const main = document.getElementById('main');
  const isOnline = navigator.onLine;
  
  if (!token) {
    alert('Silakan login terlebih dahulu.');
    navigate('#/login');
    return;
  }

  main.innerHTML = `
    <div class="container fade-in">
      ${!isOnline ? '<div class="offline-indicator">📵 Mode Offline - Story akan dikirim otomatis saat online</div>' : ''}
      <div class="card">
        <h1>Tambah Story</h1>
        <form id="addStoryForm" class="form">
          <label for="storyDescription">Deskripsi</label>
          <textarea id="storyDescription" required placeholder="Tulis cerita kamu..."></textarea>
          <label for="storyImage">Upload Gambar</label>
          <input id="storyImage" type="file" accept="image/*" required />
          <label for="storyLat">Latitude</label>
          <input id="storyLat" type="text" readonly placeholder="Klik di peta" />
          <label for="storyLon">Longitude</label>
          <input id="storyLon" type="text" readonly placeholder="Klik di peta" />
          <div id="mapSelect" class="map-select"></div>
          <button class="btn" type="submit">
            ${isOnline ? 'Kirim Story' : '💾 Simpan Offline'}
          </button>
        </form>
      </div>
    </div>
  `;

  const map = L.map('mapSelect').setView([-6.2, 106.816666], 10);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  const storyDescription = document.getElementById('storyDescription');
  const storyImage = document.getElementById('storyImage');
  const storyLat = document.getElementById('storyLat');
  const storyLon = document.getElementById('storyLon');

  let marker = null;
  map.on('click', (e) => {
    const { lat, lng } = e.latlng;
    storyLat.value = lat.toFixed(6);
    storyLon.value = lng.toFixed(6);
    if (marker) map.removeLayer(marker);
    marker = L.marker([lat, lng]).addTo(map).bindPopup('Lokasi Story').openPopup();
  });

  document.getElementById('addStoryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const desc = storyDescription.value;
    const file = storyImage.files[0];
    const lat = storyLat.value;
    const lon = storyLon.value;
    
    // Convert image to base64
    const reader = new FileReader();
    reader.onload = async (event) => {
      const photoPreview = event.target.result;
      
      // Always save locally first
      try {
        await saveStoryToDB({
          name: localStorage.getItem('userName') || 'You',
          description: desc,
          photoPreview: photoPreview,
          lat: lat || null,
          lon: lon || null
        });
        console.log('✅ Saved to IndexedDB');
      } catch (dbError) {
        console.error('❌ Failed to save to IndexedDB:', dbError);
      }
      
      // Try to upload if online
      if (navigator.onLine) {
        const formData = new FormData();
        formData.append('description', desc);
        formData.append('photo', file);
        if (lat && lon) {
          formData.append('lat', lat);
          formData.append('lon', lon);
        }

        try {
          const res = await fetch('https://story-api.dicoding.dev/v1/stories', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData
          });
          
          const data = await res.json();
          
          if (!data.error) {
            await requestNotificationPermission();
            alert('✅ Story berhasil ditambahkan!');
            navigate('#/stories');
          } else {
            throw new Error(data.message);
          }
        } catch (error) {
          console.error('❌ Upload failed, adding to queue:', error);
          await queueForLater(desc, photoPreview, lat, lon, file.name);
        }
      } else {
        // Offline: queue for later
        await queueForLater(desc, photoPreview, lat, lon, file.name);
      }
    };
    
    reader.readAsDataURL(file);
  });
}

async function queueForLater(description, photoPreview, lat, lon, fileName) {
  try {
    await addPendingUpload({
      description,
      photoPreview,
      lat: lat || null,
      lon: lon || null,
      fileName
    });
    
    const count = await getPendingCount();
    
    alert(`💾 Story disimpan offline!\n${count} story menunggu untuk dikirim saat online.`);
    
    // Register background sync
    registerBackgroundSync();
    
    navigate('#/my-stories');
  } catch (error) {
    console.error('❌ Failed to queue:', error);
    alert('Gagal menyimpan: ' + error.message);
  }
}

export default renderAddStoryView;