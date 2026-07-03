import { getPendingUploads, updatePendingUpload, deletePendingUpload } from './db.js';
import { apiUploadStory } from './api.js';
import { saveStoryToDB } from './db.js';

// Sync all pending uploads
export async function syncPendingUploads() {
  const token = localStorage.getItem('token');
  if (!token) {
    console.log('⚠️ No token, skipping sync');
    return { success: 0, failed: 0 };
  }

  const pending = await getPendingUploads();
  console.log(`🔄 Syncing ${pending.length} pending uploads...`);

  let success = 0;
  let failed = 0;

  for (const item of pending) {
    try {
      // Reconstruct FormData
      const formData = new FormData();
      formData.append('description', item.description);
      
      // Convert base64 back to File
      const response = await fetch(item.photoPreview);
      const blob = await response.blob();
      const file = new File([blob], item.fileName || 'photo.jpg', { type: blob.type });
      formData.append('photo', file);
      
      if (item.lat && item.lon) {
        formData.append('lat', item.lat);
        formData.append('lon', item.lon);
      }

      // Upload to API
      const result = await apiUploadStory(formData, token);
      
      if (!result.error) {
        console.log('✅ Synced:', item.description.substring(0, 30));
        
        // Save to local stories
        await saveStoryToDB({
          name: localStorage.getItem('userName') || 'You',
          description: item.description,
          photoPreview: item.photoPreview,
          lat: item.lat || null,
          lon: item.lon || null
        });
        
        // Remove from pending
        await deletePendingUpload(item.id);
        success++;
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('❌ Sync failed:', error);
      
      // Update retry count
      await updatePendingUpload(item.id, {
        retryCount: (item.retryCount || 0) + 1,
        lastError: error.message
      });
      failed++;
    }
  }

  console.log(`✅ Sync complete: ${success} success, ${failed} failed`);
  return { success, failed };
}

// Register background sync
export function registerBackgroundSync() {
  if ('serviceWorker' in navigator && 'SyncManager' in window) {
    navigator.serviceWorker.ready.then(registration => {
      return registration.sync.register('sync-stories');
    }).then(() => {
      console.log('✅ Background sync registered');
    }).catch(error => {
      console.error('❌ Background sync registration failed:', error);
      // Fallback to manual sync
      syncPendingUploads();
    });
  } else {
    console.log('⚠️ Background Sync not supported, using manual sync');
    syncPendingUploads();
  }
}