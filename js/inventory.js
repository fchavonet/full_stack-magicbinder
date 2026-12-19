const STORAGE_KEY = "magicbinder_inventory";

const inventory = loadInventory();

function loadInventory() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (data && typeof data === "object" && !Array.isArray(data)) {
      return data;
    }
  } catch (error) {
    console.error("Unable to load inventory.", error);
  }

  return {};
}

function saveInventory() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(inventory));
}

export function getQuantity(cardId, finish = null) {
  const finishes = inventory[cardId];

  if (!finishes) {
    return 0;
  }

  if (finish !== null) {
    return finishes[finish] || 0;
  }

  return Object.values(finishes).reduce((total, quantity) => {
    return total + quantity;
  }, 0);
}

export function isOwned(cardId, finish = null) {
  return getQuantity(cardId, finish) > 0;
}

export function getDuplicates(cardId, finish = null) {
  if (finish !== null) {
    return Math.max(0, getQuantity(cardId, finish) - 1);
  }

  const finishes = inventory[cardId];

  if (!finishes) {
    return 0;
  }

  return Object.values(finishes).reduce((total, quantity) => {
    return total + Math.max(0, quantity - 1);
  }, 0);
}

export function updateQuantity(card, finish, change) {
  if (!card.finishes.includes(finish)) {
    throw new Error(`Invalid finish: ${finish}`);
  }

  const previous = inventory[card.id];
  const finishes = { ...previous };

  const quantity = (finishes[finish] || 0) + change;

  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    return;
  }

  if (quantity === 0) {
    delete finishes[finish];
  } else {
    finishes[finish] = quantity;
  }

  if (Object.keys(finishes).length === 0) {
    delete inventory[card.id];
  } else {
    inventory[card.id] = finishes;
  }

  try {
    saveInventory();
  } catch (error) {
    if (previous) {
      inventory[card.id] = previous;
    } else {
      delete inventory[card.id];
    }

    throw error;
  }
}

export function getInventory() {
  return structuredClone(inventory);
}

export function replaceInventory(data) {
  const replacement = structuredClone(data);

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(replacement)
  );

  for (const cardId of Object.keys(inventory)) {
    delete inventory[cardId];
  }

  Object.assign(inventory, replacement);
}
