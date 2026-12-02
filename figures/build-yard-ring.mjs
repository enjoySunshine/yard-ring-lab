// Builds figures/yard-ring.svg from the same marching-squares geometry the
// library produces, so the two closed lines are the actual level-5 contours
// rather than hand-drawn approximations.
import {writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {contours} from "../src/index.js";
import area from "../src/area.js";

const DX = 7, DY = 7, LEVEL = 5;

function build() {
const values = [];
for (let j = 0; j < DY; ++j) {
  for (let i = 0; i < DX; ++i) {
    const ring = i >= 2 && i <= 4 && j >= 2 && j <= 4;
    values.push(ring ? (i === 3 && j === 3 ? 0 : 9) : 1);
  }
}

const [feature] = contours().size([DX, DY]).thresholds([LEVEL])(values);
const [outer, courtyard] = feature.coordinates[0];

// d3-contour's shoelace sum is twice the signed geometric area.
const geometricArea = ring => Math.abs(area(ring)) / 2;
const outerArea = geometricArea(outer);
const courtyardArea = geometricArea(courtyard);
const walkableArea = outerArea - courtyardArea;

if (Math.abs(outerArea - 8.5) > 1e-9
 || Math.abs(courtyardArea - 0.6172839506172839) > 1e-9
 || Math.abs(walkableArea - 7.882716049382716) > 1e-9) {
  throw new Error(`unexpected areas: ${outerArea}, ${courtyardArea}, ${walkableArea}`);
}
// The outer cut stays on the eight 9s' outer sides; the courtyard never reaches it.
if (!outer.every(([x, y]) => x === 2 || x === 5 || y === 2 || y === 5)) {
  throw new Error("outer ring drifted off the x/y = 2 and 5 sides");
}
if (!courtyard.every(([x, y]) => x > 2.5 && x < 4.5 && y > 2.5 && y < 4.5)) {
  throw new Error("courtyard touches the outer ring");
}

const NUM = walkableArea.toFixed(4); // "7.8827" — drawn on the walkway
const INNER = courtyardArea.toFixed(4); // "0.6173" — drawn beside the hollow square

// ---- layout ---------------------------------------------------------------
const W = 1320, H = 1130;
const S = 132;                 // px per data unit
const LEFT = 92, TOP = 140;    // screen position of data (0, 7)
const X = x => LEFT + x * S;
const Y = y => TOP + (7 - y) * S;

const pt = ([x, y]) => `${X(x).toFixed(4)},${Y(y).toFixed(4)}`;
const ringPath = ring => `M${ring.slice(0, -1).map(pt).join("L")}Z`;

// ---- posts ----------------------------------------------------------------
const posts = [];
for (let j = 0; j < DY; ++j) {
  for (let i = 0; i < DX; ++i) {
    const inRing = i >= 2 && i <= 4 && j >= 2 && j <= 4;
    const center = i === 3 && j === 3;
    const height = inRing ? (center ? 0 : 9) : 1;
    const x = X(i + 0.5).toFixed(4), y = Y(j + 0.5).toFixed(4);
    if (height === 9) {
      // eight solid posts: (2,2)(3,2)(4,2) (2,3)(4,3) (2,4)(3,4)(4,4)
      posts.push(`<circle data-post="${i},${j}" data-h="9" cx="${x}" cy="${y}" r="10" fill="#9a3d1c"/>`);
    } else if (height === 0) {
      posts.push(`<rect data-post="${i},${j}" data-h="0" x="${(X(i + 0.5) - 7).toFixed(4)}" y="${(Y(j + 0.5) - 7).toFixed(4)}" width="14" height="14" fill="none" stroke="#1f2937" stroke-width="2.4"/>`);
    } else {
      posts.push(`<circle data-post="${i},${j}" data-h="1" cx="${x}" cy="${y}" r="2.6" fill="none" stroke="#8b8a82" stroke-width="1.3"/>`);
    }
  }
}

// 7.8827 goes on the walkway between the eight solids, north of the courtyard,
// in the gap between the (3,4) and (4,4) posts.
const walkLabelX = X(4).toFixed(4), walkLabelY = Y(4.28).toFixed(4);
// 0.6173 goes just below the hollow square, inside the four-corner courtyard.
const courtLabelX = X(3.5).toFixed(4), courtLabelY = (Y(3.5) + 30).toFixed(4);

const legendX = 1100, legendY = 150;

const svg = `<?xml version="1.0" encoding="utf-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">
  <title id="title">Yard ring at level 5</title>
  <desc id="desc">Seven by seven posts. Eight solid height-9 posts surround a height-0 post at 3,3. A closed outer line encloses the eight solid posts; a shorter closed line lands on the courtyard's four corners. The walkable area ${NUM} is written on the walkway between the solids; the courtyard area ${INNER} is written beside the hollow square.</desc>
  <rect x="0" y="0" width="${W}" height="${H}" fill="#f7f5ef"/>
  <rect x="${(LEFT - 0.2 * S).toFixed(1)}" y="${(TOP - 0.2 * S).toFixed(1)}" width="${(7.4 * S).toFixed(1)}" height="${(7.4 * S).toFixed(1)}" rx="6" fill="#fcfbf7" stroke="#ddd7c9" stroke-width="1"/>

  <text x="${LEFT}" y="62" font-family="DejaVu Sans" font-size="24" font-weight="600" fill="#171512">Yard ring</text>
  <text x="${LEFT}" y="85" font-family="DejaVu Sans" font-size="13" fill="#5e5a51">7 × 7 posts · level 5 · heights 1 / 9 / 0</text>

  <!-- outer closed line, drawn first so the posts sit inside it -->
  <path d="${ringPath(outer)}" fill="none" stroke="#28251f" stroke-width="2.8" stroke-linejoin="round"/>

  <!-- height-1 posts stay small hollow dots, outside the outer line -->
${posts.filter(p => p.includes('data-h="1"')).map(p => "  " + p).join("\n")}

  <!-- eight solid height-9 posts, inside the outer line -->
${posts.filter(p => p.includes('data-h="9"')).map(p => "  " + p).join("\n")}

  <!-- courtyard: the shorter closed line lands on its four corners -->
  <path d="${ringPath(courtyard)}" fill="#e9edef"/>
  <path d="${ringPath(courtyard)}" fill="none" stroke="#66727b" stroke-width="2.1" stroke-linejoin="round"/>

  <!-- height-0 post stays at 3,3; hollow small square, innermost -->
${posts.filter(p => p.includes('data-h="0"')).map(p => "  " + p).join("\n")}

  <!-- the two areas shown on the figure; the outer-ring area is recorded off-figure -->
  <text x="${walkLabelX}" y="${walkLabelY}" text-anchor="middle" font-family="DejaVu Sans Mono" font-size="17" font-weight="600" fill="#171512">${NUM}</text>
  <text x="${courtLabelX}" y="${courtLabelY}" text-anchor="middle" font-family="DejaVu Sans Mono" font-size="11.5" font-weight="600" fill="#2f3a42">${INNER}</text>

  <!-- key -->
  <g transform="translate(${legendX}, ${legendY})" font-family="DejaVu Sans">
    <text x="0" y="0" font-size="11" fill="#807a6e">POST HEIGHTS</text>
    <circle cx="8" cy="26" r="7" fill="#9a3d1c"/>
    <text x="26" y="31" font-size="12" fill="#5e5a51">9 — solid</text>
    <circle cx="8" cy="52" r="2.6" fill="none" stroke="#8b8a82" stroke-width="1.3"/>
    <text x="26" y="57" font-size="12" fill="#5e5a51">1 — hollow dot</text>
    <rect x="2" y="74" width="12" height="12" fill="none" stroke="#1f2937" stroke-width="2.4"/>
    <text x="26" y="86" font-size="12" fill="#5e5a51">0 — hollow square</text>
    <text x="0" y="128" font-size="11" fill="#807a6e">LINES</text>
    <line x1="0" y1="148" x2="18" y2="148" stroke="#28251f" stroke-width="2.8"/>
    <text x="26" y="153" font-size="12" fill="#5e5a51">outer ring</text>
    <line x1="0" y1="172" x2="18" y2="172" stroke="#66727b" stroke-width="2.1"/>
    <text x="26" y="177" font-size="12" fill="#5e5a51">courtyard corners</text>
  </g>
</svg>
`;

writeFileSync(resolve(process.env.YARD_RING_OUT || "figures/yard-ring.svg"), svg);
console.log(`outer ${outerArea.toFixed(4)} · courtyard ${INNER} · walkable ${NUM}`);
}

build();
