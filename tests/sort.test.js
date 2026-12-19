import { describe, it, expect, vi } from "vitest";
import { sortCards } from "../js/sort.js";
import { getQuantity, getDuplicates } from "../js/inventory.js";

vi.mock("../js/inventory.js", () => ({
  getQuantity: vi.fn(),
  getDuplicates: vi.fn()
}));

const cards = [
  {
    id: "1",
    name: "Lightning Bolt",
    collector_number: "150",
    set_name: "Magic 2010",
    rarity: "common"
  },
  {
    id: "2",
    name: "Counterspell",
    collector_number: "10",
    set_name: "Modern Horizons 2",
    rarity: "uncommon"
  },
  {
    id: "3",
    name: "Sol Ring",
    collector_number: "2",
    set_name: "Commander Masters",
    rarity: "rare"
  },
  {
    id: "4",
    name: "Black Lotus",
    collector_number: "20",
    set_name: "Magic 2010",
    rarity: "mythic"
  }
];

describe("sortCards", () => {
  it("returns cards unchanged when no sorting is selected", () => {
    expect(sortCards(cards, "", "asc")).toEqual(cards);
  });

  it("sorts cards by collector number in ascending order", () => {
    expect(sortCards(cards, "number", "asc")).toEqual([
      cards[2],
      cards[1],
      cards[3],
      cards[0]
    ]);
  });

  it("sorts cards by collector number in descending order", () => {
    expect(sortCards(cards, "number", "desc")).toEqual([
      cards[0],
      cards[3],
      cards[1],
      cards[2]
    ]);
  });

  it("sorts cards by name in ascending order", () => {
    expect(sortCards(cards, "name", "asc")).toEqual([
      cards[3],
      cards[1],
      cards[0],
      cards[2]
    ]);
  });

  it("sorts cards by name in descending order", () => {
    expect(sortCards(cards, "name", "desc")).toEqual([
      cards[2],
      cards[0],
      cards[1],
      cards[3]
    ]);
  });

  it("sorts cards by set and collector number", () => {
    expect(sortCards(cards, "set", "asc")).toEqual([
      cards[2],
      cards[3],
      cards[0],
      cards[1]
    ]);
  });

  it("sorts cards by rarity in ascending order", () => {
    expect(sortCards(cards, "rarity", "asc")).toEqual([
      cards[0],
      cards[1],
      cards[2],
      cards[3]
    ]);
  });

  it("sorts cards by rarity in descending order", () => {
    expect(sortCards(cards, "rarity", "desc")).toEqual([
      cards[3],
      cards[2],
      cards[1],
      cards[0]
    ]);
  });

  it("sorts cards by owned quantity", () => {
    const quantities = {
      "1": 3,
      "2": 1,
      "3": 0,
      "4": 5
    };

    getQuantity.mockImplementation(id => quantities[id]);

    expect(sortCards(cards, "quantity", "asc")).toEqual([
      cards[2],
      cards[1],
      cards[0],
      cards[3]
    ]);
  });

  it("sorts cards by duplicate quantity", () => {
    const duplicates = {
      "1": 2,
      "2": 0,
      "3": 1,
      "4": 4
    };

    getDuplicates.mockImplementation(id => duplicates[id]);

    expect(sortCards(cards, "duplicates", "desc")).toEqual([
      cards[3],
      cards[0],
      cards[2],
      cards[1]
    ]);
  });

  it("passes the selected finish to inventory functions", () => {
    getQuantity.mockReturnValue(0);
    getDuplicates.mockReturnValue(0);

    sortCards(cards, "quantity", "asc", "foil");
    sortCards(cards, "duplicates", "asc", "foil");

    expect(getQuantity).toHaveBeenCalledWith(
      expect.any(String),
      "foil"
    );

    expect(getDuplicates).toHaveBeenCalledWith(
      expect.any(String),
      "foil"
    );
  });

  it("does not mutate the original array", () => {
    const originalCards = [...cards];
    const sortedCards = sortCards(cards, "name", "asc");

    expect(cards).toEqual(originalCards);
    expect(sortedCards).not.toBe(cards);
  });
});