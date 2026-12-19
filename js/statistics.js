import {
  getQuantity,
  getDuplicates,
  isOwned
} from "./inventory.js";

function calculatePercentage(value, total) {
  if (total === 0) {
    return 0;
  }

  return Math.floor((value * 10000) / total) / 100;
}

export function getCollectionStatistics(cards) {
  const statistics = {
    totalCards: cards.length,
    ownedCards: 0,
    missingCards: 0,
    totalCopies: 0,
    duplicates: 0,
    totalVariants: 0,
    ownedVariants: 0,
    missingVariants: 0,
    completion: 0,
    masterCompletion: 0,
    finishes: {}
  };

  for (const card of cards) {
    if (isOwned(card.id)) {
      statistics.ownedCards++;
    }

    statistics.totalCopies += getQuantity(card.id);
    statistics.duplicates += getDuplicates(card.id);

    for (const finish of card.finishes) {
      const quantity = getQuantity(card.id, finish);

      statistics.totalVariants++;

      if (quantity > 0) {
        statistics.ownedVariants++;
      }

      if (!statistics.finishes[finish]) {
        statistics.finishes[finish] = {
          total: 0,
          owned: 0,
          copies: 0
        };
      }

      statistics.finishes[finish].total++;
      statistics.finishes[finish].copies += quantity;

      if (quantity > 0) {
        statistics.finishes[finish].owned++;
      }
    }
  }

  statistics.missingCards =
    statistics.totalCards - statistics.ownedCards;

  statistics.missingVariants =
    statistics.totalVariants - statistics.ownedVariants;

  statistics.completion = calculatePercentage(
    statistics.ownedCards,
    statistics.totalCards
  );

  statistics.masterCompletion = calculatePercentage(
    statistics.ownedVariants,
    statistics.totalVariants
  );

  return statistics;
}
