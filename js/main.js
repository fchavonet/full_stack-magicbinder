import { COLLECTIONS } from "./collections.js";
import { getCollectionCards } from "./api.js";
import { getCollectionStatistics } from "./statistics.js";

import {
  renderCollections,
  renderActiveCollection,
  renderCollectionStatus,
  renderCards,
  renderStatistics
} from "./render.js";

let activeCollection = null;
let activeCards = [];
let requestId = 0;

function updateStatistics() {
  const statistics = getCollectionStatistics(activeCards);

  renderStatistics(statistics);
}

async function selectCollection(collection) {
  const currentRequestId = ++requestId;

  activeCollection = collection;
  activeCards = [];

  renderActiveCollection(activeCollection);
  renderCollectionStatus("Loading cards...");
  renderCards(activeCards);
  updateStatistics();

  try {
    const cards = await getCollectionCards(activeCollection);

    if (currentRequestId !== requestId) {
      return;
    }

    activeCards = cards;

    renderCollectionStatus(`${activeCards.length} cards loaded.`);
    renderCards(activeCards);
    updateStatistics();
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

  document.addEventListener("inventory-updated", updateStatistics);

  if (COLLECTIONS.length > 0) {
    selectCollection(COLLECTIONS[0]);
  }
}

initialize();
