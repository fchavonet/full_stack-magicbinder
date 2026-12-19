import { describe, it, expect, vi, beforeEach } from "vitest";

const card = {
  id: "00000000-0000-0000-0000-000000000001",
  finishes: ["nonfoil", "foil"]
};

let inventory;
let storage;

beforeEach(async () => {
  vi.resetModules();

  inventory = await import("../js/inventory.js");
});

describe("inventory", () => {
  it("starts with an empty inventory", () => {
    expect(inventory.getInventory()).toEqual({});
  });

  it("returns zero for an unknown card", () => {
    expect(inventory.getQuantity(card.id)).toBe(0);
  });

  it("tracks quantities independently for each finish", () => {
    inventory.setQuantity(card.id, "nonfoil", 2);
    inventory.setQuantity(card.id, "foil", 1);

    expect(inventory.getQuantity(card.id, "nonfoil")).toBe(2);
    expect(inventory.getQuantity(card.id, "foil")).toBe(1);
    expect(inventory.getQuantity(card.id)).toBe(3);
  });

  it("checks ownership for a specific finish", () => {
    inventory.setQuantity(card.id, "nonfoil", 1);

    expect(inventory.isOwned(card.id)).toBe(true);
    expect(inventory.isOwned(card.id, "nonfoil")).toBe(true);
    expect(inventory.isOwned(card.id, "foil")).toBe(false);
  });

  it("counts duplicates for a specific finish", () => {
    inventory.setQuantity(card.id, "nonfoil", 3);

    expect(inventory.getDuplicates(card.id, "nonfoil")).toBe(2);
  });

  it("counts duplicates independently across finishes", () => {
    inventory.setQuantity(card.id, "nonfoil", 3);
    inventory.setQuantity(card.id, "foil", 2);

    expect(inventory.getDuplicates(card.id)).toBe(3);
  });

  it("does not count different finishes as duplicates", () => {
    inventory.setQuantity(card.id, "nonfoil", 1);
    inventory.setQuantity(card.id, "foil", 1);

    expect(inventory.getDuplicates(card.id)).toBe(0);
  });

  it("returns an independent copy of the inventory", () => {
    inventory.setQuantity(card.id, "nonfoil", 1);

    const copy = inventory.getInventory();

    copy[card.id].nonfoil = 99;

    expect(inventory.getQuantity(card.id)).toBe(1);
  });

  it("replaces the entire inventory", () => {
    inventory.setQuantity(card.id, "nonfoil", 1);

    inventory.replaceInventory({
      [card.id]: {
        foil: 4
      }
    });

    expect(inventory.getQuantity(card.id, "nonfoil")).toBe(0);
    expect(inventory.getQuantity(card.id, "foil")).toBe(4);
  });

  it("rejects an invalid inventory replacement", () => {
    inventory.setQuantity(card.id, "nonfoil", 1);

    expect(() => {
      inventory.replaceInventory({
        invalid: {
          nonfoil: 2
        }
      });
    }).toThrow("Invalid card identifier");

    expect(inventory.getQuantity(card.id)).toBe(1);
  });

  it("clears the inventory from memory", () => {
    inventory.setMemoryInventory({
      [card.id]: {
        foil: 5
      }
    });

    inventory.clearMemoryInventory();

    expect(inventory.getInventory()).toEqual({});
  });

  it("rejects quantities exceeding the database limit", () => {
    expect(() => {
      inventory.validateInventory({
        [card.id]: {
          foil: 2147483648
        }
      });
    }).toThrow("Invalid card quantity");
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

describe("setQuantity", () => {
  it("sets a card quantity", () => {
    inventory.setQuantity(card.id, "nonfoil", 3);

    expect(inventory.getQuantity(card.id, "nonfoil")).toBe(3);
  });

  it("replaces an existing quantity", () => {
    inventory.setQuantity(card.id, "nonfoil", 3);
    inventory.setQuantity(card.id, "nonfoil", 5);

    expect(inventory.getQuantity(card.id, "nonfoil")).toBe(5);
  });

  it("removes a finish when its quantity reaches zero", () => {
    inventory.setQuantity(card.id, "nonfoil", 3);
    inventory.setQuantity(card.id, "foil", 2);
    inventory.setQuantity(card.id, "nonfoil", 0);

    expect(inventory.getInventory()).toEqual({
      [card.id]: {
        foil: 2
      }
    });
  });

  it("removes a card when its last finish reaches zero", () => {
    inventory.setQuantity(card.id, "nonfoil", 1);
    inventory.setQuantity(card.id, "nonfoil", 0);

    expect(inventory.getInventory()).toEqual({});
    expect(inventory.isOwned(card.id)).toBe(false);
  });

  it("rejects an invalid card identifier", () => {
    expect(() => {
      inventory.setQuantity("invalid", "nonfoil", 1);
    }).toThrow("Invalid card identifier");
  });

  it("rejects an invalid finish", () => {
    expect(() => {
      inventory.setQuantity(card.id, "invalid", 1);
    }).toThrow("Invalid finish");
  });

  it.each([-1, 1.5, NaN, Infinity, "2", 2147483648])(
    "rejects an invalid quantity: %s",
    quantity => {
      expect(() => {
        inventory.setQuantity(card.id, "nonfoil", quantity);
      }).toThrow("Invalid card quantity");
    }
  );

  it("accepts the maximum PostgreSQL integer quantity", () => {
    inventory.setQuantity(card.id, "nonfoil", 2147483647);

    expect(inventory.getQuantity(card.id, "nonfoil")).toBe(2147483647);
  });
});
