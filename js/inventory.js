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

function getDefaultFinish(card) {
  if (card.finishes.includes("nonfoil")) {
    return "nonfoil";
  }

  return card.finishes[0];
}

export function getQuantity(cardId) {
  const finishes = inventory[cardId];

  if (!finishes) {
    return 0;
  }

  return Object.values(finishes).reduce((total, quantity) => {
    return total + quantity;
  }, 0);
}

export function isOwned(cardId) {
  return getQuantity(cardId) > 0;
}

export function getDuplicates(cardId) {
  return Math.max(0, getQuantity(cardId) - 1);
}

export function updateQuantity(card, change) {
  const finish = getDefaultFinish(card);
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