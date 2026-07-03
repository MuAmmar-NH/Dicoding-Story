let deferredPrompt = null;
let isInstalled = false;

// Initialize install prompt
export function initInstallPrompt() {
  // Check if already installed
  if (window.matchMedia('(display-mode: standalone)').matches) {
    console.log('✅ App already installed');
    isInstalled = true;
    return;
  }

  // Listen for beforeinstallprompt event
  window.addEventListener('beforeinstallprompt', (e) => {
    console.log('📱 Install prompt available');
    
    // Prevent default mini-infobar
    e.preventDefault();
    
    // Store the event for later use
    deferredPrompt = e;
    
    // Show custom install button/popup after delay
    setTimeout(() => {
      showInstallPopup();
    }, 3000); // Show after 3 seconds
  });

  // Listen for successful install
  window.addEventListener('appinstalled', () => {
    console.log('✅ PWA installed successfully');
    isInstalled = true;
    deferredPrompt = null;
    hideInstallPopup();
    
    // Show thank you message
    showNotification('✅ Aplikasi berhasil diinstall!', {
      body: 'Sekarang kamu bisa akses dari home screen',
    });
  });
}

// Show install popup
export function showInstallPopup() {
  // Don't show if already installed or dismissed
  if (isInstalled || !deferredPrompt) return;
  
  // Check if user dismissed before
  const dismissed = localStorage.getItem('installPopupDismissed');
  const dismissedTime = localStorage.getItem('installPopupDismissedTime');
  
  // Show again after 7 days if dismissed
  if (dismissed && dismissedTime) {
    const daysSince = (Date.now() - parseInt(dismissedTime)) / (1000 * 60 * 60 * 24);
    if (daysSince < 7) {
      console.log('⏰ Install popup dismissed recently, waiting...');
      return;
    }
  }
  
  // Check if popup already exists
  if (document.getElementById('installPopup')) return;

  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  
  const popup = document.createElement('div');
  popup.id = 'installPopup';
  popup.className = 'install-popup';
  popup.innerHTML = `
    <div class="install-popup-content">
      <button class="install-popup-close" id="installPopupClose">✕</button>
      <div class="install-popup-icon">
        <img src="/icon-192.png" alt="App Icon" />
      </div>
      <h3>Install Dicoding Story</h3>
      <p>${isMobile ? 'Tambahkan ke home screen untuk akses cepat!' : 'Install aplikasi untuk pengalaman yang lebih baik!'}</p>
      <div class="install-popup-buttons">
        <button class="btn" id="installButton">
          📥 Install Sekarang
        </button>
        <button class="btn secondary" id="installLater">
          Nanti Saja
        </button>
      </div>
      <small style="color: var(--muted); margin-top: 1rem; display: block;">
        ${isMobile ? 'Tidak perlu ke Play Store/App Store' : 'Bekerja offline & notifikasi push'}
      </small>
    </div>
  `;
  
  document.body.appendChild(popup);
  
  // Animate in
  setTimeout(() => popup.classList.add('show'), 10);
  
  // Event listeners
  document.getElementById('installButton').addEventListener('click', handleInstallClick);
  document.getElementById('installLater').addEventListener('click', dismissInstallPopup);
  document.getElementById('installPopupClose').addEventListener('click', dismissInstallPopup);
}

// Hide install popup
export function hideInstallPopup() {
  const popup = document.getElementById('installPopup');
  if (popup) {
    popup.classList.remove('show');
    setTimeout(() => popup.remove(), 300);
  }
}

// Handle install button click
async function handleInstallClick() {
  if (!deferredPrompt) {
    console.warn('⚠️ Install prompt not available');
    return;
  }
  
  console.log('📱 Showing install prompt...');
  
  // Show native install prompt
  deferredPrompt.prompt();
  
  // Wait for user response
  const { outcome } = await deferredPrompt.userChoice;
  console.log(`User response: ${outcome}`);
  
  if (outcome === 'accepted') {
    console.log('✅ User accepted install');
  } else {
    console.log('❌ User dismissed install');
  }
  
  // Clear the prompt
  deferredPrompt = null;
  hideInstallPopup();
}

// Dismiss popup (show again in 7 days)
function dismissInstallPopup() {
  localStorage.setItem('installPopupDismissed', 'true');
  localStorage.setItem('installPopupDismissedTime', Date.now().toString());
  hideInstallPopup();
}

// Manual trigger (for button in UI)
export function triggerInstallPrompt() {
  if (isInstalled) {
    alert('Aplikasi sudah terinstall! 🎉');
    return;
  }
  
  if (deferredPrompt) {
    handleInstallClick();
  } else {
    showInstallInstructions();
  }
}

// Show manual install instructions (iOS fallback)
function showInstallInstructions() {
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isSafari = /Safari/i.test(navigator.userAgent) && !/Chrome/i.test(navigator.userAgent);
  
  if (isIOS && isSafari) {
    alert(
      '📱 Cara Install di iOS:\n\n' +
      '1. Tap tombol Share (⬆️)\n' +
      '2. Scroll dan tap "Add to Home Screen"\n' +
      '3. Tap "Add"'
    );
  } else {
    alert('Install prompt tidak tersedia saat ini. Coba lagi nanti atau gunakan browser yang mendukung PWA.');
  }
}

// Check if installed
export function isAppInstalled() {
  return isInstalled || window.matchMedia('(display-mode: standalone)').matches;
}

// Helper function for notifications
function showNotification(title, options) {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(title, options);
  }
}