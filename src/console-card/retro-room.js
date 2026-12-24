// ── Retro corner ─────────────────────────────────────────────────────────────
// The banner's room for a retro console, 200 × 80 like the living room's (ccRoom), with a poster at the left of it on a
// wide card: a striped wall, a tube TV and the console on a low cabinet, a shelf of cartridges above. While it
// plays, the TV shows the game's cover, else a made-up platform level, its light breathes on the wall and a gleam
// crosses its screen; on, a menu; off, a dark screen. By night, darker. Every colour is flat: no real artwork, no logo.
import { CC_ACCENTS, CC_ACTIVE, CC_LOOP } from "./core.js";

const ccR = (x, y, w, h, fill, rx = 0, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${rx ? ` rx="${rx}"` : ""}${extra}/>`;
const ccC = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const ccE = (cx, cy, rx, ry, fill) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const ccLed = (x, y, on, r = 1.3) => ccC(x, y, r, on ? "#ff5a4d" : "#5c616c");
const ccFeet = (fill) => ccR(6, -2, 12, 2, fill) + ccR(82, -2, 12, 2, fill);
const ccCart = (label, x = 36, y = -38, w = 28) => ccR(x, y, w, 20, "#8d8f9c", 2) + ccR(x + 4, y + 3, w - 8, 11, label, 1);
const ccLid = (cy, outer, inner, rx = 28) => ccE(50, cy, rx, 4.8, outer) + ccE(50, cy - 0.8, rx - 4, 3.5, inner);
const ccPorts = (xs, y, w, h, fill) => xs.map((x) => ccR(x, y, w, h, fill, 1)).join("");
const ccCross = (x, y, fill, s = 11) => ccR(x, y + s / 2 - 1.8, s, 3.6, fill) + ccR(x + s / 2 - 1.8, y, 3.6, s, fill);

// A made-up platform level on a grid of 24 × 16.
const ccLevel = (x, y, w, h) => {
  const p = (cx, cy, cw, ch, fill) => ccR(+(x + (cx * w) / 24).toFixed(2), +(y + (cy * h) / 16).toFixed(2), +((cw * w) / 24).toFixed(2), +((ch * h) / 16).toFixed(2), fill);
  return (
    p(0, 0, 24, 16, "#5b8cf0") + p(18, 1, 3, 3, "#ffd84a") + p(3, 2, 5, 1, "#fff") + p(4, 1, 3, 1, "#fff") + p(0, 8, 6, 5, "#3f7d5a") + p(1, 7, 4, 1, "#3f7d5a") + p(14, 7, 8, 6, "#3f7d5a") +
    p(16, 6, 4, 1, "#3f7d5a") + p(0, 12, 24, 4, "#8a4f2c") + p(0, 12, 24, 1, "#63c65c") + p(9, 8, 4, 1, "#e0a43a") + p(10, 5, 1, 2, "#ffd84a") + p(12, 5, 1, 2, "#ffd84a") +
    p(4, 9, 2, 1, "#d8433a") + p(4, 10, 2, 1, "#f2c79a") + p(4, 11, 2, 1, "#2a4fd0") + p(19, 10, 2, 2, "#7c3fb0")
  );
};
const ccLcd = (x, y, w, h, on) => (on ? ccLevel(x, y, w, h) : ccR(x, y, w, h, "#12151d"));

// The consoles by kind, drawn from their bottom left corner (0, 0) upwards: [scale, x on the cabinet, drawing(on)]. The
// ones under the TV are 100 wide. A handheld stands beside its cartridges.
const CC_HOME = 0.66;
export const CC_RETRO = {
  nes: [CC_HOME, 114, (on) => ccR(0, -32, 100, 30, "#d5d3ca", 1.5) + ccR(0, -16, 100, 14, "#a5a39b", 1) + ccR(8, -29, 52, 12, "#3b3a40", 1) + ccR(11, -27, 46, 2, "#5a5963") + ccR(66, -28, 28, 10, "#c4c2b8", 1) + ccPorts([8, 24], -12, 12, 6, "#3b3a40") + ccPorts([58, 77], -12, 14, 7, "#3b3a40") + ccLed(48, -9, on) + ccFeet("#6d6b66")],
  snes: [CC_HOME, 114, (on) => ccCart("#e9b44c", 34, -41, 32) + `<path d="M4 -26q0-4 4-4h84q4 0 4 4v8H4z" fill="#d6d7df"/>` + ccR(26, -29, 48, 4, "#a9abb8", 1) + ccR(0, -19, 100, 17, "#c3c5cf", 3) + ccR(0, -6, 100, 4, "#9b9dab", 2) + ccPorts([12, 78], -28, 10, 5, "#6b4fa1") + ccPorts([14, 60], -15, 26, 8, "#4b4d59") + ccLed(50, -11, on) + ccFeet("#6e707c")],
  n64: [CC_HOME, 114, (on) => ccCart("#4f9fd8", 36, -42) + `<path d="M6 -8Q8 -27 26 -28h48Q92 -27 94 -8z" fill="#40434d"/><path d="M26 -28h48l-4 6H30z" fill="#5c606c"/>` + ccR(2, -12, 96, 8, "#33363f", 4) + [24, 41, 59, 76].map((x) => ccC(x, -9, 3.6, "#1a1c21") + ccC(x, -9, 1.6, "#6b6f7b")).join("") + ccPorts([16, 76], -23, 8, 3, "#7d818d") + ccLed(50, -16, on) + ccR(6, -4, 14, 4, "#25272e", 1.5) + ccR(80, -4, 14, 4, "#25272e", 1.5)],
  gamecube: [CC_HOME, 114, (on) => ccR(18, -50, 64, 48, "#5b4a9c", 4) + ccR(18, -50, 64, 14, "#7564b8", 4) + ccE(50, -43, 20, 4.4, "#4a3b82") + ccE(50, -43.6, 16, 3.2, "#8a7acb") + ccPorts([25, 38, 52, 65], -18, 10, 9, "#2a2346") + ccR(30, -30, 40, 5, "#3b2f68", 1) + ccLed(50, -34, on) + ccR(22, -2, 12, 2, "#2a2346") + ccR(66, -2, 12, 2, "#2a2346")],
  mastersystem: [CC_HOME, 114, (on) => ccCart("#e8e9ec", 54, -34, 26) + `<path d="M4 -22h92l4 8H0z" fill="#34363e"/>` + ccR(0, -14, 100, 12, "#1a1c21", 1.5) + ccR(6, -20, 34, 4, "#c8372f", 1) + ccR(0, -9, 100, 1.6, "#c8372f") + ccPorts([64, 80], -7, 12, 4, "#4d515c") + ccLed(54, -5, on) + ccFeet("#0c0d10")],
  megadrive: [CC_HOME, 114, (on) => ccCart("#c84b3c", 37, -37, 26) + `<path d="M5 -24h90l5 10H0z" fill="#30333b"/>` + ccE(50, -18.5, 33, 5, "#1a1c21") + ccE(50, -19, 27, 3.3, "#454954") + ccR(0, -14, 100, 12, "#1a1c21", 2) + ccPorts([10, 30], -10, 16, 5, "#4d515c") + ccR(72, -9, 20, 2, "#c9ccd4") + ccLed(64, -8, on) + ccFeet("#0c0d10")],
  saturn: [CC_HOME, 114, (on) => `<path d="M6 -24h88l6 9H0z" fill="#4a4d57"/>` + ccLid(-20, "#2a2c33", "#5e626d", 30) + ccR(0, -15, 100, 13, "#2f3138", 2) + ccPorts([14, 58], -11, 28, 5, "#16171b") + ccPorts([88], -20, 6, 2.4, "#8b90a0") + ccLed(50, -8, on) + ccFeet("#16171b")],
  dreamcast: [CC_HOME, 114, (on) => `<path d="M10 -26h80l8 11H2z" fill="#f6f7f9"/>` + ccLid(-21, "#d9dce2", "#fdfdfe", 29) + `<path d="M50 -17.600l4 2h-8z" fill="${on ? "#f08a34" : "#aeb3bd"}"/>` + ccR(2, -15, 96, 13, "#e2e4e9", 2.5) + ccPorts([14, 33, 54, 73], -11.5, 13, 6, "#a9aeb8") + ccFeet("#9da2ad")],
  ps1: [CC_HOME, 114, (on) => `<path d="M6 -22h88l6 8H0z" fill="#cdcfd6"/>` + ccLid(-19, "#aeb1ba", "#dfe0e5") + ccE(14, -18, 5, 1.9, "#8f929c") + ccE(86, -18, 5, 1.9, "#8f929c") + ccR(0, -14, 100, 12, "#b4b7c0", 2) + ccPorts([16, 58], -11, 26, 7, "#83868f") + ccPorts([20, 62], -9, 18, 3, "#41444d") + ccLed(50, -8, on) + ccFeet("#777a84")],
  ps2: [CC_HOME, 114, (on) => ccR(6, -30, 88, 12, "#23252c", 1) + ccR(0, -20, 100, 18, "#17181d", 1) + [-27, -24, -21].map((y) => ccR(8, y, 84, 1, "#3a3d47")).join("") + ccR(10, -15, 46, 4, "#2f323b", 0.8) + ccPorts([62, 78], -15, 12, 8, "#3d4a7a") + ccR(10, -8, 20, 2, "#5b6cb0") + ccLed(92, -26, on) + ccFeet("#0c0d10")],
  pcengine: [CC_HOME, 114, (on) => ccR(16, -26, 68, 24, "#eceae3", 3) + ccR(16, -26, 68, 5, "#fbfaf6", 3) + ccR(30, -22, 40, 5, "#c9c6bb", 1) + ccR(34, -21, 32, 2.4, "#4a4b52") + ccR(22, -11, 14, 6, "#c8553c", 1) + ccPorts([58], -11, 18, 6, "#4a4b52") + ccLed(47, -8, on) + ccR(22, -2, 10, 2, "#a7a498") + ccR(68, -2, 10, 2, "#a7a498")],
  neogeo: [CC_HOME, 114, (on) => ccCart("#d9a21b", 30, -46, 40) + ccR(2, -26, 96, 14, "#2c2e35", 2) + ccR(0, -14, 100, 12, "#15161a", 2) + ccR(24, -26, 52, 3, "#0c0d10") + ccR(8, -20, 12, 4, "#d9a21b", 1) + ccPorts([14, 66], -10, 20, 5, "#4d515c") + ccLed(50, -8, on) + ccFeet("#0c0d10")],
  atari2600: [CC_HOME, 114, (on) => ccCart("#e07b39", 37, -40, 26) + `<path d="M4 -26h92l4 12H0z" fill="#1c1a18"/>` + [-24, -21.5, -19].map((y) => ccR(6, y, 88, 1, "#3a3632")).join("") + ccR(0, -14, 100, 12, "#8a5a34", 1) + [-11, -8, -5].map((y) => ccR(0, y, 100, 0.8, "#6e4526")).join("") + [12, 24, 72, 84].map((x) => ccR(x, -30, 3, 6, "#b9bcc4", 1)).join("") + ccLed(50, -8, on) + ccFeet("#1c1a18")],
  other: [CC_HOME, 114, (on) => ccCart("#6f8fc0") + ccR(4, -24, 92, 8, "#a9afb9", 2) + ccR(0, -18, 100, 16, "#8a909c", 3) + ccPorts([14, 60], -13, 26, 7, "#4b4f5a") + ccLed(50, -9, on) + ccFeet("#5c616c")],
  gameboy: [0.5, 126, (on) => ccR(0, -62, 40, 62, "#c9c7bb", 4) + ccR(4, -56, 32, 25, "#6d6f7e", 3) + ccR(10, -52, 20, 17, on ? "#8fa63a" : "#6f7a45", 0.8) + (on ? ccR(13, -42, 4, 4, "#3a4a17") + ccR(21, -47, 5, 2, "#3a4a17") + ccR(10, -38, 20, 2, "#3a4a17") : "") + ccCross(6, -26, "#2d2f38") + ccC(32, -23, 3, "#8c2f5f") + ccC(25, -19, 3, "#8c2f5f") + ccPorts([13, 21], -9, 6, 1.8, "#7d7b72") + ccLed(7, -44, on, 1)],
  gba: [0.6, 114, (on) => `<path d="M12 -40h60q10 2 12 12v14q-2 12-12 13l-10-3H22l-10 3Q2 -2 0 -14v-14q2-10 12-12z" fill="#6b57b5"/>` + ccR(20, -35, 44, 29, "#2a2b36", 3) + ccLcd(24, -32, 36, 23, on) + ccCross(5, -28, "#d9d6ee") + ccC(77, -25, 3, "#d9d6ee") + ccC(70.5, -20, 3, "#d9d6ee") + ccLed(76, -10, on, 1)],
  ds: [0.5, 120, (on) => ccR(0, -62, 62, 30, "#b9bcc6", 3) + ccR(0, -31, 62, 31, "#cbced6", 3) + ccR(0, -33, 62, 3, "#8d909b") + ccLcd(15, -58, 32, 21, on) + ccR(15, -26, 32, 21, on ? "#3b2a7a" : "#12151d") + ccCross(2.5, -21, "#5c606c", 10) + ccC(56, -20, 2.4, "#5c606c") + ccC(51.5, -14, 2.4, "#5c606c") + ccLed(56, -5, on, 1)],
  psp: [0.62, 112, (on) => ccR(0, -38, 88, 36, "#1d1f24", 14) + ccR(18, -34, 52, 28, "#0c0d10", 1.5) + ccLcd(20, -32, 48, 24, on) + ccCross(4, -27, "#8b90a0", 10) + ccC(79, -28, 2, "#8b90a0") + ccC(79, -18, 2, "#8b90a0") + ccC(75, -23, 2, "#8b90a0") + ccC(83, -23, 2, "#8b90a0") + ccLed(80, -9, on, 1)],
  gamegear: [0.6, 113, (on) => ccR(0, -42, 86, 40, "#23262d", 10) + ccR(20, -38, 46, 31, "#0f1115", 3) + ccLcd(25, -35, 36, 24, on) + ccCross(4, -28, "#8b90a0", 12) + ccC(79, -26, 3, "#3f6fd0") + ccC(72, -20, 3, "#3f6fd0") + ccLed(77, -10, on, 1)],
};
const CC_HANDHELDS = ["gameboy", "gba", "ds", "psp", "gamegear"];
const CC_CARTRIDGES = ["#c84b3c", "#2f6fb5", "#3f7d5a", "#d0902c", "#6b4fa1", "#2d8c93", "#a3486f", "#59606e"];

