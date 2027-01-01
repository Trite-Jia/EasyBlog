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
function layoutTree(initial = false) {
  tree.open = wide.matches || (initial && tree.hasAttribute("data-arriving"));
  requestAnimationFrame(locateCurrent);
}
tree.addEventListener("toggle", locateCurrent);
wide.addEventListener("change", () => layoutTree());
layoutTree(true);
// Move only the highlight while the original tree still has both rows.
const panel = tree.querySelector<HTMLElement>(".tree-scroll")!;
const marker = document.createElement("div");
marker.className = "selection-slide";
panel.append(marker);
let slide: Animation | undefined;
function clearSlide() {
  slide?.cancel();
  slide = undefined;
  panel.removeAttribute("data-sliding");
}
window.addEventListener("pageshow", clearSlide);
panel.addEventListener("click", (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
  if (
    !link ||
    event.defaultPrevented ||
    event.button ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    link.target ||
    link.hasAttribute("download") ||
    link.origin !== location.origin
  )
    return;
  const current = panel.querySelector<HTMLElement>('[aria-current="page"]');
  if (!current || link === current || reduced.matches || !marker.animate) {
    clearSlide();
    return;
  }
  const start = (slide ? marker : current).getBoundingClientRect();
  const end = link.getBoundingClientRect();
  const bounds = panel.getBoundingClientRect();
  if (!start.height || !end.height) return;
  event.preventDefault();
  slide?.cancel();
  panel.dataset.sliding = "";
  function frame(rect: DOMRect) {
    const x = rect.left - bounds.left + panel.scrollLeft;
    const y = rect.top - bounds.top + panel.scrollTop;
    return {
      transform: `translate(${x}px,${y}px)`,
      width: rect.width + "px",
      height: rect.height + "px",
    };
  }
  slide = marker.animate([frame(start), frame(end)], {
    duration: 150,
    easing: "cubic-bezier(.22,.72,.25,1)",
    fill: "forwards",
  });
  slide.onfinish = (e) => {
    if (e.target === slide) location.assign(link.href);
  };
});
function track() {
  progress.style.transform =
    "scaleX(" +
    Math.min(
      1,
      scrollY /
        Math.max(1, article.offsetTop + article.offsetHeight - innerHeight),
    ) +
    ")";
}
window.addEventListener("scroll", track, { passive: true });
track();
const linkIcon = document.querySelector<HTMLTemplateElement>("#heading-icon")!;
const feedback = document.querySelector<HTMLElement>("#heading-status")!;
let feedbackTimer: number, copiedHeading: HTMLButtonElement | undefined;
function resetHeading() {
  if (copiedHeading)
    copiedHeading.replaceChildren(linkIcon.content.cloneNode(true));
  copiedHeading = undefined;
  feedback.textContent = "";
}
article
  .querySelectorAll<HTMLElement>(".prose :is(h1,h2,h3,h4,h5,h6)[id]")
  .forEach((heading) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "heading-copy";
    button.title = "复制章节链接";
    button.setAttribute(
      "aria-label",
      "复制章节链接 " + heading.textContent?.trim(),
    );
    button.append(linkIcon.content.cloneNode(true));
    button.onclick = async () => {
      const url = new URL(location.href);
      url.hash = encodeURIComponent(heading.id);
      try {
        await navigator.clipboard.writeText(url.href);
        clearTimeout(feedbackTimer);
        resetHeading();
        copiedHeading = button;
        button.replaceChildren(
          document
            .querySelector<HTMLTemplateElement>("#copied")!
            .content.querySelector("svg")!
            .cloneNode(true),
        );
        feedback.textContent = "章节链接已复制";
        feedbackTimer = window.setTimeout(resetHeading, 1800);
      } catch {
        window.prompt("请手动复制章节链接", url.href);
      }
    };
    heading.append(button);
  });
const zoom = document.querySelector<HTMLDialogElement>("#zoom")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const enlarged = zoom.querySelector("img")!;
let source: HTMLImageElement | undefined;
let zoomAnimation: Animation | undefined;
function zoomFrame(img: HTMLImageElement) {
  const from = img.getBoundingClientRect(),
    to = enlarged.getBoundingClientRect();
  return {
    transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`,
  };
}
async function dismiss() {
  if (source && !reduced.matches && enlarged.offsetWidth) {
    const start = getComputedStyle(enlarged).transform;
    zoomAnimation?.cancel();
    zoomAnimation = enlarged.animate(
      [{ transform: start }, zoomFrame(source)],
      { duration: 190, easing: "ease-in", fill: "forwards" },
    );
    await zoomAnimation.finished.catch(() => {});
  }
  zoom.close();
  zoomAnimation?.cancel();
  source = undefined;
}
zoom.onclick = dismiss;
zoom.oncancel = (e) => {
  e.preventDefault();
  dismiss();
};
document.querySelectorAll<HTMLImageElement>(".prose img").forEach((img) => {
  img.loading = "lazy";
  if (img.closest("a")) return;
  img.tabIndex = 0;
  img.setAttribute("role", "button");
  img.onclick = () => {
    source = img;
    enlarged.src = img.currentSrc || img.src;
    enlarged.alt = img.alt;
    zoom.showModal();
    if (!reduced.matches && enlarged.offsetWidth)
      zoomAnimation = enlarged.animate(
        [zoomFrame(img), { transform: "none" }],
        { duration: 260, easing: "cubic-bezier(.2,.7,.25,1)" },
      );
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
    let resetTimer: number;
    button.onclick = async () => {
      clearTimeout(resetTimer);
      try {
        await navigator.clipboard.writeText(text);
        button.replaceChildren(
          document
            .querySelector<HTMLTemplateElement>("#copied")!
            .content.cloneNode(true),
        );
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
        button.textContent = "请手动复制";
      }
      resetTimer = window.setTimeout(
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
