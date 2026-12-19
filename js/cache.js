const DATABASE_NAME = "magicbinder";
const DATABASE_VERSION = 1;
const STORE_NAME = "collections";
const CACHE_DURATION = 24 * 60 * 60 * 1000;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      DATABASE_NAME,
      DATABASE_VERSION
    );

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, {
          keyPath: "id"
        });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

export async function getCachedCollection(id, allowExpired = false) {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      STORE_NAME,
      "readonly"
    );

    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => {
      const entry = request.result;

      if (
        !entry ||
        !Array.isArray(entry.cards) ||
        !Number.isFinite(entry.timestamp)
      ) {
        resolve(null);
        return;
      }

      const age = Date.now() - entry.timestamp;

      if (!allowExpired && age >= CACHE_DURATION) {
        resolve(null);
        return;
      }

      resolve(entry.cards);
    };

    request.onerror = () => {
      reject(request.error);
    };

    transaction.oncomplete = () => {
      database.close();
    };

    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

export async function cacheCollection(id, cards) {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      STORE_NAME,
      "readwrite"
    );

    const store = transaction.objectStore(STORE_NAME);

    store.put({
      id: id,
      timestamp: Date.now(),
      cards: cards
    });

    transaction.oncomplete = () => {
      database.close();
      resolve();
    };

    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
}
