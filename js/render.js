import { getQuantity } from "./inventory.js";

const FINISH_LABELS = {
  nonfoil: "Non-Foil",
  foil: "Foil",
  etched: "Etched Foil"
};

const RARITY_LABELS = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  mythic: "Mythic",
  special: "Special",
  bonus: "Bonus"
};

let inventoryEditable = false;
let onQuantityChange = null;

export function configureInventoryControls(editable, callback = null) {
  inventoryEditable = editable;
  onQuantityChange = callback;

}

export function renderCollections(collections, onSelect) {
  const container = document.getElementById("collections");

  container.replaceChildren();

  for (const collection of collections) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = collection.name;
    button.dataset.collectionId = collection.id;
    button.setAttribute("aria-pressed", "false");

    button.addEventListener("click", () => {
      onSelect(collection);
    });

    container.appendChild(button);
  }
}

export function renderActiveCollection(collection) {
  const buttons = document.querySelectorAll(
    "#collections button"
  );

  for (const button of buttons) {
    const isActive = button.dataset.collectionId === collection.id;

    button.setAttribute("aria-pressed", String(isActive));
  }

  document.getElementById("collection-name").textContent =
    collection.name;
}

export function renderCollectionStatus(message) {
  document.getElementById("collection-status").textContent = message;
}

function getCardImages(card) {
  const images = [];

  if (card.image_uris?.normal) {
    images.push({
      name: card.name,
      url: card.image_uris.normal
    });
  } else if (card.card_faces) {
    for (const face of card.card_faces) {
      if (face.image_uris?.normal) {
        images.push({
          name: face.name,
          url: face.image_uris.normal
        });
      }
    }
  }

  return images;
}

function createQuantityControls(card) {
  const container = document.createElement("div");

  const updates = [];

  for (const finish of card.finishes) {
    const controls = document.createElement("div");
    const label = document.createElement("span");
    const decreaseButton = document.createElement("button");
    const quantity = document.createElement("output");
    const increaseButton = document.createElement("button");

    const finishLabel = FINISH_LABELS[finish] || finish;

    let pending = false;

    controls.dataset.finish = finish;

    label.textContent = finishLabel;

    decreaseButton.type = "button";
    decreaseButton.textContent = "-";
    decreaseButton.setAttribute(
      "aria-label",
      `Decrease ${finishLabel} quantity of ${card.name}`
    );

    increaseButton.type = "button";
    increaseButton.textContent = "+";
    increaseButton.setAttribute(
      "aria-label",
      `Increase ${finishLabel} quantity of ${card.name}`
    );

    quantity.setAttribute("aria-live", "polite");
    quantity.setAttribute(
      "aria-label",
      `${finishLabel} quantity of ${card.name}`
    );

    function updateControls() {
      const currentQuantity = getQuantity(card.id, finish);

      if (quantity.value !== String(currentQuantity)) {
        quantity.value = currentQuantity;
      }

      decreaseButton.disabled =
        !inventoryEditable ||
        pending ||
        currentQuantity === 0;

      increaseButton.disabled =
        !inventoryEditable ||
        pending ||
        currentQuantity >= 2147483647;
    }

    async function handleQuantityChange(change) {
      if (!inventoryEditable || !onQuantityChange || pending) {
        return;
      }

      pending = true;

      updateControls();

      try {
        await onQuantityChange(card, finish, change);
      } catch (error) {
        console.error("Unable to update inventory.", error);

        renderInventoryStatus("Unable to update inventory.");
      } finally {
        pending = false;

        updateControls();
      }
    }

    decreaseButton.addEventListener("click", () => {
      handleQuantityChange(-1);
    });

    increaseButton.addEventListener("click", () => {
      handleQuantityChange(1);
    });

    updates.push(updateControls);
    updateControls();

    controls.append(
      label,
      decreaseButton,
      quantity,
      increaseButton
    );

    container.appendChild(controls);
  }

  quantityUpdates.set(container, () => {
    for (const update of updates) {
      update();
    }
  });

  return container;
}

function createCardElement(card) {
  const item = document.createElement("li");
  const article = document.createElement("article");
  const title = document.createElement("h3");
  const metadata = document.createElement("p");

  article.dataset.cardId = card.id;

  if (card.layout === "art_series") {
    title.textContent = card.card_faces?.[0]?.name || card.name;
  } else {
    title.textContent = card.name;
  }

  const images = getCardImages(card);

  if (images.length > 0) {
    const image = document.createElement("img");

    let currentFace = 0;

    image.loading = "lazy";
    image.decoding = "async";
    image.width = 244;
    image.height = 340;
    image.alt = images[currentFace].name;
    image.src = images[currentFace].url;

    article.appendChild(image);

    if (images.length > 1 && card.layout !== "art_series") {
      const flipButton = document.createElement("button");

      flipButton.type = "button";
      flipButton.textContent = "Flip card";
      flipButton.setAttribute("aria-label", `Flip ${card.name}`);

      flipButton.addEventListener("click", () => {
        currentFace = (currentFace + 1) % images.length;

        image.alt = images[currentFace].name;
        image.src = images[currentFace].url;
      });

      article.appendChild(flipButton);
    }
  }

  metadata.textContent = `${card.set.toUpperCase()} · #${card.collector_number} · ${card.rarity}`;

  const quantityControls = createQuantityControls(card);

  article.append(title, metadata, quantityControls);
  item.appendChild(article);
  quantityUpdates.set(item, quantityUpdates.get(quantityControls));

  return item;
}

