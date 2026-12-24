// Renders the console cards with the mock home and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/console.mjs
import { pair, shoot } from "./harness.mjs";
import { clock, setup } from "./mock.mjs";

// The stills' time, in the page (harness.mjs) and in the mock home: a Wednesday, 9 pm.
const now = new Date(2026, 11, 16, 21, 0).getTime();
clock.now = () => now;

// cc-switch-screen-time: the screen time panel, opened by tapping the ring (scene switch-screen-time in mock.mjs).
// cc-retro-playing, cc-retro-standby, cc-retro-manage: a retro console playing, off, and its collection being managed, a
// game opened; cc-mini-retro and cc-mini-handheld: two of them on the mini card.
// cc-ps-remote-play, cc-mini-remote-play: a PS5 with PS5 Remote Play, on while its account reports no game.
// Stills: animations: false keeps the TV's light and gleam still, so a capture only changes when the card does.
const still = (file, s) => pair(file, { ...s, config: { animations: false, ...s.config } });
const scenes = ["ps-playing", "ps-standby", "ps-remote-play", "xbox-playing", "xbox-online", "switch-online", "switch-time-up", "switch-suspended", "switch-screen-time", "ps5-mqtt", "retro-playing", "retro-standby", "retro-manage"].flatMap((scene) => still(scene, { scene }));
await shoot({ prefix: "cc", tag: "console-card", shots: [...scenes, ...still("classic", { scene: "ps-playing", config: { illustration: false } })], setup, now });
await shoot({
  prefix: "cc-mini",
  tag: "console-mini-card",
  shots: [...still("playing", { scene: "ps-playing" }), ...still("remote-play", { scene: "ps-remote-play" }), ...still("switch", { scene: "switch-online" }), ...still("retro", { scene: "retro-playing" }), ...still("handheld", { scene: "retro-handheld" }), ...still("zoom", { scene: "xbox-playing", open: ".zoom" })],
  setup,
  now,
});
