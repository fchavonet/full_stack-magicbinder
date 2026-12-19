import { describe, it, expect, vi } from "vitest";
import { searchCards, filterCards } from "../js/filters.js";

vi.mock("../js/inventory.js", () => ({
  isOwned: vi.fn(),
  getDuplicates: vi.fn()
}));

const cards = [
  {
    id: "1",
    name: "Lightning Bolt",
    collector_number: "150",
    set: "m10",
    rarity: "common",
    finishes: ["nonfoil", "foil"],
    colors: ["R"]
  },
  {
    id: "2",
    name: "Counterspell",
    collector_number: "50",
    set: "mh2",
    rarity: "uncommon",
    finishes: ["nonfoil"],
    colors: ["U"]
  },
  {
    id: "3",
    name: "Sol Ring",
    collector_number: "150",
    set: "cmm",
    rarity: "uncommon",
    finishes: ["nonfoil", "foil"],
    colors: []
  },
  {
    id: "4",
    name: "Lightning Helix",
    collector_number: "200",
    set: "mkm",
    rarity: "uncommon",
    finishes: ["nonfoil", "foil"],
    colors: ["R", "W"]
  }
];

describe("searchCards", () => {
  it("returns all cards when the search is empty", () => {
    expect(searchCards(cards, "")).toEqual(cards);
  });

  it("ignores surrounding whitespace", () => {
    expect(searchCards(cards, "   ")).toEqual(cards);
  });

  it("searches cards by partial name", () => {
    expect(searchCards(cards, "lightning")).toEqual([
      cards[0],
      cards[3]
    ]);
  });

  it("ignores letter case", () => {
    expect(searchCards(cards, "LIGHTNING BOLT")).toEqual([
      cards[0]
    ]);
  });

  it("searches cards by collector number", () => {
    expect(searchCards(cards, "150")).toEqual([
      cards[0],
      cards[2]
    ]);
  });

  it("supports collector numbers prefixed with #", () => {
    expect(searchCards(cards, "#50")).toEqual([
      cards[1]
    ]);
  });

  it("searches cards by set code", () => {
    expect(searchCards(cards, "m10")).toEqual([
      cards[0]
    ]);
  });

  it("supports multiple search terms", () => {
    expect(searchCards(cards, "lightning m10 #150")).toEqual([
      cards[0]
    ]);
  });

  it("returns no cards when nothing matches", () => {
    expect(searchCards(cards, "unknown")).toEqual([]);
  });
});

describe("filterCards", () => {
  it("returns all cards when no filters are applied", () => {
    expect(filterCards(cards, {})).toEqual(cards);
  });

  it("filters cards by set", () => {
    expect(filterCards(cards, { set: "m10" })).toEqual([
      cards[0]
    ]);
  });

  it("filters cards by rarity", () => {
    expect(filterCards(cards, { rarity: "common" })).toEqual([
      cards[0]
    ]);
  });

  it("filters cards by finish", () => {
    expect(filterCards(cards, { finish: "foil" })).toEqual([
      cards[0],
      cards[2],
      cards[3]
    ]);
  });

  it("filters cards by color", () => {
    expect(filterCards(cards, { color: "R" })).toEqual([
      cards[0],
      cards[3]
    ]);
  });

  it("filters colorless cards", () => {
    expect(filterCards(cards, { color: "colorless" })).toEqual([
      cards[2]
    ]);
  });

  it("filters multicolored cards", () => {
    expect(filterCards(cards, { color: "multicolor" })).toEqual([
      cards[3]
    ]);
  });

  it("supports multiple filters", () => {
    expect(filterCards(cards, {
      rarity: "uncommon",
      finish: "foil",
      color: "R"
    })).toEqual([
      cards[3]
    ]);
  });

  it("returns no cards when no filters match", () => {
    expect(filterCards(cards, {
      set: "m10",
      color: "U"
    })).toEqual([]);
  });
});