const STORAGE_KEY = "magicbinder_inventory";

const VALID_FINISHES = [
  "nonfoil",
  "foil",
  "etched"
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let snapshot;
let inventory = loadInventory();

export function isObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

export function validateInventory(data) {
  if (!isObject(data)) {
    throw new Error("Invalid inventory format.");
  }

  for (const [cardId, finishes] of Object.entries(data)) {
    if (!UUID_PATTERN.test(cardId)) {
      throw new Error("Invalid card identifier.");
    }

    if (!isObject(finishes)) {
      throw new Error("Invalid card finishes.");
    }

    if (Object.keys(finishes).length === 0) {
      throw new Error("Missing card finishes.");
    }

    for (const [finish, quantity] of Object.entries(finishes)) {
      if (!VALID_FINISHES.includes(finish)) {
        throw new Error(`Invalid finish: ${finish}`);
      }

      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new Error("Invalid card quantity.");
      }
    }
  }
}

function loadInventory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    let data = {};

    if (raw !== null) {
      data = JSON.parse(raw);

      validateInventory(data);
    }

    snapshot = raw;

    return data;
  } catch (error) {
    console.error("Unable to load inventory.", error);

    return {};
  }
}

export function checkStorage() {
  if (snapshot === undefined) {
    throw new Error(
      "Unable to read the saved inventory. Changes are blocked."
    );
  }

  if (localStorage.getItem(STORAGE_KEY) !== snapshot) {
    throw new Error(
      "Inventory changed in another tab. Reload before continuing."
    );
  }
}

function saveInventory(data = inventory) {
  checkStorage();

  const raw = JSON.stringify(data);

  localStorage.setItem(STORAGE_KEY, raw);

  snapshot = raw;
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
  if (!VALID_FINISHES.includes(finish) || !card.finishes.includes(finish)) {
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
  validateInventory(data);

  const replacement = structuredClone(data);

  saveInventory(replacement);

  inventory = replacement;
}

export function setMemoryInventory(data) {
  validateInventory(data);

  inventory = structuredClone(data);
}

export function clearMemoryInventory() {
  setMemoryInventory({});
}

export function getLocalInventory() {
  const raw = localStorage.getItem(STORAGE_KEY);

  if (raw === null) {
    return {};
  }

  const data = JSON.parse(raw);

  validateInventory(data);

  return data;
}
