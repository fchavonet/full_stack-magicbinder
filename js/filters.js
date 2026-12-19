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