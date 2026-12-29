const progress = document.querySelector<HTMLElement>("#progress")!;
const article = document.querySelector("article")!;
const tree = document.querySelector<HTMLDetailsElement>(".reading-tree")!;
const wide = matchMedia("(min-width: 1221px)");
function locateCurrent() {
  if (!tree.open) return;
  const panel = tree.querySelector<HTMLElement>(".tree-scroll")!;
  const current = panel.querySelector<HTMLElement>('[aria-current="page"]');
  if (current) {
    const item = current.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    if (item.top < bounds.top || item.bottom > bounds.bottom) {
      panel.scrollTop += item.top - bounds.top - panel.clientHeight / 2;
    }
  }
}
function layoutTree() {
  tree.open = wide.matches;
  requestAnimationFrame(locateCurrent);
}
tree.addEventListener("toggle", locateCurrent);
wide.addEventListener("change", layoutTree);
layoutTree();
const links = [...document.querySelectorAll<HTMLAnchorElement>("aside a")];
const sections = links.map((a) =>
  document.getElementById(decodeURIComponent(a.hash.slice(1))),
);
let active = -1;
function track() {
  progress.style.transform =
    "scaleX(" +
    Math.min(
      1,
      scrollY /
        Math.max(1, article.offsetTop + article.offsetHeight - innerHeight),
    ) +
    ")";
  let n = 0;
  sections.forEach((s, i) => {
    if (s && s.getBoundingClientRect().top < 130) n = i;
  });
  if (n !== active) {
    links[active]?.removeAttribute("aria-current");
    links[n]?.setAttribute("aria-current", "location");
    const side = links[n]?.parentElement;
    if (side) side.scrollTop = links[n].offsetTop - side.clientHeight / 2;
    active = n;
  }
}
window.addEventListener("scroll", track, { passive: true });
track();
const zoom = document.querySelector<HTMLDialogElement>("#zoom")!;
zoom.onclick = () => zoom.close();
document.querySelectorAll<HTMLImageElement>(".prose img").forEach((img) => {
  img.loading = "lazy";
  if (img.closest("a")) return;
  img.tabIndex = 0;
  img.setAttribute("role", "button");
  img.onclick = () => {
    zoom.querySelector("img")!.src = img.src;
    zoom.showModal();
  };
  img.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      img.click();
    }
  };
});
const template = document.querySelector<HTMLTemplateElement>("#copy")!;
document
  .querySelectorAll<HTMLPreElement>(".prose pre:not(.mermaid)")
  .forEach((pre) => {
    const code = pre.querySelector("code")!;
    if (!code) return;
    const text = code.textContent || "";
    if (pre.dataset.language === "mermaid") {
      pre.className = "mermaid";
      pre.textContent = text;
      return;
    }
    const box = document.createElement("div"),
      bar = document.createElement("div"),
      button = document.createElement("button");
    box.className = "codebox";
    bar.className = "codebar";
    bar.setAttribute("data-pagefind-ignore", "");
    bar.textContent = pre.dataset.lang || pre.dataset.language || "text";
    button.append(template.content.cloneNode(true));
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = "已复制";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
        button.textContent = "请手动复制";
      }
      setTimeout(
        () => button.replaceChildren(template.content.cloneNode(true)),
        1700,
      );
    };
    bar.append(button);
    pre.before(box);
    box.append(bar, pre);
  });
function dark() {
  return getComputedStyle(document.documentElement).colorScheme === "dark";
}
const diagrams = [...document.querySelectorAll<HTMLElement>(".mermaid")].map(
  (el) => ({ el, text: el.textContent }),
);
const comments = document.querySelector<HTMLElement>("#comments");
if (comments) {
  const script = document.createElement("script");
  Object.assign(script.dataset, JSON.parse(comments.dataset.options!), {
    mapping: "pathname",
    theme: dark() ? "dark" : "light",
    lang: "zh-CN",
    loading: "lazy",
  });
  script.src = "https://giscus.app/client.js";
  script.crossOrigin = "anonymous";
  script.async = true;
  comments.append(script);
}
async function update() {
  document
    .querySelector<HTMLIFrameElement>(".giscus-frame")
    ?.contentWindow?.postMessage(
      { giscus: { setConfig: { theme: dark() ? "dark" : "light" } } },
      "https://giscus.app",
    );
  if (!diagrams.length) return;
  const mermaid = (window as any).mermaid;
  if (!mermaid) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: dark() ? "dark" : "neutral",
  });
  for (const [i, { el, text }] of diagrams.entries()) {
    try {
      el.innerHTML = (await mermaid.render("graph" + i, text)).svg;
    } catch {
      el.textContent = text;
    }
  }
}
if (diagrams.length) {
  const script = document.createElement("script");
  script.src = document.documentElement.dataset.base + "vendor/mermaid.min.js";
  script.onload = update;
  document.head.append(script);
}
window.addEventListener("retheme", update);
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", update);
export {};
