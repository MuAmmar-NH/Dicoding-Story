import { renderHeader, renderFooter, attachHeaderHandlers, updatePushButtonStatus } from './ui.js'; // ✅ IMPORT UPDATE
import { navigate } from './navigation.js';
import { initPushNotificationsManual, shouldInitializePush } from '../js/notification.js';
import renderLoginView from '../views/loginView.js';
import renderRegisterView from '../views/registerView.js';
import renderAddStoryView from '../views/addStoryView.js';
import renderStoriesView from '../views/storiesView.js';
import renderMyStoriesView from '../views/myStoriesView.js';
import renderSavedStoriesView from '../views/savedStoriesView.js';

const routes = {
  '': renderStoriesView,
  '#/login': renderLoginView,
  '#/register': renderRegisterView,
  '#/add-story': renderAddStoryView,
  '#/stories': renderStoriesView,
  '#/my-stories': renderMyStoriesView,
  '#/saved-stories': renderSavedStoriesView
};

export function routeChanged() {
  renderHeader();
  renderFooter();

  const hash = window.location.hash || '';
  const fn = routes[hash] || routes[''];

  if (document.startViewTransition) {
    document.startViewTransition(() => {
      fn();
      attachHeaderHandlers();
    });
  } else {
    fn();
    attachHeaderHandlers();
  }

  // ✅ UPDATE: Update push button status setelah render
  setTimeout(() => {
    updatePushButtonStatus();
    
    // Juga initialize push jika kondisi terpenuhi
    if (shouldInitializePush()) {
      console.log('🚀 Initializing push notifications on home page...');
      initPushNotificationsManual().then(() => {
        updatePushButtonStatus(); // Update button status setelah init
      });
    }
  }, 500);
}

export function initRouter() {
  window.addEventListener('hashchange', routeChanged);
  window.addEventListener('load', () => {
    if (!window.location.hash) {
      const token = localStorage.getItem('token');
      window.location.hash = token ? '#/stories' : '#/login';
    }
    routeChanged();
  });
}

export { navigate };
export default { initRouter, routeChanged };