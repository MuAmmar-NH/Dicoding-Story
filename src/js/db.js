const DB_NAME = 'DicodingStoryDB';
const DB_VERSION = 3; 
const STORE_NAME = 'myStories';
const PENDING_STORE = 'pendingUploads';
const SAVED_STORIES_STORE = 'savedStories'; 

let db = null;
let isInitializing = false; // Prevent multiple init

// Initialize IndexedDB
export function initDB() {
  if (isInitializing) {
    return new Promise((resolve) => {
      const checkInit = setInterval(() => {
        if (db) {
          clearInterval(checkInit);
          resolve(db);
        }
      }, 50);
    });
  }
  
  if (db) {
    return Promise.resolve(db);
  }
  
  isInitializing = true;
  
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      isInitializing = false;
      reject(request.error);
    };
    
    request.onsuccess = () => {
      db = request.result;
      isInitializing = false;
      console.log('✅ IndexedDB opened successfully');
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      console.log('🔄 IndexedDB upgrade needed');
      const database = event.target.result;
      
      // Create myStories store
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        console.log('Creating myStories store...');
        const objectStore = database.createObjectStore(STORE_NAME, {
          keyPath: 'id',
          autoIncrement: true
        });
        objectStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      
      // Create pendingUploads store
      if (!database.objectStoreNames.contains(PENDING_STORE)) {
        console.log('Creating pendingUploads store...');
        const pendingStore = database.createObjectStore(PENDING_STORE, {
          keyPath: 'id',
          autoIncrement: true
        });
        pendingStore.createIndex('createdAt', 'createdAt', { unique: false });
        pendingStore.createIndex('status', 'status', { unique: false });
      }
      
      // ✅ CREATE SAVED STORIES STORE
      if (!database.objectStoreNames.contains(SAVED_STORIES_STORE)) {
        console.log('Creating savedStories store...');
        const savedStore = database.createObjectStore(SAVED_STORIES_STORE, {
          keyPath: 'id'
        });
        savedStore.createIndex('savedAt', 'savedAt', { unique: false });
        savedStore.createIndex('storyId', 'storyId', { unique: true }); // Prevent duplicate saves
      }
    };
    
    request.onblocked = () => {
      console.warn('⚠️ IndexedDB upgrade blocked - close other tabs');
      isInitializing = false;
    };
  });
}

// Save story to IndexedDB
export async function saveStoryToDB(storyData) {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    const story = {
      ...storyData,
      createdAt: new Date().toISOString(),
      localId: Date.now()
    };
    
    const request = store.add(story);
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Get all stories from IndexedDB
export async function getAllStoriesFromDB() {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Delete story from IndexedDB
export async function deleteStoryFromDB(id) {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// Clear all stories
export async function clearAllStories() {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// Add story to pending queue
export async function addPendingUpload(uploadData) {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([PENDING_STORE], 'readwrite');
    const store = transaction.objectStore(PENDING_STORE);
    
    const pendingItem = {
      ...uploadData,
      status: 'pending',
      createdAt: new Date().toISOString(),
      retryCount: 0
    };
    
    const request = store.add(pendingItem);
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Get all pending uploads
export async function getPendingUploads() {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([PENDING_STORE], 'readonly');
    const store = transaction.objectStore(PENDING_STORE);
    const index = store.index('status');
    const request = index.getAll('pending');
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Update pending upload status
export async function updatePendingUpload(id, updates) {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([PENDING_STORE], 'readwrite');
    const store = transaction.objectStore(PENDING_STORE);
    
    const getRequest = store.get(id);
    
    getRequest.onsuccess = () => {
      const item = getRequest.result;
      if (item) {
        Object.assign(item, updates);
        const updateRequest = store.put(item);
        updateRequest.onsuccess = () => resolve();
        updateRequest.onerror = () => reject(updateRequest.error);
      } else {
        reject(new Error('Item not found'));
      }
    };
    
    getRequest.onerror = () => reject(getRequest.error);
  });
}

// Delete pending upload
export async function deletePendingUpload(id) {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([PENDING_STORE], 'readwrite');
    const store = transaction.objectStore(PENDING_STORE);
    const request = store.delete(id);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// Get pending count
export async function getPendingCount() {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([PENDING_STORE], 'readonly');
    const store = transaction.objectStore(PENDING_STORE);
    const index = store.index('status');
    const request = index.count('pending');
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ✅ FUNGSI BARU UNTUK SAVED STORIES

// Save story to saved stories
export async function saveStory(storyData) {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SAVED_STORIES_STORE], 'readwrite');
    const store = transaction.objectStore(SAVED_STORIES_STORE);
    
    const savedStory = {
      id: storyData.id, // Use API story ID as key
      ...storyData,
      savedAt: new Date().toISOString()
    };
    
    const request = store.put(savedStory);
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Check if story is already saved
export async function isStorySaved(storyId) {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SAVED_STORIES_STORE], 'readonly');
    const store = transaction.objectStore(SAVED_STORIES_STORE);
    const request = store.get(storyId);
    
    request.onsuccess = () => resolve(!!request.result);
    request.onerror = () => reject(request.error);
  });
}

// Get all saved stories
export async function getSavedStories() {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SAVED_STORIES_STORE], 'readonly');
    const store = transaction.objectStore(SAVED_STORIES_STORE);
    const request = store.getAll();
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Remove story from saved stories
export async function removeSavedStory(storyId) {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SAVED_STORIES_STORE], 'readwrite');
    const store = transaction.objectStore(SAVED_STORIES_STORE);
    const request = store.delete(storyId);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// Get saved stories count
export async function getSavedCount() {
  if (!db) await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SAVED_STORIES_STORE], 'readonly');
    const store = transaction.objectStore(SAVED_STORIES_STORE);
    const request = store.count();
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}