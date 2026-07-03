import { navigate } from './navigation.js';
import { triggerInstallPrompt, isAppInstalled } from './install.js';
import { getSavedCount } from './db.js';
import { 
  checkPushSubscriptionStatus, 
  subscribeToPushNotifications, 
  unsubscribeFromPushNotifications,
  getPushNotificationStatus 
} from './notification.js';

const header = document.getElementById('header');
const footer = document.getElementById('footer');

export function renderHeader() {
  const token = localStorage.getItem('token');
  const showInstallBtn = !isAppInstalled();
  
  header.innerHTML = `
    <div class="header">
      <div class="brand">Dicoding Story SPA</div>
      <div class="controls">
        ${showInstallBtn ? '<button id="installAppBtn" class="btn small" style="background:#4caf50;">📥 Install</button>' : ''}
        ${token ? '<button id="navStories" class="btn small">Stories</button>' : ''}
        ${token ? '<button id="navSavedStories" class="btn small">Saved Stories</button>' : ''}
        ${token ? '<button id="navMyStories" class="btn small">My Stories</button>' : ''}
        ${token ? '<button id="navAdd" class="btn small">Tambah Story</button>' : ''}
        ${token ? '<button id="pushToggleBtn" class="btn small" style="background:#9c27b0;">🔔 Push</button>' : ''}
        ${token ? '<button id="logoutBtn" class="btn small btn-danger">Logout</button>' : ''}
        ${!token ? '<button id="navLogin" class="btn small">Login</button>' : ''}
        ${!token ? '<button id="navRegister" class="btn small secondary">Register</button>' : ''}
      </div>
    </div>
  `;
  
  // Update saved badge setelah render
  setTimeout(updateSavedBadge, 100);
  // Update push button status
  setTimeout(updatePushButtonStatus, 100);
}

export function renderFooter() {
  footer.innerHTML = `
    <div class="footer">
      <p>© ${new Date().getFullYear()} Dicoding Story SPA — Built with 💙 using Webpack & Leaflet</p>
      <p>
        <a href="https://www.dicoding.com/" target="_blank" rel="noopener">Dicoding</a> |
        <a href="https://leafletjs.com/" target="_blank" rel="noopener">Leaflet</a>
      </p>
    </div>
  `;
}

export function attachHeaderHandlers() {
  document.getElementById('installAppBtn')?.addEventListener('click', triggerInstallPrompt);
  document.getElementById('navLogin')?.addEventListener('click', () => navigate('#/login'));
  document.getElementById('navRegister')?.addEventListener('click', () => navigate('#/register'));
  document.getElementById('navAdd')?.addEventListener('click', () => navigate('#/add-story'));
  document.getElementById('navStories')?.addEventListener('click', () => navigate('#/stories'));
  document.getElementById('navSavedStories')?.addEventListener('click', () => navigate('#/saved-stories'));
  document.getElementById('navMyStories')?.addEventListener('click', () => navigate('#/my-stories'));
  
  // ✅ HANDLER BARU: Push Notification Toggle
  document.getElementById('pushToggleBtn')?.addEventListener('click', togglePushNotifications);
  
  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userName');
    alert('Anda telah logout');
    navigate('#/login');
  });
}

// ✅ FUNGSI BARU: Toggle Push Notifications
async function togglePushNotifications() {
  const button = document.getElementById('pushToggleBtn');
  const status = await checkPushSubscriptionStatus();
  
  if (!status.supported) {
    alert('❌ Browser tidak mendukung push notifications');
    return;
  }

  try {
    button.disabled = true;
    button.innerHTML = '⏳...';

    if (status.subscribed) {
      // Unsubscribe
      await unsubscribeFromPushNotifications();
      updatePushButtonStatus();
      showPushNotification('🔕 Push Notifications Dimatikan', 'Anda tidak akan menerima notifikasi push', false);
    } else {
      // Subscribe
      if (Notification.permission === 'denied') {
        alert('❌ Izin notifikasi ditolak. Buka pengaturan browser untuk mengaktifkannya.');
        updatePushButtonStatus();
        return;
      }
      
      const success = await subscribeToPushNotifications();
      if (success) {
        updatePushButtonStatus();
        showPushNotification('🔔 Push Notifications Diaktifkan', 'Anda akan menerima notifikasi push', true);
      } else {
        alert('❌ Gagal mengaktifkan push notifications');
        updatePushButtonStatus();
      }
    }
  } catch (error) {
    console.error('Error toggling push notifications:', error);
    alert('❌ Terjadi error: ' + error.message);
  } finally {
    button.disabled = false;
  }
}

