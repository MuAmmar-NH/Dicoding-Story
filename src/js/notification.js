// Request notification permission
export async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    console.log('Browser tidak mendukung notifikasi');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  return false;
}

// ✅ UPDATE: Subscribe function untuk return boolean
export async function subscribeToPushNotifications() {
  if (!('serviceWorker' in navigator)) {
    console.log('Service Worker tidak didukung');
    return false;
  }

  try {
    console.log('🔄 Starting push subscription process...');
    
    // Get service worker registration
    const registration = await navigator.serviceWorker.ready;
    
    // Subscribe to push notifications
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(getVapidPublicKey())
    });

    console.log('✅ Push subscription berhasil dibuat:', subscription);
    console.log('📤 Endpoint:', subscription.endpoint);
    
    // Send subscription to server
    console.log('🚀 Sending subscription to server...');
    const result = await sendSubscriptionToServer(subscription);
    
    if (result) {
      console.log('🎉 Push notifications fully activated!');
      return true;
    } else {
      console.log('❌ Failed to send subscription to server');
      return false;
    }
    
  } catch (error) {
    console.error('❌ Gagal subscribe push notifications:', error);
    return false;
  }
}

// ✅ UPDATE: Unsubscribe function untuk return boolean
export async function unsubscribeFromPushNotifications() {
  if (!('serviceWorker' in navigator)) {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    
    if (subscription) {
      await subscription.unsubscribe();
      console.log('✅ Push subscription di-unsubscribe');
      
      // Delete subscription from server
      await deleteSubscriptionFromServer(subscription);
      return true;
    } else {
      console.log('ℹ️ No subscription to unsubscribe from');
      return true;
    }
  } catch (error) {
    console.error('❌ Gagal unsubscribe:', error);
    return false;
  }
}

// Convert VAPID key to Uint8Array
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Get VAPID public key (you need to get this from your server)
function getVapidPublicKey() {
  // Ini adalah contoh key - Anda perlu mendapatkan key yang sebenarnya dari server
  return 'BCCs2eonMI-6H2ctvFaWg-UYdDv387Vno_bzUzALpB442r2lCnsHmtrx8biyPi_E-1fSGABK_Qs_GlvPoJJqxbk';
}

// Send subscription to Dicoding API
async function sendSubscriptionToServer(subscription) {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      console.log('❌ Token tidak tersedia, skip mengirim subscription');
      return false;
    }

    console.log('📡 Sending subscription to Dicoding API...');
    
    const response = await fetch('https://story-api.dicoding.dev/v1/notifications/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.toJSON().keys.p256dh,
          auth: subscription.toJSON().keys.auth
        }
      })
    });

    const data = await response.json();
    
    if (!data.error) {
      console.log('✅ Subscription berhasil dikirim ke server');
      console.log('Server response:', data);
      localStorage.setItem('pushSubscribed', 'true');
      return true;
    } else {
      console.error('❌ Server rejected subscription:', data.message);
      return false;
    }
  } catch (error) {
    console.error('❌ Error mengirim subscription:', error);
    return false;
  }
}

// Delete subscription from server
async function deleteSubscriptionFromServer(subscription) {
  try {
    const token = localStorage.getItem('token');
    if (!token) return;

    await fetch('https://story-api.dicoding.dev/v1/notifications/unsubscribe', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        endpoint: subscription.endpoint
      })
    });

    localStorage.removeItem('pushSubscribed');
    console.log('✅ Subscription dihapus dari server');
  } catch (error) {
    console.error('❌ Error menghapus subscription:', error);
  }
}

// Initialize push notifications
export async function initPushNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.log('Push notifications tidak didukung');
    return false;
  }

  // Check if already subscribed
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  
  if (subscription) {
    console.log('✅ Already subscribed to push notifications');
    return true;
  }

  // Request permission and subscribe
  const hasPermission = await requestNotificationPermission();
  if (hasPermission) {
    await subscribeToPushNotifications();
    return true;
  }

  return false;
}

