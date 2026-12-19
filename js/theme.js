const THEME_STORAGE_KEY = "theme";

const root = document.documentElement;
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

function getTheme() {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);

  if (savedTheme === "light" || savedTheme === "dark") {
    return savedTheme;
  }

  if (systemTheme.matches) {
    return "dark";
  }

  return "light";
}

function applyTheme(theme) {
  root.classList.toggle("dark", theme === "dark");

  root.style.colorScheme = theme;
}

function updateThemeButton() {
  const button = document.getElementById("theme-toggle");
  const icon = document.getElementById("theme-icon");

  if (root.classList.contains("dark")) {
    icon.className = "bi bi-sun-fill";

    button.setAttribute("aria-label", "Switch to light mode");
    button.title = "Switch to light mode";
  } else {
    icon.className = "bi bi-moon-fill";

    button.setAttribute("aria-label", "Switch to dark mode");
    button.title = "Switch to dark mode";
  }
}

function toggleTheme() {
  let theme = "dark";

  if (root.classList.contains("dark")) {
    theme = "light";
  }

  localStorage.setItem(THEME_STORAGE_KEY, theme);

  applyTheme(theme);
  updateThemeButton();
}

// Apply the theme before the page is rendered.
applyTheme(getTheme());

document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("theme-toggle");

  updateThemeButton();

  button.addEventListener("click", toggleTheme);

  systemTheme.addEventListener("change", () => {
    applyTheme(getTheme());
    updateThemeButton();
  });
});