export const ccRetroRoom = ({ night, state, model, platform, cover, uid, animate, dx = 0 }) => {
  const acc = CC_ACCENTS[platform];
  const on = CC_ACTIVE.includes(state);
  const moving = animate && state === "playing";
  const [stripe, wood, wood2, edge, paper] = night ? ["#2b354b", "#573f2d", "#402d20", "#6e523c", "#3b4358"] : ["#cfd8e8", "#a87c58", "#875f41", "#c79b74", "#f7f5ef"];
  // The TV, 84 × 56, its picture 52 × 38
  const [tx, ty, sx, sy, sw, sh] = [26, 10, 34, 19, 52, 38];
  const breathe = moving ? `<animate attributeName="opacity" values=".55;1;.55" dur="${CC_LOOP}s" repeatCount="indefinite"/>` : "";
  const gleam = moving
    ? `<rect x="${sx - 20}" y="${sy}" width="9" height="${sh}" fill="#fff" opacity=".16" transform="skewX(-18)"><animate attributeName="x" from="${sx - 14}" to="${sx + sw + 24}" dur="${CC_LOOP}s" repeatCount="indefinite"/></rect>`
    : "";
  const picture =
    state === "playing"
      ? `${ccLevel(sx, sy, sw, sh)}${cover ? `<image href="${rcEsc(cover)}" x="${sx}" y="${sy}" width="${sw}" height="${sh}" preserveAspectRatio="xMidYMid slice"/>` : ""}${gleam}`
      : on
        ? ccR(sx, sy, sw, sh, "#3b2a7a") + ccR(sx + 10, sy + 11, 32, 5, "#e9e3ff") + ccR(sx + 17, sy + 23, 18, 4, "#a994ee")
        : `${ccR(sx, sy, sw, sh, "#12151d")}<path d="M${sx} ${sy}h26L${sx} ${sy + 30}z" fill="#fff" opacity=".07"/>`;
  // The mini card's zoom button takes the top right corner: the shelf is shorter there, the console stays in place.
  const books = CC_CARTRIDGES.slice(0, dx ? 6 : 8);
  const shelf = 196 - dx - books.length * 8 - 8;
  const known = CC_RETRO[model] ? model : "other";
  const [scale, x, draw] = CC_RETRO[known];
  const beside = CC_HANDHELDS.includes(known)
    ? ccR(178, 60, 14, 6, "#c84b3c", 1) + ccR(179, 54, 12, 6, "#2f6fb5", 1)
    : `<g transform="translate(181 65) scale(.62)">${ccR(0, -7, 26, 8, "#b9bbc7", 4)}<path d="M4 -3h5M6.500 -5.500v5" stroke="#3b3d47" stroke-width="1.800"/>${ccC(18, -2, 1.5, "#6b4fa1")}${ccC(22, -4, 1.5, "#d8433a")}</g>`;
  return `
    <defs>
      <radialGradient id="cg${uid}"><stop offset="0" stop-color="${acc}" stop-opacity="${night ? 0.6 : 0.4}"/><stop offset="1" stop-color="${acc}" stop-opacity="0"/></radialGradient>
      <clipPath id="sc${uid}"><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="1.5"/></clipPath>
    </defs>
    ${[8, 36, 64, 92, 120, 148, 176].map((s) => ccR(s, 0, 8, 80, stripe)).join("")}
    <g class="poster">${ccR(-20, 0, 8, 80, stripe)}${ccR(-31, 10, 26, 38, paper, 1.5)}${ccR(-28, 13, 20, 32, "#2b2350", 1)}${ccC(-18, 24, 6, "#ff9d5c")}<path d="M-28 38l7-8 5 6 3-4 5 6v7h-20z" fill="#5a3fa0"/></g>
    ${on ? `<ellipse cx="68" cy="38" rx="92" ry="58" fill="url(#cg${uid})">${breathe}</ellipse>` : ""}
    ${books.map((c, i) => ccR(shelf + 4 + i * 8, 14 + ((i * 5) % 4), 7, 20 - ((i * 5) % 4), c, 1) + ccR(shelf + 5.5 + i * 8, 18 + ((i * 5) % 4), 4, 4, "#fff", 0, ' opacity=".6"')).join("")}${ccR(shelf, 34, books.length * 8 + 8, 3.5, edge, 1)}
    ${ccR(12, 66, 190, 14, wood, 1.5)}${ccR(12, 66, 190, 2, edge)}${[20, 82, 144].map((d) => ccR(d, 71, 48, 6, wood2, 1)).join("")}
    <path d="M${tx + 30} ${ty}L${tx + 20} ${ty - 12}M${tx + 46} ${ty}L${tx + 58} ${ty - 12}" stroke="#7b808c" stroke-width="1.600"/>
    ${ccR(tx, ty, 84, 56, "#4a4038", 5)}${ccR(tx, ty, 84, 4, "#64574c", 3)}${ccR(tx + 5, ty + 6, 58, 44, "#1c1a1d", 6)}
    <g clip-path="url(#sc${uid})">${picture}</g>
    ${[13, 25].map((y) => ccC(tx + 73, ty + y, 4, "#2a2522") + ccR(tx + 72.4, ty + y - 3, 1.2, 3, "#d8cbb8")).join("")}${[34, 37.5, 41].map((y) => ccR(tx + 68, ty + y, 10, 1.4, "#2a2522")).join("")}${ccLed(tx + 73, ty + 49, on)}
    <g transform="translate(${x} 66) scale(${scale})">${draw(on)}</g>${beside}`;
};
