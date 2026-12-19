import { COLLECTIONS } from "./collections.js";
import { getCollectionCards } from "./api.js";

import {
  renderCollections,
  renderActiveCollection,
  renderCollectionStatus,
  renderCards
} from "./render.js";

let activeCollection = null;
let activeCards = [];
let requestId = 0;

async function selectCollection(collection) {
  const currentRequestId = ++requestId;

  activeCollection = collection;
  activeCards = [];

  renderActiveCollection(activeCollection);
  renderCollectionStatus("Loading cards...");
  renderCards(activeCards);

  try {
    const cards = await getCollectionCards(activeCollection);

    if (currentRequestId !== requestId) {
      return;
    }

    activeCards = cards;

    renderCollectionStatus(`${activeCards.length} cards loaded.`);
    renderCards(activeCards);
  } catch (error) {
    if (currentRequestId !== requestId) {
      return;
    }

    renderCollectionStatus("Unable to load collection.");

    console.error(error);
  }
}

function initialize() {
  renderCollections(COLLECTIONS, selectCollection);

  if (COLLECTIONS.length > 0) {
    selectCollection(COLLECTIONS[0]);
  }
}

initialize();
