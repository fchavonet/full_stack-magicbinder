import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { importJSON, exportJSON, exportCSV } from "../js/transfer.js";
import { getCollectionCards } from "../js/api.js";
import { getInventory, getQuantity } from "../js/inventory.js";

vi.mock("../js/collections.js", () => ({
  COLLECTIONS: [
    {
      id: "tokens",
      name: "Tokens"
    }
  ]
}));

vi.mock("../js/api.js", () => ({
  getCollectionCards: vi.fn()
}));

vi.mock("../js/inventory.js", async () => {
  vi.stubGlobal("localStorage", {
    getItem: vi.fn(() => null)
  });

  const actual = await vi.importActual("../js/inventory.js");

  return {
    ...actual,
    getInventory: vi.fn(),
    getQuantity: vi.fn(),
    checkStorage: vi.fn()
  };
});

const collection = {
  id: "tokens",
  name: "Tokens"
};

const card = {
  id: "00000000-0000-0000-0000-000000000001",
  name: "Goblin",
  set: "m10",
  set_name: "Magic 2010",
  collector_number: "1",
  rarity: "common",
  finishes: ["nonfoil", "foil"]
};

const inventory = {
  [card.id]: {
    nonfoil: 2,
    foil: 1
  }
};

const backup = {
  application: "MagicBinder",
  version: 1,
  exportedAt: "2026-01-01T00:00:00.000Z",
  inventory
};

function createFile(data) {
  return {
    text: async () => JSON.stringify(data)
  };
}

let link;
let createObjectURL;

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

  getCollectionCards.mockResolvedValue([card]);
  getInventory.mockReturnValue(inventory);
  getQuantity.mockReturnValue(0);

  link = {
    href: "",
    download: "",
    click: vi.fn(),
    remove: vi.fn()
  };

  createObjectURL = vi.fn(() => "blob:magicbinder-test");

  vi.stubGlobal("URL", {
    createObjectURL,
    revokeObjectURL: vi.fn()
  });

  vi.stubGlobal("document", {
    createElement: vi.fn(() => link),
    body: {
      appendChild: vi.fn()
    }
  });
});

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("importJSON", () => {
  it("imports a valid MagicBinder backup", async () => {
    await expect(importJSON(createFile(backup)))
      .resolves.toEqual(inventory);
  });

  it("imports an empty inventory", async () => {
    await expect(importJSON(createFile({
      ...backup,
      inventory: {}
    }))).resolves.toEqual({});

    expect(getCollectionCards).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    const file = {
      text: async () => "{invalid"
    };

    await expect(importJSON(file))
      .rejects.toThrow("Invalid JSON file.");
  });

  it("rejects backups from another application", async () => {
    await expect(importJSON(createFile({
      ...backup,
      application: "Unknown"
    }))).rejects.toThrow("Invalid MagicBinder backup.");
  });

  it("rejects unsupported backup versions", async () => {
    await expect(importJSON(createFile({
      ...backup,
      version: 99
    }))).rejects.toThrow("Unsupported backup version.");
  });

  it("rejects invalid inventory data", async () => {
    await expect(importJSON(createFile({
      ...backup,
      inventory: []
    }))).rejects.toThrow("Invalid inventory format.");
  });

  it("rejects invalid card quantities", async () => {
    await expect(importJSON(createFile({
      ...backup,
      inventory: {
        [card.id]: {
          nonfoil: -1
        }
      }
    }))).rejects.toThrow("Invalid card quantity.");
  });

  it("rejects cards missing from the catalog", async () => {
    getCollectionCards.mockResolvedValue([]);

    await expect(importJSON(createFile(backup)))
      .rejects.toThrow("Cards not found in the supported collections");
  });

  it("rejects finishes unsupported by a card", async () => {
    await expect(importJSON(createFile({
      ...backup,
      inventory: {
        [card.id]: {
          etched: 1
        }
      }
    }))).rejects.toThrow('Unsupported finish "etched"');
  });

  it("rejects imports when the catalog is unavailable", async () => {
    getCollectionCards.mockRejectedValue(
      new Error("Network error.")
    );

    await expect(importJSON(createFile(backup)))
      .rejects.toThrow("Unable to verify Tokens.");
  });
});

describe("exportJSON", () => {
  it("generates the expected backup filename", () => {
    exportJSON();

    expect(link.download).toBe(
      "magicbinder-inventory-2026-01-01.json"
    );
  });

  it("exports the expected backup content", async () => {
    exportJSON();

    const blob = createObjectURL.mock.calls[0][0];
    const content = JSON.parse(await blob.text());

    expect(content).toEqual(backup);
  });

  it("triggers a file download", () => {
    exportJSON();

    expect(link.click).toHaveBeenCalledOnce();
    expect(link.remove).toHaveBeenCalledOnce();
  });

  it("revokes the temporary object URL", () => {
    exportJSON();

    vi.advanceTimersByTime(1000);

    expect(URL.revokeObjectURL).toHaveBeenCalledWith(
      "blob:magicbinder-test"
    );
  });
});

describe("exportCSV", () => {
  it("rejects collections without owned cards", () => {
    expect(() => {
      exportCSV(collection, [card]);
    }).toThrow("No owned cards to export.");
  });

  it("generates the expected CSV filename", () => {
    getQuantity.mockReturnValue(1);

    exportCSV(collection, [card]);

    expect(link.download).toBe(
      "magicbinder-tokens-2026-01-01.csv"
    );
  });

  it("exports only owned finishes", async () => {
    getQuantity.mockImplementation((id, finish) => {
      if (finish === "nonfoil") {
        return 2;
      }

      return 0;
    });

    exportCSV(collection, [card]);

    const blob = createObjectURL.mock.calls[0][0];
    const content = await blob.text();
    const rows = content.split("\r\n");

    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain('"nonfoil","2"');
    expect(content).not.toContain('"foil"');
  });

  it("escapes double quotes in CSV values", async () => {
    getQuantity.mockReturnValue(1);

    exportCSV(collection, [{
      ...card,
      name: 'Goblin "Warrior"'
    }]);

    const blob = createObjectURL.mock.calls[0][0];
    const content = await blob.text();

    expect(content).toContain('"Goblin ""Warrior"""');
  });

  it("protects CSV values against formula injection", async () => {
    getQuantity.mockReturnValue(1);

    exportCSV(collection, [{
      ...card,
      name: "=1+1"
    }]);

    const blob = createObjectURL.mock.calls[0][0];
    const content = await blob.text();

    expect(content).toContain('"\'=1+1"');
  });
});
