// Apply the saved theme before the first paint, including on deep article URLs.
(() => {
  const root = document.documentElement;
  const key = new URL(".", document.currentScript.src).pathname + "theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  let button;
  let preference;

  function apply() {
    const dark = preference ? preference === "dark" : system.matches;
    root.dataset.theme = dark ? "dark" : "light";
    if (button) {
      button.title = dark ? "切换到浅色模式" : "切换到深色模式";
      button.setAttribute("aria-label", button.title);
    }
  }

  function restore() {
    try {
      preference = localStorage.getItem(key);
    } catch {
      // Keep the current page usable when browser storage is disabled.
    }
    apply();
  }

  restore();
  system.addEventListener("change", apply);
  window.addEventListener("pageshow", restore);
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) restore();
  });
  document.addEventListener("DOMContentLoaded", () => {
    button = document.getElementById("theme");
    apply();
    button.hidden = false;
    button.addEventListener("click", () => {
      preference = root.dataset.theme === "dark" ? "light" : "dark";
      apply();
      try {
        localStorage.setItem(key, preference);
      } catch {
        // The preference will only last for this page.
      }
    });
  });
})();
