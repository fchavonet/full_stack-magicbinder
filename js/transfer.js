import { COLLECTIONS } from "./collections.js";
import { getCollectionCards } from "./api.js";

import {
  getInventory,
  getQuantity,
  isObject,
  checkStorage,
  validateInventory
} from "./inventory.js";

const EXPORT_VERSION = 1;

function getCurrentDate() {
  return new Date().toISOString().slice(0, 10);
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function exportJSON() {
  const data = {
    application: "MagicBinder",
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    inventory: getInventory()
  };

  const content = JSON.stringify(data, null, 2);

  downloadFile(
    content,
    `magicbinder-inventory-${getCurrentDate()}.json`,
    "application/json;charset=utf-8"
  );
}

async function validateCatalog(inventory) {
  const pending = new Set(Object.keys(inventory));

  for (const collection of COLLECTIONS) {
    if (pending.size === 0) {
      return;
    }

    let cards;

    try {
      cards = await getCollectionCards(collection);
    } catch (error) {
      throw new Error(
        `Unable to verify ${collection.name}. Please try again later.`,
        { cause: error }
      );
    }

    for (const card of cards) {
      if (!pending.has(card.id)) {
        continue;
      }

      for (const finish of Object.keys(inventory[card.id])) {
        if (!card.finishes.includes(finish)) {
          throw new Error(
            `Unsupported finish "${finish}" for ${card.set.toUpperCase()} #${card.collector_number} (${card.name}).`
          );
        }
      }

      pending.delete(card.id);
    }
  }

  if (pending.size > 0) {
    const [firstId] = pending;

    throw new Error(
      `Cards not found in the supported collections: ${pending.size}. First ID: ${firstId}.`
    );
  }
}

export async function importJSON(file) {
  const content = await file.text();

  let data;

  try {
    data = JSON.parse(content);
  } catch {
    throw new Error("Invalid JSON file.");
  }

  if (!isObject(data) || data.application !== "MagicBinder") {
    throw new Error("Invalid MagicBinder backup.");
  }

  if (data.version !== EXPORT_VERSION) {
    throw new Error("Unsupported backup version.");
  }

  validateInventory(data.inventory);

  await validateCatalog(data.inventory);

  return data.inventory;
}

function escapeCSV(value) {
  let text = String(value);

  if (/^[\s]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

export function exportCSV(collection, cards) {
  checkStorage();

  const rows = [
    [
      "Scryfall ID",
      "Name",
      "Set",
      "Set code",
      "Collector number",
      "Rarity",
      "Finish",
      "Quantity"
    ]
  ];

  for (const card of cards) {
    for (const finish of card.finishes) {
      const quantity = getQuantity(card.id, finish);

      if (quantity === 0) {
        continue;
      }

      rows.push([
        card.id,
        card.name,
        card.set_name,
        card.set.toUpperCase(),
        card.collector_number,
        card.rarity,
        finish,
        quantity
      ]);
    }
  }

  if (rows.length === 1) {
    throw new Error("No owned cards to export.");
  }

  const content = rows
    .map(row => row.map(escapeCSV).join(","))
    .join("\r\n");

  downloadFile(
    "\uFEFF" + content,
    `magicbinder-${collection.id}-${getCurrentDate()}.csv`,
    "text/csv;charset=utf-8"
  );
}