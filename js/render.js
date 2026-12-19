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