// ✅ FUNGSI BARU: Update Push Button Status
export async function updatePushButtonStatus() {
  const button = document.getElementById('pushToggleBtn');
  if (!button) return;

  const status = await checkPushSubscriptionStatus();
  
  if (!status.supported) {
    button.style.display = 'none';
    return;
  }

  if (status.subscribed) {
    button.innerHTML = '🔔 Push ON';
    button.style.background = '#4caf50';
    button.title = 'Klik untuk mematikan push notifications';
  } else {
    button.innerHTML = '🔕 Push OFF';
    button.style.background = '#9c27b0';
    button.title = 'Klik untuk mengaktifkan push notifications';
  }

  // Handle permission states
  if (Notification.permission === 'denied') {
    button.innerHTML = '🔒 Push Blocked';
    button.style.background = '#ff9800';
    button.title = 'Izin notifikasi diblokir. Buka pengaturan browser.';
    button.disabled = true;
  } else if (Notification.permission === 'default') {
    button.innerHTML = '🔔 Ask Push';
    button.style.background = '#9c27b0';
    button.title = 'Klik untuk meminta izin notifikasi';
    button.disabled = false;
  }
}

// ✅ FUNGSI BARU: Show Push Status Notification
function showPushNotification(title, message, isSuccess) {
  // Buat custom notification
  const notification = document.createElement('div');
  notification.className = `push-status-notification ${isSuccess ? 'success' : 'info'}`;
  notification.innerHTML = `
    <div style="display: flex; align-items: center; gap: 8px;">
      <span style="font-size: 1.2em;">${isSuccess ? '✅' : '🔕'}</span>
      <div>
        <strong>${title}</strong>
        <div style="font-size: 0.9em; opacity: 0.8;">${message}</div>
      </div>
    </div>
  `;

  // Add styles if not exists
  if (!document.querySelector('#pushNotificationStyles')) {
    const styles = document.createElement('style');
    styles.id = 'pushNotificationStyles';
    styles.textContent = `
      .push-status-notification {
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px;
        border-radius: 8px;
        color: white;
        font-weight: 600;
        z-index: 10000;
        animation: slideInRight 0.3s ease-out;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        max-width: 300px;
      }
      .push-status-notification.success {
        background: #4caf50;
      }
      .push-status-notification.info {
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

  // Auto remove after 4 seconds
  setTimeout(() => {
    notification.style.animation = 'slideInRight 0.3s ease-out reverse';
    setTimeout(() => notification.remove(), 300);
  }, 4000);
}

// UPDATE SAVED BADGE (existing function)
export async function updateSavedBadge() {
  const count = await getSavedCount();
  const savedButton = document.getElementById('navSavedStories');
  const existingBadge = document.getElementById('savedBadge');
  
  if (count > 0 && savedButton) {
    if (!existingBadge) {
      const badgeEl = document.createElement('span');
      badgeEl.id = 'savedBadge';
      badgeEl.className = 'saved-badge';
      badgeEl.textContent = count;
      savedButton.style.position = 'relative';
      savedButton.appendChild(badgeEl);
      
      // Add badge styles
      if (!document.querySelector('#savedBadgeStyles')) {
        const styles = document.createElement('style');
        styles.id = 'savedBadgeStyles';
        styles.textContent = `
          .saved-badge {
            position: absolute;
            top: -8px;
            right: -8px;
            background: #ff4757;
            color: white;
            border-radius: 50%;
            width: 20px;
            height: 20px;
            font-size: 0.7rem;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
          }
        `;
        document.head.appendChild(styles);
      }
    } else {
      existingBadge.textContent = count;
    }
  } else if (existingBadge) {
    existingBadge.remove();
  }
}

export default { 
  renderHeader, 
  renderFooter, 
  attachHeaderHandlers, 
  updateSavedBadge,
  updatePushButtonStatus 
};