// Seeded SVG landscape, rendered once for both themes.
import { writeFileSync } from "node:fs";
let seed = 1923;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 300"><defs>
<linearGradient id="fade" x2="1" y2="0"><stop stop-color="white" stop-opacity="0"/><stop offset=".36" stop-color="white"/><stop offset=".9" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
<mask id="m"><path fill="url(#fade)" d="M0 0H800V300H0Z"/></mask>
<linearGradient id="mist" x2="0" y2="1"><stop stop-color="#637caf"/><stop offset="1" stop-color="#f4f5fb" stop-opacity=".1"/></linearGradient>
<filter id="noise"><feTurbulence baseFrequency=".55" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
<path id="pine" d="M0 0l-2 7 1-1-3 6 2-1-3 5 2-1-3 6 5-1v3h2v-3l5 1-3-6 2 2-3-6 2 1-3-6 1 1Z"/>
</defs><g mask="url(#m)"><circle cx="525" cy="106" r="61" fill="#ffad4d"/>`;
const n = Math.round;
function ridge(points, color, opacity, trees = 0) {
  let d = "",
    pines = "";
  function seg(x, y, u, v) {
    if (u - x > 2) {
      const mid = n((u + x) / 2),
        h = (v + y) / 2 + (rnd() - 0.5) * (u - x) ** 0.76;
      seg(x, y, mid, h);
      seg(mid, h, u, v);
    } else {
      d += `L${u} ${n(v)}`;
      if (trees && v < points.at(-1)[1] - 5 && rnd() > 0.32)
        pines += `<use href="#pine" transform="translate(${u} ${n(v + 3)}) scale(${(trees * (0.14 + rnd() ** 3)).toFixed(2)}) translate(0 -22)"/>`;
    }
  }
  for (let i = 1; i < points.length; i++) seg(...points[i - 1], ...points[i]);
  art += `<g fill="${color}" opacity="${opacity}"><path d="M${points[0].join(" ")}${d}Z"/>${pines}</g>`;
}
ridge(
  [
    [0, 206],
    [0, 161],
    [127, 124],
    [165, 135],
    [280, 87],
    [318, 104],
    [353, 89],
    [450, 136],
    [490, 119],
    [539, 151],
    [651, 77],
    [766, 146],
    [800, 126],
    [800, 206],
  ],
  "url(#mist)",
  0.33,
);
ridge(
  [
    [0, 208],
    [0, 160],
    [207, 119],
    [262, 140],
    [355, 112],
    [484, 172],
    [540, 150],
    [622, 110],
    [645, 119],
    [706, 84],
    [800, 126],
    [800, 208],
  ],
  "url(#mist)",
  0.55,
);
ridge(
  [
    [0, 212],
    [0, 159],
    [126, 138],
    [194, 167],
    [280, 140],
    [330, 159],
    [366, 155],
    [510, 212],
  ],
  "url(#mist)",
  0.73,
  0.22,
);
ridge(
  [
    [337, 213],
    [481, 181],
    [528, 176],
    [596, 146],
    [635, 154],
    [733, 98],
    [800, 131],
    [800, 213],
  ],
  "url(#mist)",
  0.96,
  0.34,
);
ridge(
  [
    [0, 227],
    [0, 151],
    [132, 175],
    [181, 162],
    [307, 192],
    [395, 226],
  ],
  "#426ab3",
  0.75,
  0.54,
);
ridge(
  [
    [474, 224],
    [576, 195],
    [634, 189],
    [722, 147],
    [800, 139],
    [800, 225],
  ],
  "#274985",
  0.87,
  0.8,
);
for (let i = 0; i < 280; i++) {
  const x = n(rnd() * 800),
    y = n(213 + rnd() ** 1.55 * 77);
  art += `<path stroke="#567aba" opacity=".32" stroke-width=".7" d="M${x} ${y}h${n(3 + rnd() * 50)}"/>`;
}
ridge(
  [
    [540, 269],
    [650, 217],
    [690, 210],
    [800, 172],
    [800, 269],
  ],
  "#142348",
  1,
  1.7,
);
ridge(
  [
    [0, 262],
    [0, 174],
    [130, 206],
    [190, 223],
    [247, 233],
    [306, 262],
  ],
  "#1e3361",
  0.94,
  1,
);
art += `<path fill="#162641" d="M411 241q24 3 45-1l-7 5h-32zm22 0 4-10 3 1 2 10z"/><circle cx="438" cy="229" r="2" fill="#162641"/><path stroke="#162641" d="M426 248l18-15"/>
<g fill="#1a2845">`;
for (const [x, y, s] of [
  [370, 54, 1],
  [402, 71, 0.77],
  [418, 45, 0.64],
  [445, 56, 0.42],
  [355, 76, 0.5],
  [462, 37, 0.35],
])
  art += `<path transform="translate(${x} ${y}) scale(${s})" d="M-10-4Q-3-4 0 0Q5-6 12-5Q5-4 0 3Z"/>`;
art += "</g></g></svg>";
writeFileSync("public/range.svg", art);
writeFileSync(
  "public/night.svg",
  art
    .replaceAll("#1a2845", "#e1eaff")
    .replaceAll("#162641", "#ffc26a")
    .replaceAll("#f4f5fb", "#94baff")
    .replaceAll("#567aba", "#8cbbff"),
);
