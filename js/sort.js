import { getQuantity, getDuplicates } from "./inventory.js";

const RARITY_ORDER = {
  common: 1,
  uncommon: 2,
  rare: 3,
  mythic: 4,
  special: 5,
  bonus: 6
};

const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base"
});

export function sortCards(cards, sortBy, direction, finish = null) {
  if (!sortBy) {
    return cards;
  }

  const sortedCards = [...cards];

  sortedCards.sort((a, b) => {
    let comparison = 0;

    switch (sortBy) {
      case "number":
        comparison = collator.compare(
          a.collector_number,
          b.collector_number
        );
        break;

      case "name":
        comparison = collator.compare(a.name, b.name);
        break;

      case "set":
        comparison = collator.compare(a.set_name, b.set_name);

        if (comparison === 0) {
          comparison = collator.compare(
            a.collector_number,
            b.collector_number
          );
        }
        break;

      case "rarity":
        comparison =
          (RARITY_ORDER[a.rarity] ?? 99) -
          (RARITY_ORDER[b.rarity] ?? 99);
        break;

      case "quantity":
        comparison =
          getQuantity(a.id, finish) -
          getQuantity(b.id, finish);
        break;

      case "duplicates":
        comparison =
          getDuplicates(a.id, finish) -
          getDuplicates(b.id, finish);
        break;
    }

    if (direction === "desc") {
      return -comparison;
    }

    return comparison;
  });

  return sortedCards;
}