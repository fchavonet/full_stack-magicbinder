import { COLLECTIONS } from "./collections.js";
import { loadCollectionForDisplay } from "./api.js";
import { getCollectionStatistics } from "./statistics.js";
import { searchCards, filterCards } from "./filters.js";
import { sortCards } from "./sort.js";
import { replaceInventory } from "./inventory.js";
import { exportJSON, importJSON, exportCSV } from "./transfer.js";
import { signIn, signOut, onAuthStateChange } from "./auth.js";

import {
  renderCollections,
  renderActiveCollection,
  renderCollectionStatus,
  renderCards,
  clearCardCache,
  renderStatistics,
  renderResultsCount,
  renderFilters,
  renderInventoryStatus
} from "./render.js";

const searchInput = document.getElementById("search");
const ownershipFilter = document.getElementById("ownership-filter");
const setFilter = document.getElementById("set-filter");
const rarityFilter = document.getElementById("rarity-filter");
const finishFilter = document.getElementById("finish-filter");
const colorFilter = document.getElementById("color-filter");
const sortBy = document.getElementById("sort-by");
const sortDirection = document.getElementById("sort-direction");
const resetFiltersButton = document.getElementById("reset-filters");
const resultsCount = document.getElementById("results-count");

const exportJSONButton = document.getElementById("export-json");
const importJSONButton = document.getElementById("import-json");
const importFile = document.getElementById("import-file");
const exportCSVButton = document.getElementById("export-csv");

const authUser = document.getElementById("auth-user");
const signInButton = document.getElementById("sign-in");
const signOutButton = document.getElementById("sign-out");
const authStatus = document.getElementById("auth-status");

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
let searchTimer;

async function handleSignIn() {
  authStatus.textContent = "";
  signInButton.disabled = true;

  try {
    await signIn();
  } catch (error) {
    console.error(error);

    authStatus.textContent = "Unable to sign in with Google.";
    signInButton.disabled = false;
  }
}

async function handleSignOut() {
  authStatus.textContent = "";
  signOutButton.disabled = true;

  try {
    await signOut();
  } catch (error) {
    console.error(error);

    authStatus.textContent = "Unable to sign out.";
  } finally {
    signOutButton.disabled = false;
  }
}

function handleAuthStateChange(event, session) {
  signInButton.disabled = false;
  signOutButton.disabled = false;

  if (session) {
    authUser.textContent = session.user.email || "";
    authUser.hidden = false;
    signInButton.hidden = true;
    signOutButton.hidden = false;
  } else {
    authUser.textContent = "";
    authUser.hidden = true;
    signInButton.hidden = false;
    signOutButton.hidden = true;
  }
}

function initializeAuth() {
  signInButton.addEventListener("click", handleSignIn);
  signOutButton.addEventListener("click", handleSignOut);

  onAuthStateChange(handleAuthStateChange);
}

function handleSearch() {
  clearTimeout(searchTimer);

  if (!searchInput.value.trim()) {
    updateCards();

    return;
  }

  searchTimer = setTimeout(updateCards, 200);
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
  clearTimeout(searchTimer);

  searchInput.value = "";

  for (const filter of filterControls) {
    filter.value = "";
  }

  sortBy.value = "";
  sortDirection.value = "asc";
  sortDirection.disabled = true;
}

function setFiltersDisabled(disabled) {
  searchInput.disabled = disabled;
  resetFiltersButton.disabled = disabled;
  sortBy.disabled = disabled;
  sortDirection.disabled = disabled || !sortBy.value;
  exportCSVButton.disabled = disabled;

  for (const filter of filterControls) {
    filter.disabled = disabled;
  }
}

function updateStatistics() {
  const statistics = getCollectionStatistics(activeCards);

  renderStatistics(statistics);
}

function updateCards() {
  clearTimeout(searchTimer);

  const filters = getActiveFilters();

  const searchedCards = searchCards(
    activeCards,
    searchInput.value
  );

  const filteredCards = filterCards(
    searchedCards,
    filters
  );

  const sortedCards = sortCards(
    filteredCards,
    sortBy.value,
    sortDirection.value,
    filters.finish || null
  );

  renderCards(sortedCards);
  renderResultsCount(sortedCards.length);
}

function handleInventoryUpdate() {
  updateStatistics();

  if (
    ownershipFilter.value ||
    sortBy.value === "quantity" ||
    sortBy.value === "duplicates"
  ) {
    updateCards();
  }
}

function handleExportJSON() {
  try {
    exportJSON();

    renderInventoryStatus("JSON download started.");
  } catch (error) {
    console.error(error);

    renderInventoryStatus("Unable to export inventory.");
  }
}

function handleExportCSV() {
  try {
    exportCSV(activeCollection, activeCards);

    renderInventoryStatus("CSV download started.");
  } catch (error) {
    console.error(error);

    renderInventoryStatus(error.message);
  }
}

async function handleImportJSON() {
  const file = importFile.files[0];

  if (!file) {
    return;
  }

  importJSONButton.disabled = true;

  try {
    const inventory = await importJSON(file);
    const totalCards = Object.keys(inventory).length;

    const confirmed = window.confirm(
      `This backup contains ${totalCards} different cards.\n\n` +
      "Importing it will replace your entire inventory " +
      "across all collections.\n\n" +
      "Do you want to continue?"
    );

    if (!confirmed) {
      renderInventoryStatus("Import cancelled.");

      return;
    }

    replaceInventory(inventory);

    clearCardCache();

    updateCards();
    updateStatistics();

    renderInventoryStatus("Inventory imported successfully.");
  } catch (error) {
    console.error(error);

    renderInventoryStatus(error.message);
  } finally {
    importFile.value = "";
    importJSONButton.disabled = false;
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
  renderInventoryStatus("");
  renderCards(activeCards);
  renderFilters(activeCards);

  updateStatistics();

  resultsCount.textContent = "";

  try {
    const { cards, stale } = await loadCollectionForDisplay(collection);

    if (currentRequestId !== requestId) {
      return;
    }

    activeCards = cards;

    let message = `${activeCards.length} cards loaded.`;

    if (stale) {
      message += " The catalog may be out of date.";
    }

    renderCollectionStatus(message);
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
  initializeAuth();

  setFiltersDisabled(true);

  renderCollections(COLLECTIONS, selectCollection);

  document.addEventListener(
    "inventory-updated",
    handleInventoryUpdate
  );

  searchInput.addEventListener("input", handleSearch);

  for (const filter of filterControls) {
    filter.addEventListener("change", updateCards);
  }

  sortBy.addEventListener("change", () => {
    sortDirection.disabled = !sortBy.value;

    updateCards();
  });

  sortDirection.addEventListener("change", updateCards);

  resetFiltersButton.addEventListener("click", () => {
    resetFilters();
    updateCards();
  });

  exportJSONButton.addEventListener("click", handleExportJSON);
  exportCSVButton.addEventListener("click", handleExportCSV);

  importJSONButton.addEventListener("click", () => {
    importFile.click();
  });

  importFile.addEventListener("change", handleImportJSON);

  if (COLLECTIONS.length > 0) {
    selectCollection(COLLECTIONS[0]);
  }
}

initialize();
