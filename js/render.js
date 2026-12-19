import { isOwned, toggleOwnership } from "./inventory.js";

export function renderCollections(collections, onSelect) {
  const container = document.getElementById("collections");

  container.replaceChildren();

  for (const collection of collections) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = collection.name;
    button.dataset.collectionId = collection.id;
    button.setAttribute("aria-pressed", "false");

    button.addEventListener("click", () => {
      onSelect(collection);
    });

    container.appendChild(button);
  }
}

export function renderActiveCollection(collection) {
  const buttons = document.querySelectorAll(
    "#collections button"
  );

  for (const button of buttons) {
    const isActive = button.dataset.collectionId === collection.id;

    button.setAttribute("aria-pressed", String(isActive));
  }

  document.getElementById("collection-name").textContent =
    collection.name;
}

export function renderCollectionStatus(message) {
  document.getElementById("collection-status").textContent = message;
}

function getCardImages(card) {
  const images = [];

  if (card.image_uris?.normal) {
    images.push({
      name: card.name,
      url: card.image_uris.normal
    });
  } else if (card.card_faces) {
    for (const face of card.card_faces) {
      if (face.image_uris?.normal) {
        images.push({
          name: face.name,
          url: face.image_uris.normal
        });
      }
    }
  }

  return images;
}

function createOwnershipButton(card) {
  const button = document.createElement("button");

  button.type = "button";

  function updateButton() {
    const owned = isOwned(card.id);

    button.setAttribute("aria-pressed", String(owned));

    if (owned) {
      button.textContent = "Owned";
    } else {
      button.textContent = "Not owned";
    }
  }

  button.addEventListener("click", () => {
    try {
      toggleOwnership(card);
      updateButton();
    } catch (error) {
      console.error("Unable to save inventory.", error);

      alert("Unable to save your inventory.");
    }
  });

  updateButton();

  return button;
}

function createCardElement(card) {
  const item = document.createElement("li");
  const article = document.createElement("article");
  const title = document.createElement("h3");
  const metadata = document.createElement("p");

  article.dataset.cardId = card.id;

  if (card.layout === "art_series") {
    title.textContent = card.card_faces?.[0]?.name || card.name;
  } else {
    title.textContent = card.name;
  }

  const images = getCardImages(card);

  if (images.length > 0) {
    const image = document.createElement("img");

    let currentFace = 0;

    image.loading = "lazy";
    image.decoding = "async";
    image.width = 244;
    image.height = 340;
    image.alt = images[currentFace].name;
    image.src = images[currentFace].url;

    article.appendChild(image);

    if (images.length > 1 && card.layout !== "art_series") {
      const flipButton = document.createElement("button");

      flipButton.type = "button";
      flipButton.textContent = "Flip card";
      flipButton.setAttribute("aria-label", `Flip ${card.name}`);

      flipButton.addEventListener("click", () => {
        currentFace = (currentFace + 1) % images.length;

        image.alt = images[currentFace].name;
        image.src = images[currentFace].url;
      });

      article.appendChild(flipButton);
    }
  }

  metadata.textContent = `${card.set.toUpperCase()} · #${card.collector_number} · ${card.rarity}`;

  const ownershipButton = createOwnershipButton(card);

  article.append(title, metadata, ownershipButton);
  item.appendChild(article);

  return item;
}

export function renderCards(cards) {
  const container = document.getElementById("cards");
  const fragment = document.createDocumentFragment();

  for (const card of cards) {
    fragment.appendChild(createCardElement(card));
  }

  container.replaceChildren(fragment);
}
