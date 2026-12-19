import { getCachedCollection, cacheCollection } from "./cache.js";

const API_URL = "https://api.scryfall.com";
const REQUEST_DELAY = 150;
const SETS_DURATION = 24 * 60 * 60 * 1000;

const pending = new Map();

let queue = Promise.resolve();
let sets = [];
let setsExpireAt = 0;

function shareRequest(key, load) {
  if (!pending.has(key)) {
    const task = Promise.resolve()
      .then(load)
      .finally(() => pending.delete(key));

    pending.set(key, task);
  }

  return pending.get(key);
}

function request(url) {
  const task = queue.then(async () => {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error(`Scryfall API error: ${response.status}`);
    }

    const page = await response.json();

    if (!Array.isArray(page.data) || !page.data.length) {
      throw new Error("Invalid Scryfall response.");
    }

    return page;
  });

  function wait() {
    return new Promise(resolve => {
      setTimeout(resolve, REQUEST_DELAY);
    });
  }

  queue = task.then(wait, wait);

  return task;
}

export function fetchSets() {
  return shareRequest("sets", async () => {
    if (Date.now() >= setsExpireAt) {
      const page = await request(`${API_URL}/sets`);

      sets = page.data;
      setsExpireAt = Date.now() + SETS_DURATION;
    }

    return sets;
  });
}

export async function fetchCollectionCards(collection) {
  const allSets = await fetchSets();

  const codes = allSets
    .filter(set => !set.digital && set.name.startsWith(collection.name))
    .map(set => `set:${set.code}`);

  if (!codes.length) {
    throw new Error(`No sets found for ${collection.name}.`);
  }

  const params = new URLSearchParams({
    q: `(${codes.join(" or ")}) lang:en game:paper include:extras`,
    unique: "prints",
    order: "set",
    dir: "asc"
  });

  let url = `${API_URL}/cards/search?${params}`;

  const cards = [];

  while (url) {
    const page = await request(url);

    cards.push(...page.data);

    if (!page.has_more) {
      break;
    }

    if (!page.next_page || page.next_page === url) {
      throw new Error("Invalid Scryfall pagination.");
    }

    url = page.next_page;
  }

  return cards;
}

export function getCollectionCards(collection) {
  return shareRequest(`cards:${collection.id}`, async () => {
    try {
      const cached = await getCachedCollection(collection.id);

      if (cached !== null) {
        return cached;
      }
    } catch (error) {
      console.warn("Unable to read cache.", error);
    }

    const cards = await fetchCollectionCards(collection);

    try {
      await cacheCollection(collection.id, cards);
    } catch (error) {
      console.warn("Unable to write cache.", error);
    }

    return cards;
  });
}

export async function loadCollectionForDisplay(collection) {
  try {
    const cards = await getCollectionCards(collection);

    return { cards, stale: false };
  } catch (error) {
    let cached;

    try {
      cached = await getCachedCollection(collection.id, true);
    } catch (cacheError) {
      console.warn("Unable to read expired cache.", cacheError);
      throw error;
    }

    if (cached === null) {
      throw error;
    }

    console.warn("Using an expired catalog.", error);

    return { cards: cached, stale: true };
  }
}
