const STORAGE_KEY = "magicbinder_inventory";

const VALID_FINISHES = [
  "nonfoil",
  "foil",
  "etched"
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let inventory = {};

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

      if (
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > 2147483647
      ) {
        throw new Error("Invalid card quantity.");
      }
    }
  }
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

  const finishes = { ...inventory[card.id] };
  const quantity = (finishes[finish] || 0) + change;

  if (
    !Number.isInteger(quantity) ||
    quantity < 0 ||
    quantity > 2147483647
  ) {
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
}

export function getInventory() {
  return structuredClone(inventory);
}

export function replaceInventory(data) {
  setMemoryInventory(data);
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
