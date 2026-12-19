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

export function isOwned(cardId) {
  return Object.hasOwn(inventory, cardId);
}

export function toggleOwnership(card) {
  const previous = inventory[card.id];

  if (isOwned(card.id)) {
    delete inventory[card.id];
  } else {
    let finish = "nonfoil";

    if (!card.finishes.includes("nonfoil")) {
      finish = card.finishes[0];
    }

    inventory[card.id] = {
      [finish]: 1
    };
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

  return isOwned(card.id);
}
