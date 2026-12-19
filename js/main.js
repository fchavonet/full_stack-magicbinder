import { COLLECTIONS } from "./collections.js";
import { fetchCollectionCards } from "./api.js";

async function initialize() {
  try {
    const collection = COLLECTIONS[0];

    console.log(`Loading ${collection.name}...`);

    const cards = await fetchCollectionCards(collection);

    console.log(`${cards.length} cards loaded.`);
    console.log(cards);
  } catch (error) {
    console.error(error);
  }
}

initialize();