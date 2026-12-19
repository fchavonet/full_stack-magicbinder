import { COLLECTIONS } from "./collections.js";
import { getCollectionCards } from "./api.js";

async function initialize() {
  try {
    for (const collection of COLLECTIONS) {
      const cards = await getCollectionCards(collection);

      console.log(`${cards.length} cards loaded.`);
    }
  } catch (error) {
    console.error(error);
  }
}

initialize();
