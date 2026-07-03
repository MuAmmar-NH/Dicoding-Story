const CACHE_NAME = 'dicoding-story-v2'; 
const RUNTIME_CACHE = 'dicoding-story-runtime-v2';

// Only cache external resources, NOT webpack bundles
const STATIC_CACHE_URLS = [
  '/index.html',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Service Worker: Caching static assets');
        // Cache one by one to avoid failures
        return Promise.all(
          STATIC_CACHE_URLS.map(url => {
            return cache.add(url).catch(err => {
              console.warn('Failed to cache:', url, err);
            });
          })
        );
      })
      .then(() => {
        console.log('Service Worker: Skip waiting');
        return self.skipWaiting();
      })
      .catch(err => console.error('Install failed:', err))
  );
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activated');
  
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cache => {
          if (cache !== CACHE_NAME && cache !== RUNTIME_CACHE) {
            console.log('Service Worker: Clearing old cache:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  
  if (!request.url.startsWith('http')) {
    return;
  }

  if (new URL(request.url).origin === 'https://story-api.dicoding.dev') {
    event.respondWith(networkFirstStrategy(request));
    return;
  }

  event.respondWith(cacheFirstStrategy(request));
});

async function cacheFirstStrategy(request) {
  const cachedResponse = await caches.match(request);
  
  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    if (request.mode === 'navigate') {
      return caches.match('/index.html');
    }
    
    return new Response('Offline - Content not available', {
      status: 503,
      statusText: 'Service Unavailable'
    });
  }
}

async function networkFirstStrategy(request) {
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok && request.method === 'GET') {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }
    
    return new Response(JSON.stringify({
      error: true,
      message: 'Offline - Unable to fetch data'
    }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

// Background Sync Event (NEW)
self.addEventListener('sync', (event) => {
  console.log('🔄 Background sync triggered:', event.tag);
  
  if (event.tag === 'sync-stories') {
    event.waitUntil(syncPendingStories());
  }
});

// Sync pending stories function
async function syncPendingStories() {
  console.log('🔄 Syncing pending stories from service worker...');
  
  // Notify all clients to sync
  const clients = await self.clients.matchAll();
  clients.forEach(client => {
    client.postMessage({
      type: 'SYNC_PENDING_STORIES'
    });
  });
}

// Push notification handler
self.addEventListener('push', (event) => {
  console.log('📨 Push notification received:', event);
  
  const showNotification = async () => {
    let title = 'Dicoding Story';
    let body = 'Ada update baru!';
    let data = {};
    let icon = '/icon-192.png';
    let image = null;
    let tag = 'dicoding-story';
    let requireInteraction = false;

    try {
      // Handle different data formats
      if (event.data) {
        try {
          // Try to parse as JSON first
          data = event.data.json();
          console.log('📊 Push data (JSON):', data);
          
          // Extract data from JSON structure
          title = data.title || title;
          body = data.body || data.message || body;
          icon = data.icon || icon;
          image = data.image || image;
          tag = data.tag || tag;
          requireInteraction = data.requireInteraction || requireInteraction;
          
        } catch (jsonError) {
          // If JSON parsing fails, try as text
          console.log('📝 Push data is not JSON, trying as text');
          const textData = await event.data.text();
          body = textData || body;
          console.log('📊 Push data (text):', textData);
          
          // Try to extract info from text if it's structured
          if (textData.includes('title') && textData.includes('body')) {
            try {
              const parsedText = JSON.parse(textData);
              title = parsedText.title || title;
              body = parsedText.body || parsedText.message || body;
            } catch (e) {
              // If it's not JSON, use the text as body
              body = textData;
            }
          }
        }
      }
    } catch (error) {
      console.warn('⚠️ Error processing push data:', error);
      // Use fallback values
    }

    // Default notification options
    const options = {
      body: body,
      icon: icon,
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      data: data,
      tag: tag,
      requireInteraction: requireInteraction
    };

    // Add image if available
    if (image) {
      options.image = image;
    }

    // Add actions for specific notification types
    if (data.storyId || data.action) {
      options.actions = [
        {
          action: 'view-story',
          title: 'Lihat Story',
          icon: '/icon-192.png'
        },
        {
          action: 'dismiss',
          title: 'Tutup'
        }
      ];
      
      // Ensure data object exists for actions
      options.data = {
        storyId: data.storyId,
        ...data
      };
    }

    console.log('🔔 Showing notification:', title, options);
    
    return self.registration.showNotification(title, options);
  };

  event.waitUntil(showNotification());
});

self.addEventListener('notificationclick', (event) => {
  console.log('🔔 Notification clicked:', event.action, event.notification.data);
  
  event.notification.close();

  const handleClick = async () => {
    const clients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    });

    // Handle action buttons
    if (event.action === 'view-story') {
      let url = '/#/stories';
      
      // If there's specific story data, navigate to it
      if (event.notification.data && event.notification.data.storyId) {
        url = `/#/stories?story=${event.notification.data.storyId}`;
      }
      
      // Find existing client
      const client = clients.find(c => {
        try {
          return c.url.includes(window.location.origin) && 'focus' in c;
        } catch (e) {
          return false;
        }
      });
      
      if (client) {
        await client.navigate(url);
        return client.focus();
      }
      
      // Open new window
      return self.clients.openWindow(url);
    }
    
    if (event.action === 'dismiss') {
      return; // Do nothing
    }

    // Default behavior: focus existing app or open new
    try {
      const client = clients.find(c => {
        try {
          return c.url.includes(window.location.origin) && 'focus' in c;
        } catch (e) {
          return false;
        }
      });
      
      if (client) {
        return client.focus();
      }
    } catch (error) {
      console.warn('Error focusing client:', error);
    }
    
    // Open app
    return self.clients.openWindow('/');
  };

  event.waitUntil(handleClick());
});