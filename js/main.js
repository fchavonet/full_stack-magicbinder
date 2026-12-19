import { COLLECTIONS } from "./collections.js";
import { getCollectionCards } from "./api.js";
import { getCollectionStatistics } from "./statistics.js";
import { searchCards } from "./filters.js";

import {
  renderCollections,
  renderActiveCollection,
  renderCollectionStatus,
  renderCards,
  renderStatistics,
  renderResultsCount
} from "./render.js";

const searchInput = document.getElementById("search");

let activeCollection = null;
let activeCards = [];
let requestId = 0;

function updateStatistics() {
  const statistics = getCollectionStatistics(activeCards);

  renderStatistics(statistics);
}

function updateCards() {
  const filteredCards = searchCards(
    activeCards,
    searchInput.value
  );

  renderCards(filteredCards);
  renderResultsCount(filteredCards.length);
}

async function selectCollection(collection) {
  const currentRequestId = ++requestId;

  activeCollection = collection;
  activeCards = [];

  searchInput.value = "";
  searchInput.disabled = true;

  renderActiveCollection(activeCollection);
  renderCollectionStatus("Loading cards...");
  renderCards(activeCards);
  updateStatistics();

  document.getElementById("results-count").textContent = "";

  try {
    const cards = await getCollectionCards(activeCollection);

    if (currentRequestId !== requestId) {
      return;
    }

    activeCards = cards;

    searchInput.disabled = false;

    renderCollectionStatus(`${activeCards.length} cards loaded.`);

    updateCards();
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

  searchInput.addEventListener("input", updateCards);

  if (COLLECTIONS.length > 0) {
    selectCollection(COLLECTIONS[0]);
  }
}

initialize();
