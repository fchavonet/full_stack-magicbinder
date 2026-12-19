import { getCachedCollection, cacheCollection } from "./cache.js";

const API_URL = "https://api.scryfall.com";
const REQUEST_DELAY = 150;

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function fetchSets() {
  const response = await fetch(`${API_URL}/sets`);

  if (!response.ok) {
    throw new Error(`Scryfall API error: ${response.status}`);
  }

  const data = await response.json();

  return data.data;
}

function getCollectionSets(collection, sets) {
  return sets.filter(set => {
    return set.name.startsWith(collection.name) &&
      !set.digital;
  });
}

export async function fetchCollectionCards(collection) {
  const sets = await fetchSets();
  const collectionSets = getCollectionSets(collection, sets);

  if (collectionSets.length === 0) {
    throw new Error(`No sets found for ${collection.name}.`);
  }

  const setQuery = collectionSets
    .map(set => `set:${set.code}`)
    .join(" or ");

  const params = new URLSearchParams({
    q: `(${setQuery}) lang:en game:paper include:extras`,
    unique: "prints",
    order: "set",
    dir: "asc"
  });

  let url = `${API_URL}/cards/search?${params}`;

  const cards = [];

  await delay(REQUEST_DELAY);

  while (url) {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Scryfall API error: ${response.status}`);
    }

    const data = await response.json();

    cards.push(...data.data);

    if (data.has_more) {
      url = data.next_page;

      await delay(REQUEST_DELAY);
    } else {
      url = null;
    }
  }

  return cards;
}

export async function getCollectionCards(collection) {
  try {
    const cachedCards = await getCachedCollection(collection.id);

    if (cachedCards !== null) {
      console.log(`${collection.name}: loaded from cache.`);

      return cachedCards;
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

  console.log(`${collection.name}: loaded from Scryfall.`);

  return cards;
}
