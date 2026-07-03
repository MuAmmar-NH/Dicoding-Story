import './style.css';
import { initRouter } from './js/router.js';
import { initDB, getPendingCount } from './js/db.js';
import { initPushNotifications, requestNotificationPermission, initServiceWorkerMessageHandler } from './js/notification.js';
import { syncPendingUploads } from './js/sync.js';
import { initInstallPrompt } from './js/install.js'; 

// Initialize IndexedDB
initDB().then(() => {
  console.log('✅ IndexedDB initialized');
  updatePendingBadge();
}).catch(error => {
  console.error('❌ Failed to initialize IndexedDB:', error);
});

// Initialize PWA Install Prompt
initInstallPrompt();

// Register Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('✅ Service Worker registered:', registration.scope);

      // Initialize message handler
      initServiceWorkerMessageHandler();

      // Delay push notifications until user is authenticated and on home page
      initDelayedPushNotifications();
      
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data.type === 'SYNC_PENDING_STORIES') {
          console.log('📨 Sync request from service worker');
          syncPendingUploads().then(() => {
            updatePendingBadge();
          });
        }
      });
      
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        console.log('🔄 Service Worker update found');
        
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('✨ New version available! Refresh to update.');
            showUpdateNotification();
          }
        });
      });
      
    } catch (error) {
      console.error('❌ Service Worker registration failed:', error);
    }
  });
}

// Initialize push notifications dengan kondisi yang tepat
function initDelayedPushNotifications() {
  let pushInitialized = false;
  
  const initializePush = async () => {
    if (pushInitialized) {
      console.log('⚠️ Push notifications already initialized');
      return;
    }
    
    const token = localStorage.getItem('token');
    const isOnHomePage = window.location.hash === '#/stories' || 
                         window.location.hash === '' || 
                         window.location.hash === '#/';
    
    console.log(`🔍 Push init check - Token: ${!!token}, HomePage: ${isOnHomePage}`);
    
    if (token && isOnHomePage) {
      try {
        console.log('🚀 Initializing push notifications...');
        const hasPermission = await requestNotificationPermission();
        
        if (hasPermission) {
          console.log('✅ Permission granted, proceeding with push subscription');
          const result = await initPushNotifications();
          
          if (result) {
            pushInitialized = true;
            console.log('🎉 Push notifications successfully initialized');
          } else {
            console.log('⚠️ Push initialization returned false');
          }
        } else {
          console.log('❌ Permission not granted for notifications');
        }
      } catch (error) {
        console.error('❌ Delayed push initialization failed:', error);
      }
    } else {
      console.log('⏸️ Push initialization skipped - waiting for login/home page');
    }
  };
  
  // Try after 5 seconds
  setTimeout(initializePush, 5000);
  
  // Also initialize when user navigates to home page
  window.addEventListener('hashchange', () => {
    console.log('📍 Hash changed, checking push initialization...');
    setTimeout(initializePush, 1000);
  });
}

// Offline/Online detection
window.addEventListener('online', () => {
  console.log('🌐 Back online!');
  showConnectionStatus('online');
  syncPendingUploads().then(result => {
    if (result.success > 0) {
      alert(`✅ ${result.success} story berhasil dikirim!`);
    }
    updatePendingBadge();
  });
});

window.addEventListener('offline', () => {
  console.log('📵 You are offline');
  showConnectionStatus('offline');
});

function showConnectionStatus(status) {
  const existingBanner = document.getElementById('connectionBanner');
  if (existingBanner) existingBanner.remove();
  
  const banner = document.createElement('div');
  banner.id = 'connectionBanner';
  banner.className = `connection-banner ${status}`;
  banner.innerHTML = status === 'online' 
    ? '🌐 Kembali online!' 
    : '📵 Mode Offline - Data disimpan lokal';
  
  document.body.prepend(banner);
  
  if (status === 'online') {
    setTimeout(() => banner.remove(), 3000);
  }
}

function showUpdateNotification() {
  if (document.getElementById('updateBanner')) return;
  
  const banner = document.createElement('div');
  banner.id = 'updateBanner';
  banner.className = 'update-banner';
  banner.innerHTML = `
    <span>✨ Update tersedia!</span>
    <button onclick="window.location.reload()">Refresh</button>
    <button onclick="this.parentElement.remove()" style="background:transparent;color:white;">✕</button>
  `;
  document.body.prepend(banner);
}

async function updatePendingBadge() {
  const count = await getPendingCount();
  const badge = document.getElementById('pendingBadge');
  
  if (count > 0) {
    if (!badge) {
      const navAdd = document.getElementById('navAdd');
      if (navAdd) {
        const badgeEl = document.createElement('span');
        badgeEl.id = 'pendingBadge';
        badgeEl.className = 'pending-badge';
        badgeEl.textContent = count;
        navAdd.style.position = 'relative';
        navAdd.appendChild(badgeEl);
      }
    } else {
      badge.textContent = count;
    }
  } else if (badge) {
    badge.remove();
  }
}

if (!navigator.onLine) {
  showConnectionStatus('offline');
}

initRouter();

window.syncPendingUploads = syncPendingUploads;
window.updatePendingBadge = updatePendingBadge;