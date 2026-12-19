import { COLLECTIONS } from "./collections.js";
import { loadCollectionForDisplay } from "./api.js";
import { getCollectionStatistics } from "./statistics.js";
import { searchCards, filterCards } from "./filters.js";
import { sortCards } from "./sort.js";
import { exportJSON, importJSON, exportCSV } from "./transfer.js";
import { signIn, signOut, onAuthStateChange } from "./auth.js";
import {
  fetchInventory,
  changeQuantity,
  replaceRemoteInventory
} from "./sync.js";

import {
  setQuantity,
  setMemoryInventory,
  clearMemoryInventory
} from "./inventory.js";

import {
  configureInventoryControls,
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

let activeUserId = null;
let inventoryRequestId = 0;
let inventoryReady = false;
let inventoryLoading = false;
let inventoryWriting = false;
let catalogReady = false;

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

function refreshInventory() {
  const editable = inventoryReady && !inventoryWriting;

  configureInventoryControls(editable, handleQuantityChange);

  exportJSONButton.disabled = !editable;
  exportCSVButton.disabled = !editable || !catalogReady;
  importJSONButton.disabled = !editable;

  clearCardCache();

  updateCards();
  updateStatistics();
}

async function handleQuantityChange(card, finish, change) {
  if (!inventoryReady || inventoryWriting || !activeUserId) {
    return;
  }

  if (
    !card.finishes.includes(finish) ||
    (change !== -1 && change !== 1)
  ) {
    return;
  }

  const userId = activeUserId;
  const generation = inventoryRequestId;

  inventoryWriting = true;

  refreshInventory();
  renderInventoryStatus("Saving inventory...");

  try {
    const quantity = await changeQuantity(
      card.id,
      finish,
      change
    );

    if (
      generation !== inventoryRequestId ||
      userId !== activeUserId
    ) {
      return;
    }

    setQuantity(card.id, finish, quantity);

    renderInventoryStatus("Inventory saved.");
  } catch (error) {
    if (
      generation === inventoryRequestId &&
      userId === activeUserId
    ) {
      console.error(error);

      inventoryReady = false;

      renderInventoryStatus(
        "Unable to confirm save. Reload before editing again."
      );
    }
  } finally {
    if (
      generation === inventoryRequestId &&
      userId === activeUserId
    ) {
      inventoryWriting = false;

      refreshInventory();
    }
  }
}

async function loadUserInventory(userId, currentRequestId) {
  try {
    const inventory = await fetchInventory(userId);

    if (
      currentRequestId !== inventoryRequestId ||
      userId !== activeUserId
    ) {
      return;
    }

    setMemoryInventory(inventory);

    inventoryReady = true;

    refreshInventory();

    authStatus.textContent = "";
  } catch (error) {
    if (
      currentRequestId !== inventoryRequestId ||
      userId !== activeUserId
    ) {
      return;
    }

    console.error(error);

    inventoryReady = false;
    authStatus.textContent = "Unable to load your inventory.";
  } finally {
    if (
      currentRequestId === inventoryRequestId &&
      userId === activeUserId
    ) {
      inventoryLoading = false;
    }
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

    const userId = session.user.id;

    if (
      activeUserId === userId &&
      (inventoryReady || inventoryLoading)
    ) {
      return;
    }

    activeUserId = userId;
    inventoryWriting = false;
    inventoryReady = false;
    inventoryLoading = true;

    const currentRequestId = ++inventoryRequestId;

    clearMemoryInventory();
    refreshInventory();

    authStatus.textContent = "Loading your inventory...";

    setTimeout(() => {
      if (currentRequestId !== inventoryRequestId) {
        return;
      }

      loadUserInventory(userId, currentRequestId);
    }, 0);
  } else {
    activeUserId = null;
    inventoryWriting = false;
    inventoryReady = false;
    inventoryLoading = false;

    inventoryRequestId++;

    clearMemoryInventory();
    refreshInventory();

    authUser.textContent = "";
    authUser.hidden = true;
    signInButton.hidden = false;
    signOutButton.hidden = true;
    authStatus.textContent = "";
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
  catalogReady = !disabled;
  exportCSVButton.disabled = disabled || !inventoryReady || inventoryWriting;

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
  if (!inventoryReady || inventoryWriting) {
    return;
  }
  try {
    exportJSON();

    renderInventoryStatus("JSON download started.");
  } catch (error) {
    console.error(error);

    renderInventoryStatus("Unable to export inventory.");
  }
}

function handleImportJSON() {
  if (!inventoryReady || inventoryWriting || !activeUserId) {
    return;
  }

  const userId = activeUserId;
  const generation = inventoryRequestId;

  const input = document.createElement("input");

  input.type = "file";
  input.accept = ".json,application/json";

  input.addEventListener("change", async () => {
    const file = input.files[0];

    if (!file) {
      return;
    }

    if (
      generation !== inventoryRequestId ||
      userId !== activeUserId ||
      !inventoryReady ||
      inventoryWriting
    ) {
      return;
    }

    inventoryWriting = true;

    refreshInventory();
    renderInventoryStatus("Validating inventory...");

    let writeStarted = false;

    try {
      const inventory = await importJSON(file);

      if (
        generation !== inventoryRequestId ||
        userId !== activeUserId
      ) {
        return;
      }

      const confirmed = window.confirm(
        "Importing this file will replace your entire inventory. Continue?"
      );

      if (!confirmed) {
        renderInventoryStatus("Import cancelled.");

        return;
      }

      renderInventoryStatus("Importing inventory...");

      writeStarted = true;

      await replaceRemoteInventory(inventory);

      if (
        generation !== inventoryRequestId ||
        userId !== activeUserId
      ) {
        return;
      }

      setMemoryInventory(inventory);

      renderInventoryStatus("Inventory imported successfully.");
    } catch (error) {
      if (
        generation !== inventoryRequestId ||
        userId !== activeUserId
      ) {
        return;
      }

      console.error(error);

      if (writeStarted) {
        inventoryReady = false;

        renderInventoryStatus(
          "Unable to confirm import. Reload before editing again."
        );
      } else {
        renderInventoryStatus(
          error.message || "Unable to import inventory."
        );
      }
    } finally {
      if (
        generation === inventoryRequestId &&
        userId === activeUserId
      ) {
        inventoryWriting = false;

        refreshInventory();
      }
    }
  });

  input.click();
}

function handleExportCSV() {
  if (!inventoryReady || inventoryWriting || !catalogReady) {
    return;
  }
  try {
    exportCSV(activeCollection, activeCards);

    renderInventoryStatus("CSV download started.");
  } catch (error) {
    console.error(error);

    renderInventoryStatus(error.message);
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
  importJSONButton.addEventListener("click", handleImportJSON);
  exportCSVButton.addEventListener("click", handleExportCSV);

  importJSONButton.disabled = true;
  exportJSONButton.disabled = true;

  initializeAuth();

  if (COLLECTIONS.length > 0) {
    selectCollection(COLLECTIONS[0]);
  }
}

initialize();
