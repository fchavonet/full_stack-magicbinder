import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let getCollectionStatistics;
let updateQuantity;

beforeEach(async () => {
  vi.resetModules();

  const storage = new Map();

  vi.stubGlobal("localStorage", {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value)
  });

  const inventory = await import("../js/inventory.js");
  const statistics = await import("../js/statistics.js");

  updateQuantity = inventory.updateQuantity;
  getCollectionStatistics = statistics.getCollectionStatistics;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const cards = Array.from({ length: 100 }, (_, index) => ({
  id: String(index).padStart(8, "0") + "-1111-4111-8111-111111111111",
  finishes: ["nonfoil"]
}));

describe("Collection statistics", () => {
  it("returns zero completion for an empty collection", () => {
    const stats = getCollectionStatistics([]);

    expect(stats.completion).toBe(0);
    expect(stats.masterCompletion).toBe(0);
  });

  it("returns exactly 57 percent for 57 of 100 cards", () => {
    for (const card of cards.slice(0, 57)) {
      updateQuantity(card, "nonfoil", 1);
    }

    const stats = getCollectionStatistics(cards);

    expect(stats.completion).toBe(57);
    expect(stats.masterCompletion).toBe(57);
  });

  it("counts duplicates separately for each finish", () => {
    const card = {
      ...cards[0],
      finishes: ["nonfoil", "foil"]
    };

    updateQuantity(card, "nonfoil", 2);

    const stats = getCollectionStatistics([card]);

    expect(stats.totalCopies).toBe(2);
    expect(stats.duplicates).toBe(1);
    expect(stats.completion).toBe(100);
    expect(stats.masterCompletion).toBe(50);

    updateQuantity(card, "foil", 1);

    const updated = getCollectionStatistics([card]);

    expect(updated.totalCopies).toBe(3);
    expect(updated.duplicates).toBe(1);
    expect(updated.masterCompletion).toBe(100);
  });
});
