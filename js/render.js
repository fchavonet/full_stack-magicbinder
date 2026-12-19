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

function getCardImage(card) {
  if (card.image_uris) {
    return card.image_uris.normal;
  }

  if (card.card_faces && card.card_faces[0]?.image_uris) {
    return card.card_faces[0].image_uris.normal;
  }

  return null;
}

function createCardElement(card) {
  const item = document.createElement("li");
  const article = document.createElement("article");
  const title = document.createElement("h3");
  const image = document.createElement("img");
  const metadata = document.createElement("p");

  article.dataset.cardId = card.id;

  title.textContent = card.name;

  const imageUrl = getCardImage(card);

  if (imageUrl) {
    image.loading = "lazy";
    image.decoding = "async";
    image.width = 244;
    image.height = 340;
    image.alt = card.name;
    image.src = imageUrl;

    article.appendChild(image);
  }

  metadata.textContent = `${card.set.toUpperCase()} · #${card.collector_number} · ${card.rarity}`;

  article.append(title, metadata);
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
