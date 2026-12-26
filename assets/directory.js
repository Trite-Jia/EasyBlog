const directory = document.querySelector("aside details");
const wideScreen = matchMedia("(min-width: 1280px)");
directory.open = wideScreen.matches;
wideScreen.addEventListener("change", event => directory.open = event.matches);

const storageKey = new URL(".", document.currentScript.src).pathname + "openBranches";
let expanded = new Set();
try {
  expanded = new Set(JSON.parse(localStorage.getItem(storageKey)));
} catch {
  // Browsing without storage still supports toggling the tree.
}

function setBranch(button, open, remember = false) {
  const list = document.getElementById(button.getAttribute("aria-controls"));
  button.setAttribute("aria-expanded", String(open));
  list.hidden = !open;
  if (!remember) return;
  if (open) expanded.add(button.dataset.key);
  else expanded.delete(button.dataset.key);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...expanded]));
  } catch {
    // Storage may be disabled or full.
  }
}

const current = directory.querySelector('[aria-current="page"]');
for (const button of directory.querySelectorAll(".branch")) {
  const list = document.getElementById(button.getAttribute("aria-controls"));
  setBranch(button, expanded.has(button.dataset.key) || list.contains(current));
  button.addEventListener("click", () => setBranch(button, list.hidden, true));
}

for (const link of document.querySelectorAll('.posts a[href^="#branch-"]')) {
  link.addEventListener("click", event => {
    const button = directory.querySelector(`[aria-controls="${link.hash.slice(1)}"]`);
    if (!button) return;
    event.preventDefault();
    directory.open = true;
    setBranch(button, true, true);
    button.focus({preventScroll: true});
    button.scrollIntoView({block: "nearest"});
  });
}
