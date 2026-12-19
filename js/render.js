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

const cardElements = new WeakMap();
const quantityUpdates = new WeakMap();

let inventoryEditable = false;
let onQuantityChange = null;

// INVENTORY CONTROLS
export function configureInventoryControls(editable, callback = null) {
  inventoryEditable = editable;
  onQuantityChange = callback;
}

// COLLECTION NAVIGATION
export function renderCollections(collections, onSelect) {
  const container = document.getElementById("collections");

  container.replaceChildren();

  for (const collection of collections) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = collection.name;
    button.dataset.collectionId = collection.id;

    button.className = "-mb-px shrink-0 cursor-pointer whitespace-nowrap border-b-2 border-transparent py-4 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-950 aria-pressed:border-zinc-950 aria-pressed:text-zinc-950 focus-visible:outline-2 focus-visible:outline-zinc-400";

    button.setAttribute("aria-pressed", "false");

    button.addEventListener("click", () => {
      onSelect(collection);
    });

    container.appendChild(button);
  }
}

// ACTIVE COLLECTION
export function renderActiveCollection(collection) {
  const buttons = document.querySelectorAll("#collections button");

  for (const button of buttons) {
    const isActive = button.dataset.collectionId === collection.id;

    button.setAttribute("aria-pressed", String(isActive));
  }

  document.getElementById("collection-name").textContent =
    collection.name;
}

// COLLECTION STATUS
export function renderCollectionStatus(message) {
  document.getElementById("collection-status").textContent = message;
}

// CARD IMAGES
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

// QUANTITY CONTROLS
function createQuantityControls(card) {
  const container = document.createElement("div");

  container.className = "mt-3 space-y-2";

  const updates = [];

  for (const finish of card.finishes) {
    const controls = document.createElement("div");
    const label = document.createElement("span");
    const decreaseButton = document.createElement("button");
    const quantity = document.createElement("output");
    const increaseButton = document.createElement("button");
    const stepper = document.createElement("div");

    const finishLabel = FINISH_LABELS[finish] || finish;

    let pending = false;

    controls.dataset.finish = finish;

    controls.className = "flex flex-wrap items-center justify-between gap-2";

    label.textContent = finishLabel;
    label.className = "text-xs text-zinc-500";

    stepper.className = "flex shrink-0 items-center overflow-hidden rounded-md border border-zinc-200 bg-white";

    decreaseButton.type = "button";
    decreaseButton.textContent = "−";

    decreaseButton.className = "flex size-8 cursor-pointer items-center justify-center text-sm transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-30";

    decreaseButton.setAttribute(
      "aria-label",
      `Decrease ${finishLabel} quantity of ${card.name}`
    );

    increaseButton.type = "button";
    increaseButton.textContent = "+";

    increaseButton.className = "flex size-8 cursor-pointer items-center justify-center text-sm transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-30";

    increaseButton.setAttribute(
      "aria-label",
      `Increase ${finishLabel} quantity of ${card.name}`
    );

    quantity.className = "min-w-8 px-1 text-center text-xs font-medium tabular-nums";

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

    stepper.append(
      decreaseButton,
      quantity,
      increaseButton
    );

    controls.append(label, stepper);

    container.appendChild(controls);
  }

  quantityUpdates.set(container, () => {
    for (const update of updates) {
      update();
    }
  });

  return container;
}

// CARD ELEMENT
function createCardElement(card) {
  const item = document.createElement("li");
  const article = document.createElement("article");
  const title = document.createElement("h3");
  const metadata = document.createElement("p");
  const imageContainer = document.createElement("div");

  item.className = "min-w-0";

  article.className = "min-w-0";
  article.dataset.cardId = card.id;

  imageContainer.className = "relative";

  title.className = "mt-3 truncate text-sm font-medium";

  metadata.className = "mt-1 truncate text-xs text-zinc-500";

  if (card.layout === "art_series") {
    title.textContent = card.card_faces?.[0]?.name || card.name;
  } else {
    title.textContent = card.name;
  }

  title.title = title.textContent;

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

    image.className = "block aspect-[244/340] w-full rounded-[4.5%] object-contain";

    imageContainer.appendChild(image);

    if (images.length > 1 && card.layout !== "art_series") {
      const flipButton = document.createElement("button");
      const icon = document.createElement("i");

      flipButton.type = "button";
      flipButton.title = "Flip card";

      flipButton.className = "absolute right-2 bottom-2 flex size-9 cursor-pointer items-center justify-center rounded-full bg-zinc-950/80 text-white backdrop-blur-sm transition-colors hover:bg-zinc-950";

      flipButton.setAttribute(
        "aria-label",
        `Flip ${card.name}`
      );

      icon.className = "bi bi-arrow-repeat";
      icon.setAttribute("aria-hidden", "true");

      flipButton.appendChild(icon);

      flipButton.addEventListener("click", () => {
        currentFace = (currentFace + 1) % images.length;

        image.alt = images[currentFace].name;
        image.src = images[currentFace].url;
      });

      imageContainer.appendChild(flipButton);
    }
  } else {
    const icon = document.createElement("i");

    imageContainer.className = "flex aspect-[244/340] items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100 text-zinc-400";

    icon.className = "bi bi-image text-2xl";
    icon.setAttribute("aria-hidden", "true");

    imageContainer.appendChild(icon);
  }

  const rarityLabel = RARITY_LABELS[card.rarity] || card.rarity;

  metadata.textContent =
    `${card.set.toUpperCase()} · #${card.collector_number} · ${rarityLabel}`;

  metadata.title = metadata.textContent;

  const quantityControls = createQuantityControls(card);

  article.append(
    imageContainer,
    title,
    metadata,
    quantityControls
  );

  item.appendChild(article);

  quantityUpdates.set(
    item,
    quantityUpdates.get(quantityControls)
  );

  return item;
}

// CACHED CARD ELEMENT
function getCardElement(card) {
  if (!cardElements.has(card)) {
    cardElements.set(card, createCardElement(card));
  }

  const item = cardElements.get(card);

  // Refresh quantities without rebuilding the card or losing its selected face.
  quantityUpdates.get(item)();

  return item;
}

// CARDS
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

// COLLECTION STATISTICS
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
    const label = document.createElement("span");
    const value = document.createElement("span");

    item.className = "flex flex-wrap items-center justify-between gap-2";

    label.textContent = FINISH_LABELS[finish] || finish;

    value.className = "font-medium tabular-nums text-zinc-950";

    value.textContent =
      `${data.owned}/${data.total} (${data.copies} copies)`;

    item.append(label, value);

    container.appendChild(item);
  }
}

// RESULTS COUNT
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

// FILTER OPTIONS
function renderFilterOptions(id, defaultLabel, options) {
  const select = document.getElementById(id);

  select.replaceChildren();

  select.appendChild(new Option(defaultLabel, ""));

  for (const [value, label] of options) {
    select.appendChild(new Option(label, value));
  }
}

// FILTERS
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

  renderFilterOptions(
    "set-filter",
    "All sets",
    sortedSets
  );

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

// INVENTORY STATUS
export function renderInventoryStatus(message) {
  document.getElementById("inventory-status").textContent = message;
}
