import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const STORAGE_KEY = "magicbinder_inventory";

const card = {
  id: "00000000-0000-0000-0000-000000000001",
  finishes: ["nonfoil", "foil"]
};

let inventory;
let storage;

beforeEach(async () => {
  vi.resetModules();

  storage = new Map();

  vi.stubGlobal("localStorage", {
    getItem: vi.fn(key => storage.get(key) ?? null),
    setItem: vi.fn((key, value) => {
      storage.set(key, String(value));
    }),
    removeItem: vi.fn(key => {
      storage.delete(key);
    }),
    clear: vi.fn(() => {
      storage.clear();
    })
  });

  inventory = await import("../js/inventory.js");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("inventory", () => {
  it("starts with an empty inventory", () => {
    expect(inventory.getInventory()).toEqual({});
  });

  it("returns zero for an unknown card", () => {
    expect(inventory.getQuantity(card.id)).toBe(0);
  });

  it("adds a card to the inventory", () => {
    inventory.updateQuantity(card, "nonfoil", 1);

    expect(inventory.getQuantity(card.id)).toBe(1);
    expect(inventory.isOwned(card.id)).toBe(true);
  });

  it("increments an existing card quantity", () => {
    inventory.updateQuantity(card, "nonfoil", 1);
    inventory.updateQuantity(card, "nonfoil", 1);

    expect(inventory.getQuantity(card.id)).toBe(2);
  });

  it("tracks quantities independently for each finish", () => {
    inventory.updateQuantity(card, "nonfoil", 2);
    inventory.updateQuantity(card, "foil", 1);

    expect(inventory.getQuantity(card.id, "nonfoil")).toBe(2);
    expect(inventory.getQuantity(card.id, "foil")).toBe(1);
    expect(inventory.getQuantity(card.id)).toBe(3);
  });

  it("checks ownership for a specific finish", () => {
    inventory.updateQuantity(card, "nonfoil", 1);

    expect(inventory.isOwned(card.id, "nonfoil")).toBe(true);
    expect(inventory.isOwned(card.id, "foil")).toBe(false);
  });

  it("decrements a card quantity", () => {
    inventory.updateQuantity(card, "nonfoil", 3);
    inventory.updateQuantity(card, "nonfoil", -1);

    expect(inventory.getQuantity(card.id)).toBe(2);
  });

  it("removes a card when its quantity reaches zero", () => {
    inventory.updateQuantity(card, "nonfoil", 1);
    inventory.updateQuantity(card, "nonfoil", -1);

    expect(inventory.getInventory()).toEqual({});
    expect(inventory.isOwned(card.id)).toBe(false);
  });

  it("prevents negative quantities", () => {
    inventory.updateQuantity(card, "nonfoil", -1);

    expect(inventory.getQuantity(card.id)).toBe(0);
  });

  it("prevents fractional quantities", () => {
    inventory.updateQuantity(card, "nonfoil", 1.5);

    expect(inventory.getQuantity(card.id)).toBe(0);
  });

  it("rejects unsupported finishes", () => {
    expect(() => {
      inventory.updateQuantity(card, "etched", 1);
    }).toThrow("Invalid finish");
  });

  it("counts duplicates for a specific finish", () => {
    inventory.updateQuantity(card, "nonfoil", 3);

    expect(inventory.getDuplicates(card.id, "nonfoil")).toBe(2);
  });

  it("counts duplicates independently across finishes", () => {
    inventory.updateQuantity(card, "nonfoil", 3);
    inventory.updateQuantity(card, "foil", 2);

    expect(inventory.getDuplicates(card.id)).toBe(3);
  });

  it("does not count different finishes as duplicates", () => {
    inventory.updateQuantity(card, "nonfoil", 1);
    inventory.updateQuantity(card, "foil", 1);

    expect(inventory.getDuplicates(card.id)).toBe(0);
  });

  it("persists inventory changes to localStorage", () => {
    inventory.updateQuantity(card, "nonfoil", 2);

    expect(JSON.parse(storage.get(STORAGE_KEY))).toEqual({
      [card.id]: {
        nonfoil: 2
      }
    });
  });

  it("restores a previously saved inventory", async () => {
    inventory.updateQuantity(card, "foil", 3);

    vi.resetModules();

    const restoredInventory = await import("../js/inventory.js");

    expect(restoredInventory.getQuantity(card.id, "foil")).toBe(3);
  });

  it("returns an independent copy of the inventory", () => {
    inventory.updateQuantity(card, "nonfoil", 1);

    const copy = inventory.getInventory();

    copy[card.id].nonfoil = 99;

    expect(inventory.getQuantity(card.id)).toBe(1);
  });

  it("replaces the entire inventory", () => {
    inventory.updateQuantity(card, "nonfoil", 1);

    inventory.replaceInventory({
      [card.id]: {
        foil: 4
      }
    });

    expect(inventory.getQuantity(card.id, "nonfoil")).toBe(0);
    expect(inventory.getQuantity(card.id, "foil")).toBe(4);
  });

  it("rejects an invalid inventory replacement", () => {
    inventory.updateQuantity(card, "nonfoil", 1);

    expect(() => {
      inventory.replaceInventory({
        invalid: {
          nonfoil: 2
        }
      });
    }).toThrow("Invalid card identifier");

    expect(inventory.getQuantity(card.id)).toBe(1);
  });

  it("prevents overwriting changes made in another tab", () => {
    storage.set(STORAGE_KEY, JSON.stringify({
      [card.id]: {
        foil: 5
      }
    }));

    expect(() => {
      inventory.updateQuantity(card, "nonfoil", 1);
    }).toThrow("Inventory changed in another tab");

    expect(inventory.getQuantity(card.id)).toBe(0);
  });

  it("rolls back changes when saving fails", () => {
    inventory.updateQuantity(card, "nonfoil", 1);

    localStorage.setItem.mockImplementation(() => {
      throw new Error("Storage unavailable.");
    });

    expect(() => {
      inventory.updateQuantity(card, "nonfoil", 1);
    }).toThrow("Storage unavailable.");

    expect(inventory.getQuantity(card.id)).toBe(1);
  });
});

describe("validateInventory", () => {
  it("accepts a valid inventory", () => {
    expect(() => {
      inventory.validateInventory({
        [card.id]: {
          nonfoil: 2,
          foil: 1
        }
      });
    }).not.toThrow();
  });

  it("rejects an invalid inventory format", () => {
    expect(() => {
      inventory.validateInventory([]);
    }).toThrow("Invalid inventory format");
  });

  it("rejects invalid card identifiers", () => {
    expect(() => {
      inventory.validateInventory({
        invalid: {
          nonfoil: 1
        }
      });
    }).toThrow("Invalid card identifier");
  });

  it("rejects invalid card finishes", () => {
    expect(() => {
      inventory.validateInventory({
        [card.id]: []
      });
    }).toThrow("Invalid card finishes");
  });

  it("rejects empty card finishes", () => {
    expect(() => {
      inventory.validateInventory({
        [card.id]: {}
      });
    }).toThrow("Missing card finishes");
  });

  it("rejects unknown finish types", () => {
    expect(() => {
      inventory.validateInventory({
        [card.id]: {
          unknown: 1
        }
      });
    }).toThrow("Invalid finish");
  });

  it.each([0, -1, 1.5, "2", null, Infinity])(
    "rejects an invalid quantity: %s",
    quantity => {
      expect(() => {
        inventory.validateInventory({
          [card.id]: {
            nonfoil: quantity
          }
        });
      }).toThrow("Invalid card quantity");
    }
  );
});