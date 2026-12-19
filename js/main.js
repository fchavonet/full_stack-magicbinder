import { COLLECTIONS } from "./collections.js";
import { getCollectionCards } from "./api.js";
import { getCollectionStatistics } from "./statistics.js";
import { searchCards, filterCards } from "./filters.js";

import {
  renderCollections,
  renderActiveCollection,
  renderCollectionStatus,
  renderCards,
  renderStatistics,
  renderResultsCount,
  renderFilters
} from "./render.js";

const searchInput = document.getElementById("search");
const ownershipFilter = document.getElementById("ownership-filter");
const setFilter = document.getElementById("set-filter");
const rarityFilter = document.getElementById("rarity-filter");
const finishFilter = document.getElementById("finish-filter");
const colorFilter = document.getElementById("color-filter");
const resetFiltersButton = document.getElementById("reset-filters");

const filterControls = [
  ownershipFilter,
  setFilter,
  rarityFilter,
  finishFilter,
  colorFilter
];

let activeCollection = null;
let activeCards = [];
let requestId = 0;

function updateStatistics() {
  const statistics = getCollectionStatistics(activeCards);

  renderStatistics(statistics);
}

function getActiveFilters() {
  return {
    ownership: ownershipFilter.value,
    set: setFilter.value,
    rarity: rarityFilter.value,
    finish: finishFilter.value,
    color: colorFilter.value
  };
}

function resetFilters() {
  searchInput.value = "";

  for (const filter of filterControls) {
    filter.value = "";
  }
}

function setFiltersDisabled(disabled) {
  searchInput.disabled = disabled;
  resetFiltersButton.disabled = disabled;

  for (const filter of filterControls) {
    filter.disabled = disabled;
  }
}

function updateCards() {
  const filters = getActiveFilters();

  const searchedCards = searchCards(
    activeCards,
    searchInput.value
  );

  const filteredCards = filterCards(
    searchedCards,
    filters
  );

  renderCards(filteredCards);
  renderResultsCount(filteredCards.length);
}

function handleInventoryUpdate() {
  updateStatistics();

  if (ownershipFilter.value) {
    updateCards();
  }
}

async function selectCollection(collection) {
  const currentRequestId = ++requestId;

  activeCollection = collection;
  activeCards = [];

  resetFilters();
  setFiltersDisabled(true);

  renderActiveCollection(activeCollection);
  renderCollectionStatus("Loading cards...");
  renderCards(activeCards);
  renderFilters(activeCards);

  updateStatistics();

  document.getElementById("results-count").textContent = "";

  try {
    const cards = await getCollectionCards(activeCollection);

    if (currentRequestId !== requestId) {
      return;
    }

    activeCards = cards;

    renderCollectionStatus(`${activeCards.length} cards loaded.`);
    renderFilters(activeCards);

    setFiltersDisabled(false);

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

  document.addEventListener(
    "inventory-updated",
    handleInventoryUpdate
  );

  searchInput.addEventListener("input", updateCards);

  for (const filter of filterControls) {
    filter.addEventListener("change", updateCards);
  }

  resetFiltersButton.addEventListener("click", () => {
    resetFilters();
    updateCards();
  });

  if (COLLECTIONS.length > 0) {
    selectCollection(COLLECTIONS[0]);
  }
}

initialize();