// Show notification (untuk fallback/local notifications)
export function showNotification(title, options = {}) {
  if (Notification.permission === 'granted') {
    const notification = new Notification(title, {
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      ...options
    });

    // Auto close after 5 seconds
    setTimeout(() => notification.close(), 5000);

    // Handle click event
    notification.onclick = (event) => {
      event.preventDefault();
      window.focus();
      if (options.onClick) {
        options.onClick();
      }
    };

    return notification;
  }
  return null;
}

// Story deleted notification
export function notifyStoryDeleted() {
  showNotification('🗑️ Story Dihapus', {
    body: 'Story berhasil dihapus dari koleksi Anda',
    tag: 'story-deleted'
  });
}

// Test notification (for Developer Tools)
export function testNotification() {
  showNotification('🧪 Test Notification', {
    body: 'Ini adalah notifikasi percobaan dari Developer Tools',
    tag: 'test-notification',
    requireInteraction: false
  });
}

// Check push notification status
export function getPushNotificationStatus() {
  if (!('Notification' in window)) return 'not-supported';
  if (!('serviceWorker' in navigator)) return 'not-supported';
  if (!('PushManager' in window)) return 'not-supported';
  
  return Notification.permission;
}

// Function to check current subscription status
export async function checkPushSubscriptionStatus() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { supported: false, subscribed: false };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    
    return {
      supported: true,
      subscribed: !!subscription,
      subscription: subscription,
      localStorage: localStorage.getItem('pushSubscribed'),
      permission: Notification.permission
    };
  } catch (error) {
    console.error('Error checking subscription status:', error);
    return { supported: false, subscribed: false, error: error.message };
  }
}

// Test push notification dengan format yang sesuai
export async function testPushNotification() {
  if (!('serviceWorker' in navigator)) {
    console.log('Service Worker tidak tersedia');
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    
    // Send test notification to service worker
    registration.active.postMessage({
      type: 'TEST_PUSH_NOTIFICATION',
      title: '🧪 Test Push Notification',
      body: 'Ini adalah test push notification dari aplikasi',
      icon: '/icon-192.png',
      data: {
        storyId: 'test-123',
        action: 'view-story'
      }
    });
    
    console.log('✅ Test push notification sent');
  } catch (error) {
    console.error('❌ Error sending test push:', error);
  }
}

// Add message listener to service worker
export function initServiceWorkerMessageHandler() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data.type === 'TEST_PUSH_NOTIFICATION') {
        // Show test notification
        showNotification(event.data.title, {
          body: event.data.body,
          icon: event.data.icon,
          data: event.data.data
        });
      }
    });
  }
}

// Manual push notification initialization
let pushInitialized = false;

export async function initPushNotificationsManual() {
  if (pushInitialized) {
    console.log('✅ Push notifications already initialized');
    return true;
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.log('Push notifications tidak didukung');
    return false;
  }

  // Check if user is logged in
  const token = localStorage.getItem('token');
  if (!token) {
    console.log('⚠️ User not logged in, skipping push initialization');
    return false;
  }

  try {
    // Check if already subscribed
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    
    if (subscription) {
      console.log('✅ Already subscribed to push notifications');
      pushInitialized = true;
      return true;
    }

    // Request permission and subscribe
    const hasPermission = await requestNotificationPermission();
    if (hasPermission) {
      await subscribeToPushNotifications();
      pushInitialized = true;
      return true;
    }
  } catch (error) {
    console.error('❌ Manual push initialization failed:', error);
  }

  return false;
}

// Check if push should be initialized
export function shouldInitializePush() {
  const token = localStorage.getItem('token');
  const isOnHomePage = window.location.hash === '#/stories' || 
                       window.location.hash === '' || 
                       window.location.hash === '#/';
  
  return token && isOnHomePage && !pushInitialized;
}

// Export status
export function isPushInitialized() {
  return pushInitialized;
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.testNotification = testNotification;
  window.requestNotificationPermission = requestNotificationPermission;
  window.subscribeToPushNotifications = subscribeToPushNotifications;
  window.unsubscribeFromPushNotifications = unsubscribeFromPushNotifications;
  window.getPushNotificationStatus = getPushNotificationStatus;
  window.checkPushSubscriptionStatus = checkPushSubscriptionStatus;
  window.testPushNotification = testPushNotification;
}