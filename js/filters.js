import { isOwned, getDuplicates } from "./inventory.js";

export function searchCards(cards, query) {
  const search = query.trim().toLowerCase();

  if (!search) {
    return cards;
  }

  const terms = search.split(/\s+/);
  const sets = new Set(cards.map(card => card.set));

  return cards.filter(card => {
    const name = card.name.toLowerCase();
    const number = card.collector_number.toLowerCase();
    const set = card.set.toLowerCase();

    return terms.every(term => {
      if (sets.has(term)) {
        return set === term;
      }

      if (term.startsWith("#")) {
        return number === term.slice(1);
      }

      if (/^\d+$/.test(term)) {
        return number === term;
      }

      return name.includes(term);
    });
  });
}

function getCardColors(card) {
  if (Array.isArray(card.colors)) {
    return card.colors;
  }

  if (card.card_faces) {
    const colors = new Set();

    for (const face of card.card_faces) {
      if (face.colors) {
        for (const color of face.colors) {
          colors.add(color);
        }
      }
    }

    return [...colors];
  }

  return [];
}

export function filterCards(cards, filters) {
  return cards.filter(card => {
    const finish = filters.finish || null;

    if (filters.set && card.set !== filters.set) {
      return false;
    }

    if (filters.rarity && card.rarity !== filters.rarity) {
      return false;
    }

    if (finish && !card.finishes.includes(finish)) {
      return false;
    }

    if (filters.ownership === "owned" && !isOwned(card.id, finish)) {
      return false;
    }

    if (filters.ownership === "missing" && isOwned(card.id, finish)) {
      return false;
    }

    if (
      filters.ownership === "duplicates" &&
      getDuplicates(card.id, finish) === 0
    ) {
      return false;
    }

    if (filters.color) {
      const colors = getCardColors(card);

      if (filters.color === "colorless") {
        return colors.length === 0;
      }

      if (filters.color === "multicolor") {
        return colors.length > 1;
      }

      return colors.includes(filters.color);
    }

    return true;
  });
}
