import { getInventory, getQuantity } from "./inventory.js";

const EXPORT_VERSION = 1;

const VALID_FINISHES = [
  "nonfoil",
  "foil",
  "etched"
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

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

function isObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function validateInventory(inventory) {
  if (!isObject(inventory)) {
    throw new Error("Invalid inventory format.");
  }

  for (const [cardId, finishes] of Object.entries(inventory)) {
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