const cardElements = new WeakMap();
const quantityUpdates = new WeakMap();

function getCardElement(card) {
  if (!cardElements.has(card)) {
    cardElements.set(card, createCardElement(card));
  }

  const item = cardElements.get(card);

  // Refresh quantities without rebuilding the card or losing its selected face.
  quantityUpdates.get(item)();

  return item;
}

export function renderCards(cards) {
  const container = document.getElementById("cards");
  const items = cards.map(getCardElement);

  if (!container.childElementCount) {
    const fragment = document.createDocumentFragment();

    for (const item of items) {
      fragment.appendChild(item);
    }

    container.appendChild(fragment);

    return;
  }

  const visible = new Set(items);
  const focused = document.activeElement;

  for (const item of Array.from(container.children)) {
    if (!visible.has(item)) {
      item.remove();
    }
  }

  let cursor = container.firstElementChild;

  for (const item of items) {
    if (item === cursor) {
      cursor = cursor.nextElementSibling;
    } else {
      container.insertBefore(item, cursor);
    }
  }

  if (
    container.contains(focused) &&
    document.activeElement !== focused
  ) {
    focused.focus({ preventScroll: true });
  }
}

export function renderStatistics(statistics) {
  document.getElementById("total-cards").textContent =
    statistics.totalCards;

  document.getElementById("owned-cards").textContent =
    statistics.ownedCards;

  document.getElementById("missing-cards").textContent =
    statistics.missingCards;

  document.getElementById("total-copies").textContent =
    statistics.totalCopies;

  document.getElementById("duplicates").textContent =
    statistics.duplicates;

  document.getElementById("total-variants").textContent =
    statistics.totalVariants;

  document.getElementById("owned-variants").textContent =
    statistics.ownedVariants;

  document.getElementById("missing-variants").textContent =
    statistics.missingVariants;

  document.getElementById("collection-progress").value =
    statistics.completion;

  document.getElementById("collection-percentage").textContent =
    `${statistics.completion}%`;

  document.getElementById("master-progress").value =
    statistics.masterCompletion;

  document.getElementById("master-percentage").textContent =
    `${statistics.masterCompletion}%`;

  const container = document.getElementById("finish-statistics");

  container.replaceChildren();

  for (const [finish, data] of Object.entries(statistics.finishes)) {
    const item = document.createElement("li");

    const label = FINISH_LABELS[finish] || finish;

    item.textContent =
      `${label}: ${data.owned}/${data.total} (${data.copies} copies)`;

    container.appendChild(item);
  }
}

export function renderResultsCount(count) {
  const container = document.getElementById("results-count");

  if (count === 0) {
    container.textContent = "No cards found.";
  } else if (count === 1) {
    container.textContent = "1 card found.";
  } else {
    container.textContent = `${count} cards found.`;
  }
}

function renderFilterOptions(id, defaultLabel, options) {
  const select = document.getElementById(id);

  select.replaceChildren();

  select.appendChild(new Option(defaultLabel, ""));

  for (const [value, label] of options) {
    select.appendChild(new Option(label, value));
  }
}

export function renderFilters(cards) {
  const sets = new Map();
  const rarities = new Map();
  const finishes = new Map();

  for (const card of cards) {
    sets.set(
      card.set,
      `${card.set.toUpperCase()} - ${card.set_name}`
    );

    rarities.set(
      card.rarity,
      RARITY_LABELS[card.rarity] || card.rarity
    );

    for (const finish of card.finishes) {
      finishes.set(
        finish,
        FINISH_LABELS[finish] || finish
      );
    }
  }

  const sortedSets = [...sets].sort((a, b) => {
    return a[1].localeCompare(b[1]);
  });

  const sortedRarities = [...rarities].sort((a, b) => {
    return a[1].localeCompare(b[1]);
  });

  const sortedFinishes = [...finishes].sort((a, b) => {
    return a[1].localeCompare(b[1]);
  });

  renderFilterOptions("set-filter", "All sets", sortedSets);

  renderFilterOptions(
    "rarity-filter",
    "All rarities",
    sortedRarities
  );

  renderFilterOptions(
    "finish-filter",
    "All finishes",
    sortedFinishes
  );
}

export function renderInventoryStatus(message) {
  document.getElementById("inventory-status").textContent = message;
}
