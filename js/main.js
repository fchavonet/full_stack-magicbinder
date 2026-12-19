import { COLLECTIONS } from "./collections.js";
import { fetchCollectionCards } from "./api.js";

async function initialize() {
  try {
    for (const collection of COLLECTIONS) {
      console.log(`Loading ${collection.name}...`);

      const cards = await fetchCollectionCards(collection);

      const statistics = collection.sets.map(set => ({
        set: set,
        cards: cards.filter(card => card.set === set).length
      }));

      console.table(statistics);
      console.log(`Total: ${cards.length} cards.`);
    }
  } catch (error) {
    console.error(error);
  }
}

initialize();