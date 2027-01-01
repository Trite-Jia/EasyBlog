const root = document.documentElement;
const base = root.dataset.base!;
const theme = document.querySelector<HTMLButtonElement>("#theme")!;
const modes = ["system", "light", "dark"];
function switchMode(change = false) {
  const i =
    (Math.max(0, modes.indexOf(root.dataset.theme!)) + Number(change)) % 3;
  root.dataset.theme = modes[i];
  theme.ariaLabel = theme.title =
    "当前主题：" + ["跟随系统", "浅色", "深色"][i] + "，点击切换";
  if (change) {
    try {
      localStorage.setItem("journal-theme", modes[i]);
    } catch {}
    window.dispatchEvent(new Event("retheme"));
  }
}
switchMode();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let wiping = false;
theme.onclick = async () => {
  if (wiping) return;
  if (reduced.matches || !document.startViewTransition) return switchMode(true);
  const rect = theme.getBoundingClientRect();
  const x = rect.left + rect.width / 2,
    y = rect.top + rect.height / 2;
  const radius = Math.hypot(
    Math.max(innerWidth - x, x),
    Math.max(innerHeight - y, y),
  );
  wiping = true;
  root.dataset.wipe = "";
  root.style.setProperty("--origin", x + "px " + y + "px");
  root.style.setProperty("--radius", radius + "px");
  try {
    await document.startViewTransition(() => switchMode(true)).finished;
  } finally {
    delete root.dataset.wipe;
    wiping = false;
  }
};
const categories = document.querySelector<HTMLDetailsElement>("#categories")!;
const nav = document.querySelector<HTMLElement>("#nav")!;
const active = nav.querySelector<HTMLElement>(":scope > a[aria-current]");
if (active) {
  const indicator = document.createElement("span");
  indicator.className = "nav-line";
  nav.append(indicator);
  function pointTo(item: HTMLElement) {
    indicator.style.transform = `translateX(${item.offsetLeft}px)`;
    indicator.style.width = item.offsetWidth + "px";
  }
  const reset = () => pointTo(categories.open ? categories : active);
  nav
    .querySelectorAll<HTMLElement>(":scope > a, #categories")
    .forEach((item) => {
      item.onpointerenter = () => pointTo(item);
      item.addEventListener("focusin", () => pointTo(item));
    });
  nav.onpointerleave = reset;
  nav.addEventListener("focusout", reset);
  categories.addEventListener("toggle", reset);
  new ResizeObserver(reset).observe(nav);
  reset();
}
document.addEventListener("click", (e) => {
  if (!categories.contains(e.target as Node)) categories.open = false;
});
categories.addEventListener("focusout", (e) => {
  if (e.relatedTarget && !categories.contains(e.relatedTarget as Node))
    categories.open = false;
});
const menu = document.querySelector<HTMLButtonElement>("#menu")!;
menu.onclick = () => {
  categories.open = false;
  menu.ariaExpanded = String(nav.classList.toggle("open"));
};
const bar = document.querySelector("#bar")!,
  topBtn = document.querySelector<HTMLButtonElement>("#topBtn")!;
function scroll() {
  bar.classList.toggle("raised", scrollY > 8);
  topBtn.hidden = scrollY < 500;
}
scroll();
window.addEventListener("scroll", scroll, { passive: true });
topBtn.onclick = () => window.scrollTo({ top: 0 });
const dialog = document.querySelector<HTMLDialogElement>("#palette")!;
const input = dialog.querySelector("input")!;
const results = document.querySelector("#results")!;
let seq = 0,
  engine: any,
  docs: any[];
async function search() {
  const q = input.value.trim(),
    id = ++seq;
  if (!q) {
    results.textContent = "搜索文章标题、正文和代码";
    return;
  }
  results.textContent = "正在查找…";
  try {
    let hits: {
      url: string;
      meta: { title: string; trail: string };
      excerpt: string;
    }[];
    if (import.meta.env.DEV) {
      docs ??= await fetch(base + "search.json").then((r) => r.json());
      hits = docs
        .filter((p) =>
          (p.trail + p.title + p.body).toLowerCase().includes(q.toLowerCase()),
        )
        .map((p) => ({ url: p.href, meta: p, excerpt: p.summary }));
    } else {
      const src = base + "pagefind/pagefind.js";
      engine ??= await import(/* @vite-ignore */ src);
      const response = await engine.search(q);
      hits = await Promise.all(
        response.results
          .slice(0, 40)
          .map((r: { data: () => Promise<any> }) => r.data()),
      );
    }
    if (id !== seq) return;
    results.textContent = hits.length ? "" : "没有匹配的文章";
    results.scrollTop = 0;
    for (const [index, h] of hits.entries()) {
      const a = document.createElement("a"),
        b = document.createElement("b"),
        s = document.createElement("small");
      a.href = h.url;
      if (index < 6) a.style.setProperty("--delay", index * 22 + "ms");
      b.textContent = h.meta.title;
      s.textContent = h.excerpt.replace(/<\/?mark>/g, "");
      const trail = document.createElement("small");
      trail.className = "trail";
      trail.textContent = h.meta.trail;
      a.append(b, trail, s);
      results.append(a);
    }
  } catch {
    if (id === seq) results.textContent = "索引加载失败，请刷新重试";
  }
}
function openSearch() {
  dialog.showModal();
  input.select();
  search();
}
document
  .querySelectorAll<HTMLElement>("[data-search]")
  .forEach((b) => (b.onclick = openSearch));
let timer: number;
input.oninput = () => {
  clearTimeout(timer);
  timer = window.setTimeout(search, 140);
};
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openSearch();
  }
  if (e.key === "Escape" && dialog.open) {
    e.preventDefault();
    dialog.close();
    return;
  }
  if (e.key === "Escape") {
    if (categories.open) {
      categories.open = false;
      categories.querySelector("summary")!.focus();
    } else if (menu.ariaExpanded === "true") menu.click();
  }
  if (!dialog.open) return;
  const links = [...results.querySelectorAll("a")];
  if (e.key === "Enter" && document.activeElement === input) {
    e.preventDefault();
    links[0]?.click();
  }
  if (["ArrowDown", "ArrowUp"].includes(e.key)) {
    e.preventDefault();
    const i = links.indexOf(document.activeElement as HTMLAnchorElement);
    (links[i + (e.key === "ArrowDown" ? 1 : -1)] || input).focus();
  }
});
export {};
