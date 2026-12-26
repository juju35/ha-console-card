import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass, st } from "./hass.mjs";
import { fakeNode, load } from "./load.mjs";
import { consoleCardSource } from "./source.mjs";

const cc = load();
const { cards } = cc;
const json = (v) => JSON.parse(JSON.stringify(v));

// A card whose shadow root answers every selector with nodes recording their click listeners.
const make = (tag, config, hass = makeHass()) => {
  const card = new cards[tag]();
  card.attachShadow();
  const nodes = {};
  // No <ha-card> yet at each draw: the whole card is written, for the tests to read.
  card.shadowRoot.querySelector = (s) => (s === "ha-card" ? null : (nodes[s] ||= fakeNode()));
  card._nodes = nodes;
  card.setConfig({ type: `custom:${tag}`, ...config });
  card.hass = hass;
  return card;
};
const sinceMidnight = () => (Date.now() - new Date().setHours(0, 0, 0, 0)) / 60000;
const click = (card, sel) => card._nodes[sel].listeners.click({ stopPropagation() {} });
const PS = { entity: "media_player.playstation_5" };
const XBOX = { entity: "media_player.xbox_series_x" };
const NS = { entity: "sensor.kids_switch_used_screen_time" };

test("both cards are registered, with their editors and a picker entry", () => {
  for (const tag of ["console-card", "console-mini-card"]) {
    assert.ok(cc.customElements.get(tag), tag);
    assert.ok(cc.customElements.get(`${tag}-editor`), `${tag}-editor`);
  }
  assert.deepEqual(json(cc.window.customCards.map((c) => c.type)), ["console-card", "console-mini-card"]);
});

test("discovery: media players playing first, PS5-MQTT only without a PSN console, one entity per Switch", () => {
  const h = makeHass({ ps: "off" });
  assert.deepEqual(json(cc.ccConsoles(h)), ["media_player.xbox_series_x", "media_player.playstation_5", "sensor.kids_switch_used_screen_time"]);
  assert.deepEqual(json(cc.ccConsoles(makeHass({ psn: false, xbox: "off" }))), ["media_player.xbox_series_x", "switch.ps5_power", "sensor.kids_switch_used_screen_time"]);
  assert.deepEqual(json(cards["console-card"].getStubConfig(makeHass())), PS);
});

test("discovery: the PSN account through the console's parent device, the PS5-MQTT power switch beside it", () => {
  const r = cc.ccFind(makeHass(), "media_player.playstation_5");
  assert.equal(r.platform, "playstation");
  assert.equal(r.trophy_level, "sensor.player_trophy_level");
  assert.equal(r.level_progress, "sensor.player_trophy_level_progress");
  assert.equal(r.gold, "sensor.player_earned_trophies_gold");
  assert.equal(r.plus, "binary_sensor.player_playstation_plus");
  assert.equal(r.power, "switch.ps5_power");
  assert.equal(r.activity, "sensor.ps5_activity");
  assert.equal(cc.ccFind(makeHass(), "media_player.playstation_5", { power: "switch.other" }).power, "switch.other");
});

test("discovery: the Xbox account playing what the console shows, not a friend's; the console's storage and remote", () => {
  const r = cc.ccFind(makeHass(), "media_player.xbox_series_x");
  assert.equal(r.gamerscore, "sensor.gamer_gamer_score");
  assert.equal(r.now_playing, "sensor.gamer_now_playing");
  assert.equal(r.free_storage, "sensor.xbox_series_x_free_storage");
  assert.equal(r.power, "remote.xbox_series_x");
  assert.equal(r.game_pass, "binary_sensor.gamer_game_pass");
});

test("discovery without translation keys: by entity ID and name", () => {
  const h = makeHass();
  for (const e of Object.values(h.entities)) delete e.translation_key;
  const r = cc.ccFind(h, "sensor.kids_switch_used_screen_time");
  assert.equal(r.time_remaining, "sensor.kids_switch_time_remaining");
  assert.equal(r.suspend, "switch.kids_switch_suspend_software");
  assert.equal(r.max_screentime, "number.kids_switch_max_screentime_today");
  assert.equal(r.bedtime_end, "time.kids_switch_bedtime_end_time");
});

test("models drawn, from the device", () => {
  assert.equal(cc.ccModel("playstation", "PlayStation 5"), "ps5");
  assert.equal(cc.ccModel("playstation", "PlayStation 4"), "ps4");
  assert.equal(cc.ccModel("xbox", "Xbox Series S"), "xss");
  assert.equal(cc.ccModel("xbox", "Xbox One X"), "xone");
  assert.equal(cc.ccModel("xbox", "Xbox Series X"), "xsx");
  assert.equal(cc.ccModel("switch", "Nintendo Switch 2"), "switch2");
  assert.equal(cc.ccModel("switch", "Nintendo Switch OLED"), "switch");
});

test("PlayStation playing: the game, its cover and session on the TV and under the banner, trophies, power", () => {
  const h = makeHass();
  const card = make("console-card", PS, h);
  const m = card._items;
  assert.equal(m.state, "playing");
  assert.equal(m.title, "Neon Drift");
  assert.ok(Math.abs(m.since - 72) < 1);
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /class="banner"/);
  assert.match(html, /<image href="data:image\/svg\+xml/, "the cover on the TV");
  assert.match(html, /class="cv" src="data:image/, "the cover under the banner");
  assert.match(html, /Neon Drift/);
  assert.match(html, /For 1 h 12 min/);
  assert.match(html, /Trophy level/);
  assert.match(html, /1,902/);
  assert.match(html, /act-power[^>]*>.*Turn off/s);
  assert.match(html, /ha-icon icon="mdi:sony-playstation"/);
  assert.match(html, /<animate attributeName="x"/, "the gleam crosses the screen while playing");
  click(card, ".act-power");
  assert.deepEqual(json(h.calls.at(-1)), ["switch", "turn_off", { entity_id: "switch.ps5_power" }]);
});

test("PlayStation in standby: a dark screen, last seen, turn on", () => {
  const h = makeHass({ ps: "off" });
  const card = make("console-card", PS, h);
  assert.equal(card._items.state, "standby");
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /Not playing/);
  assert.match(html, /Last seen 3 hours ago/);
  assert.doesNotMatch(html, /<image /);
  assert.doesNotMatch(html, /<animate/);
  click(card, ".act-power");
  assert.deepEqual(json(h.calls.at(-1)), ["switch", "turn_on", { entity_id: "switch.ps5_power" }]);
  // Unavailable: offline, no controls.
  const off = make("console-card", PS, makeHass({ ps: "unavailable", mqtt: false }));
  assert.equal(off._items.state, "offline");
  assert.doesNotMatch(off.shadowRoot.innerHTML, /act-power/);
});

test("PS5-MQTT alone: the activity's game and the power switch", () => {
  const card = make("console-card", { entity: "switch.ps5_power" }, makeHass({ psn: false }));
  const m = card._items;
  assert.equal(m.platform, "playstation");
  assert.equal(m.state, "playing");
  assert.equal(m.title, "Neon Drift");
  assert.equal(m.powerId, "switch.ps5_power");
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="tro"/, "no account, no trophies");
});

test("Xbox: achievements, Gamerscore, party, storage in base 1024; home and power through the remote", () => {
  const h = makeHass();
  const card = make("console-card", XBOX, h);
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /Ember Crown/);
  assert.match(html, /34 \/ 50 achievements/);
  assert.match(html, /48,215/);
  assert.match(html, /388 GiB/);
  assert.match(html, /of 1\.0 TiB/);
  assert.match(html, /mdi:microsoft-xbox/);
  click(card, ".act-home");
  assert.deepEqual(json(h.calls.at(-1)), ["media_player", "play_media", { entity_id: "media_player.xbox_series_x", media_content_id: "Home", media_content_type: "" }]);
  click(card, ".act-power");
  assert.deepEqual(json(h.calls.at(-1)), ["remote", "turn_off", { entity_id: "remote.xbox_series_x" }]);
  // On its home screen: online, no game; in an app: the app's name.
  const home = make("console-card", XBOX, makeHass({ xbox: "on" }));
  assert.equal(home._items.state, "online");
  assert.match(home.shadowRoot.innerHTML, /Home screen/);
  const app = make("console-card", XBOX, makeHass({ xbox: "app" }));
  assert.equal(app._items.state, "online");
  assert.match(app.shadowRoot.innerHTML, /Video app/);
});

test("Switch: screen time ring, time left; time's up; suspended; bonus and suspend", () => {
  const h = makeHass();
  const card = make("console-card", NS, h);
  assert.equal(card._items.state, "online");
  assert.equal(card._status(card._items), "40 min left");
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /Screen time today/);
  assert.match(html, /1 h 20 min of 2 h/);
  assert.match(html, /21:00 → 07:00/);
  assert.match(html, /mdi:nintendo-switch/);
  click(card, ".act-bonus");
  assert.deepEqual(json(h.calls.at(-1)), ["nintendo_parental_controls", "add_bonus_time", { device_id: "ns", bonus_time: 15 }]);
  click(card, ".act-suspend");
  assert.deepEqual(json(h.calls.at(-1)), ["switch", "turn_on", { entity_id: "switch.kids_switch_suspend_software" }]);
  assert.equal(make("console-card", NS, makeHass({ left: 0, used: 120 }))._items.state, "time_up");
  assert.equal(make("console-card", NS, makeHass({ suspend: "on" }))._items.state, "suspended");
  // No limit; the bonus clamped to what the integration accepts.
  const free = make("console-card", { ...NS, bonus_minutes: 60 }, makeHass({ max: -1 }));
  assert.equal(free._status(free._items), "No limit");
  assert.equal(free._bonus(), 30);
});

test("Switch: the ring opens the screen time panel — today's limit stepped by 15 min, no limit, bonus choices", () => {
  const h = makeHass();
  const card = make("console-card", { ...NS, bonus_minutes: [10, 5, 10, 60] }, h);
  assert.deepEqual(json(card._bonusList()), [10, 5, 30]);
  assert.equal(card._bonus(), 10);
  assert.match(card.shadowRoot.innerHTML, /aria-expanded="false"/);
  click(card, ".np");
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /class="np stp"/);
  assert.match(html, /Today(&#39;|&#x27;|')s limit/);
  assert.match(html, /class="stv"[^>]*>2 h</);
  assert.match(html, /data-n="5">\+5 min</);
  assert.match(html, /data-n="30">\+30 min</);
  assert.match(html, /class="stn st-none"/);
  // The taps add up; the value goes out once they stop (or the panel closes).
  click(card, ".st-plus");
  click(card, ".st-plus");
  assert.match(card.shadowRoot.innerHTML, /class="stv"[^>]*>2 h 30 min</);
  const before = h.calls.length;
  click(card, ".st-close");
  assert.equal(card._stOpen, false);
  assert.deepEqual(json(h.calls.at(-1)), ["number", "set_value", { entity_id: "number.kids_switch_max_screentime_today", value: 150 }]);
  assert.equal(h.calls.length, before + 1);
  // The 15-minute grid and the bounds: from no limit, down starts at the highest limit; nothing past the bounds.
  const step = (max, sel) => {
    const c = make("console-card", NS, makeHass({ max }));
    click(c, ".np");
    if (sel) click(c, sel);
    return c.shadowRoot.innerHTML;
  };
  assert.match(step(100, ".st-plus"), /class="stv"[^>]*>1 h 45 min</);
  assert.match(step(100, ".st-minus"), /class="stv"[^>]*>1 h 30 min</);
  assert.match(step(-1, ".st-minus"), /class="stv"[^>]*>6 h</);
  assert.match(step(-1), /st-plus"[^>]*aria-disabled="true"/);
  assert.doesNotMatch(step(-1), /st-none/);
  assert.match(step(360), /st-plus"[^>]*aria-disabled="true"/);
  // One bonus value and no limit number: the ring opens the details, as before.
  const plain = make("console-card", NS, makeHass());
  assert.equal(plain._stCan({ ...plain._items, maxId: null }), false);
  assert.equal(plain._stCan(plain._items), true);
  // A list of bonus choices is YAML only: the editor drops the number field.
  const ed = new (cc.customElements.get("console-card-editor"))();
  ed.appendChild = () => {};
  ed.setConfig({ type: "custom:console-card", ...NS, bonus_minutes: [5, 10] });
  ed.hass = makeHass();
  assert.ok(!ed._form.schema.some((f) => f.name === "bonus_minutes"));
});

test("mini card: the state as the pill, the game and the session as chips; the zoom opens the full card", () => {
  const card = make("console-mini-card", PS);
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /class="banner"/);
  assert.match(html, /class="bpt">Playing/);
  assert.match(html, /<span>Neon Drift<\/span>/);
  assert.match(html, /<span>1 h 12 min<\/span>/);
  assert.doesNotMatch(html, /class="np/);
  const sw = make("console-mini-card", NS);
  assert.match(sw.shadowRoot.innerHTML, /class="bpt">40 min left/);
});

test("banner: night by illustration_theme, else the dark theme alone; unique ids; classic header on demand", () => {
  const h = makeHass();
  const html = (config, hass = h) => make("console-card", { ...PS, ...config }, hass).shadowRoot.innerHTML;
  assert.match(html({}), /class="banner"/);
  assert.match(html({ illustration_theme: "night" }), /class="banner night"/);
  assert.match(html({}, { ...h, themes: { darkMode: true } }), /class="banner night"/);
  assert.match(html({ illustration_theme: "day" }, { ...h, themes: { darkMode: true } }), /class="banner"/);
  const ids = (s) => s.match(/id="cs([a-z0-9]+)"/)[1];
  assert.notEqual(ids(html({})), ids(html({})));
  const classic = html({ illustration: false });
  assert.doesNotMatch(classic, /class="banner/);
  assert.match(classic, /class="pill"/);
  assert.doesNotMatch(html({ animations: false }), /<animate/);
  assert.doesNotMatch(html({ show_trophies: false }), /class="tro"/);
  assert.doesNotMatch(html({ show_controls: false }), /act-power/);
});

test("play time today: a sensor in its unit, else counted from the history, overlaps once; hidden on demand", async () => {
  assert.equal(cc.ccMinutes(st("sensor.t", "1.5", { unit_of_measurement: "h" })), 90);
  assert.equal(cc.ccMinutes(st("sensor.t", "2")), 120, "no unit: hours (history_stats)");
  assert.equal(cc.ccMinutes(st("sensor.t", "45", { unit_of_measurement: "min" })), 45);
  assert.equal(cc.ccMinutes(st("sensor.t", "600", { unit_of_measurement: "s" })), 10);
  assert.equal(cc.ccMinutes(st("sensor.t", "unavailable")), null);
  // A sensor, on any platform (the Switch too).
  const xbox = make("console-card", { ...XBOX, play_time: "sensor.xbox_play_time_today" });
  assert.equal(xbox._items.playTime, 165);
  assert.match(xbox.shadowRoot.innerHTML, /Played today.*2 h 45 min/s);
  assert.match(make("console-card", { ...NS, play_time: "sensor.xbox_play_time_today" }).shadowRoot.innerHTML, /Played today/);
  assert.doesNotMatch(make("console-card", { ...XBOX, play_time: "sensor.xbox_play_time_today", show_play_time: false }).shadowRoot.innerHTML, /Played today/);
  // The history: PSN playing 10:00–11:00, PS5-MQTT playing 10:30–11:30 → 90 min; an Xbox app is not a game.
  const T = (hh, mm = 0) => new Date(2026, 10, 18, hh, mm).getTime() / 1000;
  const from = new Date(2026, 10, 18).getTime();
  const to = new Date(2026, 10, 18, 12).getTime();
  const hist = {
    "media_player.ps": [{ s: "off", lu: T(0) }, { s: "playing", lu: T(10) }, { s: "off", lu: T(11) }],
    "sensor.act": [{ s: "none", lu: T(0) }, { s: "playing", lu: T(10, 30) }, { s: "idle", lu: T(11, 30) }],
  };
  assert.equal(cc.ccPlayedMinutes(hist, { media: "media_player.ps", activity: "sensor.act" }, "playstation", from, to), 90);
  const xh = { "media_player.x": [{ s: "playing", a: { media_content_type: "app" }, lu: T(9) }, { s: "playing", a: { media_content_type: "game" }, lu: T(10) }] };
  assert.equal(cc.ccPlayedMinutes(xh, { media: "media_player.x" }, "xbox", from, to), 120, "still playing: up to now");
  // The card asks Home Assistant's history since midnight, then shows it, the minutes since then added while it plays.
  const asked = [];
  const h = makeHass({}, { callWS: (msg) => (asked.push(msg), Promise.resolve({ "media_player.playstation_5": [{ s: "playing", lu: Date.now() / 1000 - 3600 }] })) });
  const card = make("console-card", PS, h);
  assert.equal(asked[0].type, "history/history_during_period");
  assert.deepEqual(json(asked[0].entity_ids), ["media_player.playstation_5", "sensor.ps5_activity"]);
  assert.equal(asked[0].no_attributes, true);
  await new Promise((r) => setTimeout(r, 0));
  // Run in the first hour of the day: only the minutes since midnight count.
  assert.ok(Math.abs(card._items.playTime - Math.min(60, sinceMidnight())) < 1);
  assert.match(card.shadowRoot.innerHTML, /Played today/);
  card.hass = h;
  assert.equal(asked.length, 1, "not asked again on each update");
  // The Switch's own screen time is on its ring: no history asked.
  const sw = [];
  make("console-card", NS, makeHass({}, { callWS: (m) => (sw.push(m), Promise.resolve({})) }));
  assert.equal(sw.length, 0);
});

test("no console: a message", () => {
  const h = makeHass();
  const card = make("console-card", { entity: "sensor.unknown" }, { ...h, states: { ...h.states, "sensor.unknown": st("sensor.unknown", "1") } });
  assert.match(card.shadowRoot.innerHTML, /No game console found/);
});

test("redraws only when something shown changes", () => {
  const h = makeHass();
  const card = make("console-card", PS, h);
  const before = card._sig;
  card.hass = { ...h, states: { ...h.states, "sensor.player_last_online": st("sensor.player_last_online", new Date().toISOString()) } };
  assert.equal(card._sig, before);
});

test("the editor sets its schema and labels again once the language's translations are in", () => {
  // Until its file has loaded, a language is an empty table reading the English texts (scripts/i18n-split.mjs).
  const tables = [cc.CC_I18N, cc.RC_I18N];
  const saved = tables.map((t) => ({ ...t.fr }));
  const label = (lang) => tables[0][lang].ed_language ?? tables[1][lang].ed_language;
  const fr = saved[0].ed_language ?? saved[1].ed_language;
  for (const t of tables) {
    for (const k of Object.keys(t.fr)) delete t.fr[k];
    Object.setPrototypeOf(t.fr, t.en);
  }
  try {
    const ed = new (cc.customElements.get("console-card-editor"))();
    ed.appendChild = () => {};
    const config = { type: "custom:console-card", ...PS, language: "fr" };
    ed.setConfig(config);
    ed.hass = makeHass();
    const form = ed._form;
    const [schema, computeLabel] = [form.schema, form.computeLabel];
    assert.equal(computeLabel({ name: "language" }), label("en"));
    tables.forEach((t, i) => {
      Object.assign(t.fr, saved[i]);
    });
    // The redraw the translations loader asks for once the file is in: the same config again.
    ed.setConfig(config);
    assert.notEqual(form.schema, schema);
    assert.notEqual(form.computeLabel, computeLabel);
    assert.notEqual(fr, label("en"));
    assert.equal(form.computeLabel({ name: "language" }), fr);
    // Nothing new: the form keeps its schema.
    const again = form.schema;
    ed.setConfig(config);
    assert.equal(form.schema, again);
  } finally {
    tables.forEach((t, i) => {
      Object.setPrototypeOf(t.fr, Object.prototype);
      Object.assign(t.fr, saved[i]);
    });
  }
});

test("charter: no filled button, outlines with the accent for the main action, 10 px tiles", () => {
  const card = make("console-card", PS);
  const css = card.shadowRoot.innerHTML;
  // Every rule for exactly this selector, joined (".head > .chip" is another rule).
  const rule = (sel) =>
    [...css.matchAll(new RegExp(`(?:^|[}\\n])\\s*${sel.replace(/[.()[\]"=]/g, "\\$&")} \\{([^}]*)\\}`, "g"))].map((m) => m[1]).join(";");
  for (const sel of [".pb, .gb", ".stb", ".chip"]) {
    assert.match(rule(sel), /background: transparent/, sel);
    assert.match(rule(sel), /border: 1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)/, sel);
  }
  const main = rule('.pb, .gb[aria-pressed="true"]');
  assert.match(main, /border-color: color-mix\(in srgb, var\(--c\) 60%, transparent\)/);
  assert.doesNotMatch(main, /background/);
  assert.match(rule(".pb, .gb"), /border-radius: 18px/);
  assert.match(rule(".xt"), /border-radius: 10px/);
});

test("editors: defaults stay out of the YAML, every field has a label", () => {
  const flat = (schema) => schema.flatMap((f) => (f.schema ? flat(f.schema) : [f]));
  for (const tag of ["console-card", "console-mini-card"]) {
    const ed = new (cc.customElements.get(`${tag}-editor`))();
    ed.appendChild = () => {};
    ed.setConfig({ type: `custom:${tag}`, ...PS });
    ed.hass = makeHass();
    for (const f of flat(ed._form.schema)) {
      assert.notEqual(ed._form.computeLabel(f), `ed_${f.name}`, `${tag}: no label for ${f.name}`);
      const helper = ed._form.computeHelper(f);
      if (helper !== undefined) assert.notEqual(helper, `ed_${f.name}_helper`, `${tag}: no helper for ${f.name}`);
    }
    let out;
    ed.dispatchEvent = (e) => (out = e.detail.config);
    ed._form.listeners["value-changed"]({ detail: { value: { type: `custom:${tag}`, ...PS, animations: true, bonus_minutes: 15 } } });
    assert.deepEqual(json(out), { type: `custom:${tag}`, ...PS });
  }
});

test("translations: every language has every key of English, with the same placeholders", () => {
  const LANGS = ["en", "fr", "de", "es", "sr", "sr-Latn", "it", "nl", "pt", "pl", "ro", "da", "sv", "bg", "ru", "uk", "hu", "sk", "cs", "sl", "lv", "el"];
  const vars = (s) => s.match(/\{\w+\}/g)?.sort() ?? [];
  for (const [name, table] of [["shared", cc.RC_I18N], ["cc", cc.CC_I18N]]) {
    assert.deepEqual(json(Object.keys(table)), LANGS, name);
    const ref = json(Object.keys(table.en)).sort();
    for (const lang of LANGS) {
      const keys = json(Object.keys(table[lang])).filter((k) => !["open_f", "closed_f"].includes(k) && !k.endsWith("_few"));
      assert.deepEqual(keys.sort(), ref, `${name}.${lang}`);
      for (const k of ref) assert.deepEqual(json(vars(table[lang][k])), json(vars(table.en[k])), `${name}.${lang}.${k}`);
    }
  }
  const fr = make("console-card", { ...NS, language: "fr" });
  assert.equal(fr._status(fr._items), "40 min restantes");
});

test("discovery runs again only when what it reads of the states changes, not on every state change", () => {
  const h = makeHass();
  const id = "media_player.playstation_5";
  const key = cc.ccFindKey(h, id);
  // A state update of a found entity (same entities present): same key.
  const h2 = { ...h, states: { ...h.states, "sensor.player_trophy_level": { ...h.states["sensor.player_trophy_level"], state: "999" } } };
  assert.equal(cc.ccFindKey(h2, id), key);
  // An entity of the console's integration losing its state: new key, ccFind runs again.
  const { "sensor.player_trophy_level": _gone, ...rest } = h.states;
  assert.notEqual(cc.ccFindKey({ ...h, states: rest }, id), key);
  // Xbox: the title the console plays picks the account.
  const x = "media_player.xbox_series_x";
  const hx = { ...h, states: { ...h.states, [x]: { ...h.states[x], attributes: { ...h.states[x].attributes, media_title: "Another game" } } } };
  assert.notEqual(cc.ccFindKey(hx, x), cc.ccFindKey(h, x));
  // The card keeps its roles across an unrelated update.
  const card = make("console-card", PS, h);
  card._collect();
  const memo = card._memo.find.value;
  card._hass = h2;
  card._collect();
  assert.equal(card._memo.find.value, memo);
});

// A retro console of the retro_consoles integration, added to the mock home: one device, its media player (off, on or
// playing), power switch, current game select, and the games count (its `games` attribute is the collection) with the
// finished count.
const GAMES = [
  { uid: "g1", title: "Super Mario World", tags: ["playing", "favorite"] },
  { uid: "g2", title: "Chrono Trigger", tags: ["finished", "boxed", "rpg"] },
  { uid: "g3", title: "F-Zero", tags: ["todo"] },
  { uid: "g4", title: "Donkey Kong Country", tags: ["completed_100", "loose"] },
  { uid: "g5", title: "Zelda: A Link to the Past", tags: ["finished", "favorite"] },
  { uid: "g6", title: "Super Metroid", tags: [] },
];
const retroHass = (state = "off", { kind = "snes", model = "Super Nintendo", year = "1990", key = true, extra = [], games = GAMES } = {}) => {
  const h = makeHass();
  const dev = "retro_snes";
  const add = (id, translation_key, s, attributes = {}) => {
    h.entities[id] = { entity_id: id, device_id: dev, platform: "retro_consoles", ...(key && translation_key ? { translation_key } : {}) };
    h.states[id] = st(id, s, attributes);
  };
  h.devices[dev] = { name: "Super Nintendo", manufacturer: "Nintendo", model, model_id: kind, hw_version: year };
  add("media_player.super_nintendo", "console", state, {
    friendly_name: "Super Nintendo",
    media_content_type: "game",
    source_list: ["Super Mario World", "Chrono Trigger"],
    ...(state === "playing" ? { media_title: "Super Mario World", source: "Super Mario World" } : {}),
  });
  add("switch.super_nintendo_power", "power", state === "off" || state === "unavailable" ? state : "on");
  add("select.super_nintendo_current_game", "current_game", state === "playing" ? "Super Mario World" : "none", { options: ["none", "Super Mario World", "Chrono Trigger"] });
  add("sensor.super_nintendo_games_count", "games_count", String(games?.length ?? 0), games ? { games, tags: ["todo", "playing", "finished", "completed_100", "dropped", "favorite", "boxed", "loose", "rpg"] } : {});
  add("sensor.super_nintendo_finished_games", "finished_games", "2");
  for (const e of extra) add(...e);
  return h;
};
const RETRO = { entity: "media_player.super_nintendo" };

test("retro: found without a configuration, among the other consoles, playing first", () => {
  assert.deepEqual(json(cc.ccConsoles(retroHass("off"))), ["media_player.playstation_5", "media_player.xbox_series_x", "media_player.super_nintendo", "sensor.kids_switch_used_screen_time"]);
  const h = retroHass("playing");
  h.states["media_player.xbox_series_x"] = st("media_player.xbox_series_x", "off");
  h.states["media_player.playstation_5"] = st("media_player.playstation_5", "off");
  assert.equal(json(cc.ccConsoles(h))[0], "media_player.super_nintendo");
  assert.equal(cc.ccPlatformOf(h, "media_player.super_nintendo"), "retro");
  // No console but the retro one: the stub config and the card find it.
  const only = retroHass("on");
  for (const id of Object.keys(only.entities)) if (!only.entities[id].platform.startsWith("retro")) delete only.entities[id];
  assert.deepEqual(json(cards["console-card"].getStubConfig(only)), RETRO);
  assert.equal(make("console-card", {}, only)._items.id, "media_player.super_nintendo");
});

test("retro discovery: the device's power switch, counters and current game (no to-do list any more)", () => {
  const r = cc.ccFind(retroHass("on"), "media_player.super_nintendo");
  assert.equal(r.platform, "retro");
  assert.equal(r.media, "media_player.super_nintendo");
  assert.equal(r.power, "switch.super_nintendo_power");
  assert.equal(r.games_count, "sensor.super_nintendo_games_count");
  assert.equal(r.finished_games, "sensor.super_nintendo_finished_games");
  assert.equal(r.collection, undefined);
  assert.equal(r.current_game, "select.super_nintendo_current_game");
  // Any entity of the device finds the console; a first switch stands in for the power one.
  const h = retroHass("on", { extra: [["switch.super_nintendo_other", "other", "off"]] });
  h.entities["switch.super_nintendo_power"].translation_key = "other_power";
  assert.equal(cc.ccFind(h, "sensor.super_nintendo_games_count").media, "media_player.super_nintendo");
  assert.equal(cc.ccFind(h, "media_player.super_nintendo").power, "switch.super_nintendo_power");
  // Without translation keys: by entity ID and name (the finished counter is not the games' one).
  const bare = cc.ccFind(retroHass("on", { key: false }), "media_player.super_nintendo");
  assert.equal(bare.games_count, "sensor.super_nintendo_games_count");
  assert.equal(bare.finished_games, "sensor.super_nintendo_finished_games");
  assert.equal(bare.collection, undefined);
  assert.equal(bare.current_game, "select.super_nintendo_current_game");
});

test("retro model: the device's model_id, else its model or name, else retro", () => {
  assert.equal(cc.ccModel("retro", "Super Nintendo", "snes"), "snes");
  assert.equal(cc.ccModel("retro", "Anything", "megadrive"), "megadrive");
  assert.equal(cc.ccModel("retro", "Super Nintendo"), "snes");
  assert.equal(cc.ccModel("retro", "Nintendo Entertainment System"), "nes");
  assert.equal(cc.ccModel("retro", "Game Boy Advance"), "gba");
  assert.equal(cc.ccModel("retro", "Game Boy", "unknown"), "gameboy");
  assert.equal(cc.ccModel("retro", "PlayStation 2"), "ps2");
  assert.equal(cc.ccModel("retro", "Sega Mega Drive"), "megadrive");
  assert.equal(cc.ccModel("retro", "Mystery box"), "retro");
  assert.equal(make("console-card", RETRO, retroHass("on", { kind: "gba", model: "Game Boy Advance" }))._items.model, "gba");
  assert.equal(make("console-card", RETRO, retroHass("on", { kind: "other", model: "Mystery" }))._items.model, "other");
});

test("retro off, on and playing: the state, the game, the tiles and the controls", () => {
  const off = make("console-card", RETRO, retroHass("off"));
  assert.equal(off._items.state, "standby");
  assert.match(off.shadowRoot.innerHTML, /Not playing/);
  assert.doesNotMatch(off.shadowRoot.innerHTML, /<animate/);
  assert.match(off.shadowRoot.innerHTML, /act-power[^>]*>.*Turn on/s);
  const on = make("console-card", RETRO, retroHass("on"));
  assert.equal(on._items.state, "online");
  assert.doesNotMatch(on.shadowRoot.innerHTML, /Home screen/);
  assert.match(on.shadowRoot.innerHTML, /act-power[^>]*>.*Turn off/s);
  const h = retroHass("playing");
  const card = make("console-card", RETRO, h);
  const m = card._items;
  assert.equal(m.state, "playing");
  assert.equal(m.title, "Super Mario World");
  assert.equal(m.platform, "retro");
  assert.equal([m.games, m.finished, m.year].join(), "6,2,1990");
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /Super Mario World/);
  assert.match(html, /ha-icon icon="mdi:controller-classic"/);
  assert.match(html, /<animate attributeName="x"/, "the gleam crosses the screen while playing");
  assert.match(html, /Games.*6/s);
  assert.match(html, /Finished.*2/s);
  assert.match(html, /Year.*1990/s);
  assert.doesNotMatch(html, /undefined/);
  click(card, ".act-power");
  assert.deepEqual(json(h.calls.at(-1)), ["switch", "turn_off", { entity_id: "switch.super_nintendo_power" }]);
  // No year without a hardware version.
  assert.doesNotMatch(make("console-card", RETRO, retroHass("on", { year: "" })).shadowRoot.innerHTML, /Year/);
});

// The collection: a card on a retro console, its games, and the helpers the tests below share.
const flush = () => new Promise((r) => setTimeout(r, 0));
const MEDIA = "media_player.super_nintendo";
const colCard = (state = "playing", opts = {}, config = RETRO) => make("console-card", config, retroHass(state, opts));
const rows = (card) => (card.shadowRoot.innerHTML.match(/class="cg-row"/g) || []).length;
const manage = (card) => click(card, ".cg-manage");
const chips = (card) => (card.shadowRoot.innerHTML.match(/class="chip cf"/g) || []).length;
const lastCall = (card) => json(card._hass.calls.at(-1).slice(0, 3));
const more = (n) => [...GAMES, ...Array.from({ length: n }, (_, i) => ({ uid: `x${i}`, title: `Extra ${i}`, tags: [] }))];
// Controls pressed, then the pending calls awaited.
const press = async (card, ...sels) => {
  for (const sel of sels) click(card, sel);
  await flush();
};
const typed = (card, sel, value) => {
  card._nodes[sel].value = value;
  card._nodes[sel].listeners.input?.();
};
const enter = (card, sel) => card._nodes[sel].listeners.keydown({ key: "Enter", preventDefault() {} });

test("retro collection: the filters, the games with their tags, the game being played marked", () => {
  const card = colCard();
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /<section class="col" aria-label="Collection">/);
  assert.equal(rows(card), 6);
  // All, then the tags in use: the fixed ones in order, then the free ones.
  // Each with its count; the first three show, More unfolds the others.
  assert.equal(chips(card), 4);
  assert.match(html, /class="chip cf" data-i="0"[^>]*aria-pressed="true">All <small>6<.*data-i="1"[^>]*>To play <small>1<.*>Playing <small>1<.*>Finished <small>2<.*class="chip cf-more"[^>]*aria-expanded="false">More</s);
  click(card, ".cf-more");
  assert.equal(chips(card), 9);
  assert.match(card.shadowRoot.innerHTML, />100% completed <.*>Favorite <.*>Boxed <.*>Loose <.*data-i="8"[^>]*>rpg <.*aria-expanded="true">Show fewer</s);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="chip cf"[^>]*>Dropped/, "a fixed tag no game has is no filter");
  // Two tags on a line, the others counted; the game being played does not repeat its tag.
  assert.match(html, /Chrono Trigger<\/span><span class="cgp">.*?Finished<.*?Boxed<.*?title="rpg">\+1<\/span>/);
  assert.doesNotMatch(html, /style="--t:#2f6fe0">Playing</);
  // A fixed tag has its colour and its text, a free one is shown as it is, on a neutral pill.
  assert.match(html, /<span class="gt" style="--t:#2ea043">Finished<\/span>/);
  // The mark is on the game being played alone.
  assert.equal((html.match(/class="cg cur"/g) || []).length, 1);
  assert.match(html, /class="cg cur"><button[^>]*><svg class="cgi".*?<\/svg><span class="cgt"[^>]*>Super Mario World<\/span><span class="cgn" role="img" aria-label="Current game"/);
  assert.doesNotMatch(html, /undefined|NaN/);
  // Nothing opened: no action, no confirmation.
  assert.doesNotMatch(html, /cg-ren|cg-del|cg-ft/);
});

test("retro collection: the playing game by the select when the media player has no source, titles escaped", () => {
  const h = retroHass("on", { games: [{ uid: "a", title: "<b>Zelda</b>", tags: ["<i>x</i>"] }, ...GAMES] });
  h.states["select.super_nintendo_current_game"] = st("select.super_nintendo_current_game", "Chrono Trigger", { options: [] });
  const html = make("console-card", RETRO, h).shadowRoot.innerHTML;
  assert.match(html, /class="cg cur"><button[^>]*><svg class="cgi".*?<\/svg><span class="cgt"[^>]*>Chrono Trigger</);
  assert.match(html, /&lt;b&gt;Zelda&lt;\/b&gt;/);
  assert.match(html, /<span class="gt free">&lt;i&gt;x&lt;\/i&gt;<\/span>/);
  assert.doesNotMatch(html, /<b>Zelda|<i>x/);
  // "none" is no game.
  h.states["select.super_nintendo_current_game"] = st("select.super_nintendo_current_game", "none", { options: [] });
  assert.doesNotMatch(make("console-card", RETRO, h).shadowRoot.innerHTML, /class="cg cur"/);
});

test("retro collection: an empty collection, no readable one, and the option that hides it", () => {
  const empty = colCard("on", { games: [] });
  assert.match(empty.shadowRoot.innerHTML, /class="coln">No games</);
  assert.doesNotMatch(empty.shadowRoot.innerHTML, /class="cg-add-in"/);
  manage(empty);
  assert.match(empty.shadowRoot.innerHTML, /class="cg-add-in"/);
  assert.equal(chips(empty), 0);
  // No `games` attribute (an older integration, a sensor unavailable): no section.
  assert.doesNotMatch(colCard("on", { games: null }).shadowRoot.innerHTML, /class="col"/);
  const h = retroHass("on");
  h.states["sensor.super_nintendo_games_count"] = st("sensor.super_nintendo_games_count", "unavailable");
  assert.doesNotMatch(make("console-card", RETRO, h).shadowRoot.innerHTML, /class="col"/);
  assert.doesNotMatch(colCard("playing", {}, { ...RETRO, show_collection: false }).shadowRoot.innerHTML, /class="col"/);
  // The controls hidden, or the console out of reach: the collection is only read, whatever was open.
  for (const [state, config] of [["playing", { ...RETRO, show_controls: false }], ["unavailable", RETRO]]) {
    const read = colCard(state, {}, config);
    read._col = { ...read._col, manage: true, open: "g1", ren: "g1" };
    read._sig = null;
    read._render();
    const html = read.shadowRoot.innerHTML;
    assert.match(html, /class="col"/);
    assert.equal(rows(read), 6);
    assert.doesNotMatch(html, /act-power|<input|<button class="cg-row|cg-manage"|cg-add"|cg-cur"|cg-ren|cg-del/, state);
    // The filters still work.
    click(read, '.cf[data-i="3"]');
    assert.equal(rows(read), 2);
  }
});

test("retro collection: the filter by tag, back to all, and a tag that disappears", () => {
  const card = colCard();
  const names = () => [...card.shadowRoot.innerHTML.matchAll(/class="cgt"[^>]*>([^<]*)</g)].map((x) => x[1]);
  click(card, '.cf[data-i="3"]');
  assert.deepEqual(names(), ["Chrono Trigger", "Zelda: A Link to the Past"]);
  assert.match(card.shadowRoot.innerHTML, /data-i="3"[^>]*aria-pressed="true">Finished </);
  assert.match(card.shadowRoot.innerHTML, /data-i="0"[^>]*aria-pressed="false">All </);
  click(card, ".cf-more");
  click(card, '.cf[data-i="8"]');
  assert.deepEqual(names(), ["Chrono Trigger"]);
  // Folded again, the filter chosen stays.
  click(card, ".cf-more");
  assert.match(card.shadowRoot.innerHTML, /data-i="8"[^>]*aria-pressed="true">rpg </);
  click(card, ".cf-more");
  click(card, '.cf[data-i="0"]');
  assert.equal(names().length, 6);
  // The filter's tag gone from every game: no filter.
  click(card, '.cf[data-i="8"]');
  card.hass = retroHass("playing", { games: GAMES.map((g) => ({ ...g, tags: g.tags.filter((t) => t !== "rpg") })) });
  assert.equal(names().length, 6);
  assert.match(card.shadowRoot.innerHTML, /data-i="0"[^>]*aria-pressed="true">All </);
});

test("retro collection: six games, then Show all (and fewer)", () => {
  assert.doesNotMatch(colCard("playing", { games: more(0) }).shadowRoot.innerHTML, /class="chip cg-all"/);
  const card = colCard("playing", { games: more(4) });
  assert.equal(rows(card), 6);
  assert.match(card.shadowRoot.innerHTML, /class="chip cg-all" data-k="cg-all">Show all \(10\)</);
  click(card, ".cg-all");
  assert.equal(rows(card), 10);
  assert.match(card.shadowRoot.innerHTML, /cg-all" data-k="cg-all">Show fewer</);
  click(card, ".cg-all");
  assert.equal(rows(card), 6);
  // The limit counts the games the filter keeps.
  const tagged = colCard("playing", { games: more(4).map((g, i) => (i < 9 ? { ...g, tags: ["rpg"] } : g)) });
  click(tagged, '.cf[data-i="1"]');
  assert.equal(rows(tagged), 6);
  assert.match(tagged.shadowRoot.innerHTML, /Show all \(9\)/);
});

test("retro collection: a game added, by the button and by Enter; an empty title sends nothing", async () => {
  const card = colCard();
  manage(card);
  typed(card, ".cg-add-in", "   ");
  await press(card, ".cg-add");
  assert.equal(card._hass.calls.length, 0);
  typed(card, ".cg-add-in", "  Super Metroid 2 ");
  await press(card, ".cg-add");
  assert.deepEqual(lastCall(card), ["retro_consoles", "add_game", { entity_id: MEDIA, title: "Super Metroid 2" }]);
  typed(card, ".cg-add-in", "F-Zero X");
  enter(card, ".cg-add-in");
  await flush();
  assert.deepEqual(lastCall(card), ["retro_consoles", "add_game", { entity_id: MEDIA, title: "F-Zero X" }]);
  // What is typed survives a redraw (a playing console redraws every minute); once added, the field is empty.
  typed(card, ".cg-add-in", "Draft");
  card._sig = null;
  card._render();
  assert.match(card.shadowRoot.innerHTML, /class="cg-add-in"[^>]*value="Draft"/);
  await press(card, ".cg-add");
  assert.equal(card._nodes[".cg-add-in"].value, "");
  card._sig = null;
  card._render();
  assert.match(card.shadowRoot.innerHTML, /class="cg-add-in"[^>]*value=""/);
});

test("retro collection: a game's tags, fixed ones toggled, a free one added and removed", async () => {
  const card = colCard();
  manage(card);
  click(card, '.cg-row[data-i="1"]');
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /class="cg open"><button[^>]*aria-expanded="true"/);
  assert.equal((html.match(/class="chip cg-ft"/g) || []).length, 8);
  assert.match(html, /cg-ft" data-i="2" data-k="cg-ft2" aria-pressed="true">Finished</);
  assert.match(html, /cg-ft" data-i="0" data-k="cg-ft0" aria-pressed="false">To play</);
  await press(card, '.cg-ft[data-i="0"]');
  assert.deepEqual(lastCall(card), ["retro_consoles", "add_tag", { entity_id: MEDIA, game: "g2", tag: "todo" }]);
  await press(card, '.cg-ft[data-i="2"]');
  assert.deepEqual(lastCall(card), ["retro_consoles", "remove_tag", { entity_id: MEDIA, game: "g2", tag: "finished" }]);
  await press(card, '.cg-rt[data-i="0"]');
  assert.deepEqual(lastCall(card), ["retro_consoles", "remove_tag", { entity_id: MEDIA, game: "g2", tag: "rpg" }]);
  const n = card._hass.calls.length;
  typed(card, ".cg-tag-in", "  ");
  await press(card, ".cg-tag-add");
  assert.equal(card._hass.calls.length, n);
  typed(card, ".cg-tag-in", " 16-bit ");
  await press(card, ".cg-tag-add");
  assert.deepEqual(lastCall(card), ["retro_consoles", "add_tag", { entity_id: MEDIA, game: "g2", tag: "16-bit" }]);
  typed(card, ".cg-tag-in", "jrpg");
  enter(card, ".cg-tag-in");
  await flush();
  assert.deepEqual(lastCall(card), ["retro_consoles", "add_tag", { entity_id: MEDIA, game: "g2", tag: "jrpg" }]);
  // The same row again closes it.
  click(card, '.cg-row[data-i="1"]');
  assert.doesNotMatch(card.shadowRoot.innerHTML, /cg-ft/);
});

test("retro collection: a game made the current one (select_source), and stopped (media_stop)", async () => {
  const card = colCard();
  click(card, '.cg-row[data-i="1"]');
  // Without *Manage*, a tap offers to play the game, nothing that changes the collection.
  assert.doesNotMatch(card.shadowRoot.innerHTML, /cg-ft|cg-ren|cg-del|<input/);
  assert.match(card.shadowRoot.innerHTML, /cg-cur" data-k="cg-cur">.*<span>Set as current game</s);
  await press(card, ".cg-cur");
  assert.deepEqual(lastCall(card), ["media_player", "select_source", { entity_id: MEDIA, source: "Chrono Trigger" }]);
  // The game being played offers to stop.
  click(card, '.cg-row[data-i="1"]');
  click(card, '.cg-row[data-i="0"]');
  assert.match(card.shadowRoot.innerHTML, /cg-cur" data-k="cg-cur">.*<span>Stop</s);
  await press(card, ".cg-cur");
  assert.deepEqual(lastCall(card), ["media_player", "media_stop", { entity_id: MEDIA }]);
});

test("retro collection: a game renamed, in line", async () => {
  const card = colCard();
  manage(card);
  click(card, '.cg-row[data-i="1"]');
  click(card, ".cg-ren");
  assert.match(card.shadowRoot.innerHTML, /class="cg-ren-in"[^>]*value="Chrono Trigger"/);
  const n = card._hass.calls.length;
  // Unchanged: nothing sent, the field closes.
  await press(card, ".cg-ren-ok");
  assert.equal(card._hass.calls.length, n);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /cg-ren-in/);
  click(card, ".cg-ren");
  typed(card, ".cg-ren-in", " Chrono Cross ");
  await press(card, ".cg-ren-ok");
  assert.deepEqual(lastCall(card), ["retro_consoles", "rename_game", { entity_id: MEDIA, game: "g2", title: "Chrono Cross" }]);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /cg-ren-in/);
  // Cancel, and Escape.
  click(card, ".cg-ren");
  click(card, ".cg-ren-no");
  assert.doesNotMatch(card.shadowRoot.innerHTML, /cg-ren-in/);
  click(card, ".cg-ren");
  card._nodes[".cg-ren-in"].listeners.keydown({ key: "Escape" });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /cg-ren-in/);
  assert.equal(card._hass.calls.length, n + 1);
});

test("retro collection: a game deleted only after the in-line confirmation, no browser dialog", async () => {
  const card = colCard();
  manage(card);
  click(card, '.cg-row[data-i="2"]');
  const n = card._hass.calls.length;
  click(card, ".cg-del");
  assert.match(card.shadowRoot.innerHTML, /class="cgq">Delete F-Zero\?<\/span>.*cg-yes.*Confirm.*cg-no.*Cancel/s);
  assert.equal(card._hass.calls.length, n, "nothing is sent before the confirmation");
  click(card, ".cg-no");
  assert.doesNotMatch(card.shadowRoot.innerHTML, /cg-yes/);
  assert.equal(card._hass.calls.length, n);
  click(card, ".cg-del");
  await press(card, ".cg-yes");
  assert.deepEqual(lastCall(card), ["retro_consoles", "remove_game", { entity_id: MEDIA, game: "g3" }]);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /cg-yes/);
  assert.doesNotMatch(consoleCardSource, /\b(confirm|alert|prompt)\(/);
});

test("retro collection: a refused call shows a short error in the card, the next one clears it", async () => {
  const card = colCard();
  manage(card);
  const h = card._hass;
  const answer = (fn) => {
    h.callService = (...a) => {
      h.calls.push(a);
      return fn();
    };
  };
  answer(() => Promise.reject(new Error("Game not found")));
  typed(card, ".cg-add-in", "Zelda");
  await press(card, ".cg-add");
  assert.match(card.shadowRoot.innerHTML, /<div class="cge" role="alert">Game not found<\/div>/);
  assert.match(card.shadowRoot.innerHTML, /class="cg-add-in"[^>]*value="Zelda"/, "what was typed stays");
  answer(() => Promise.reject(new Error("x".repeat(300))));
  await press(card, ".cg-add");
  assert.ok(card._col.err.length <= 90);
  answer(() => Promise.reject({}));
  await press(card, ".cg-add");
  assert.match(card.shadowRoot.innerHTML, /role="alert">Action failed</);
  answer(() => {
    throw new Error("Synchronous failure");
  });
  await press(card, ".cg-add");
  assert.match(card.shadowRoot.innerHTML, /role="alert">Synchronous failure</);
  answer(() => undefined);
  await press(card, ".cg-add");
  assert.doesNotMatch(card.shadowRoot.innerHTML, /role="alert"/);
});

test("retro collection: the texts follow the language, both editors offer the option", () => {
  const html = colCard("playing", {}, { ...RETRO, language: "fr" }).shadowRoot.innerHTML;
  assert.match(html, /aria-label="Collection"/);
  assert.match(html, />Tous <.*>À jouer <.*>En cours <.*>Terminé <.*>Plus<.*>Complété à 100 %</s);
  assert.match(html, /<span>Gérer<\/span>/);
  assert.match(html, /aria-label="Jeu en cours"/);
  for (const tag of ["console-card-editor", "console-mini-card-editor"]) {
    const ed = new (cc.customElements.get(tag))();
    ed.appendChild = () => {};
    ed.setConfig({ type: "custom:console-card", ...RETRO });
    ed.hass = retroHass("on");
    assert.ok(ed._form.schema.some((f) => f.name === "show_collection"), tag);
    assert.equal(ed._form.computeLabel({ name: "show_collection" }), "Collection");
  }
});

test("retro: today's play time from the history, as for PlayStation and Xbox", async () => {
  const asked = [];
  const h = retroHass("on");
  h.callWS = async (msg) => {
    asked.push(msg);
    return { "media_player.super_nintendo": [{ s: "playing", lu: Date.now() / 1000 - 1800 }, { s: "on", lu: Date.now() / 1000 - 600 }] };
  };
  const card = make("console-card", RETRO, h);
  assert.deepEqual(json(asked[0].entity_ids), ["media_player.super_nintendo"]);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(Math.abs(card._items.playTime - Math.min(20, Math.max(0, sinceMidnight() - 10))) < 1);
  assert.match(card.shadowRoot.innerHTML, /Played today/);
});

test("retro: the illustration draws a console by kind, a handheld for the portable kinds", () => {
  const room = (kind) => make("console-card", RETRO, retroHass("on", { kind, model: kind })).shadowRoot.innerHTML;
  for (const kind of ["nes", "snes", "n64", "gamecube", "megadrive", "saturn", "ps1", "ps2", "pcengine", "neogeo", "atari2600", "gameboy", "gba", "ds", "psp", "gamegear", "other", "retro"]) {
    const html = room(kind);
    assert.match(html, /<svg class="room"/, kind);
    assert.doesNotMatch(html, /NaN|undefined/, kind);
  }
  // One drawing each; a handheld has cartridges beside it, not a controller.
  const drawn = (kind) => room(kind).match(/<g transform="translate\(\d+ 66\) scale.*?<\/g>/s)[0];
  assert.equal(new Set(["nes", "snes", "n64", "gamecube", "mastersystem", "megadrive", "saturn", "dreamcast", "ps1", "ps2", "pcengine", "neogeo", "atari2600", "gameboy", "gba", "ds", "psp", "gamegear", "other"].map(drawn)).size, 19);
  assert.match(room("snes"), /translate\(181 65\)/);
  assert.doesNotMatch(room("gba"), /translate\(181 65\)/);
});

test("PlayStation, Xbox and Switch are unchanged beside a retro console", () => {
  const h = retroHass("playing");
  assert.equal(cc.ccPlatformOf(h, "media_player.playstation_5"), "playstation");
  assert.equal(cc.ccPlatformOf(h, "media_player.xbox_series_x"), "xbox");
  assert.equal(cc.ccPlatformOf(h, "sensor.kids_switch_used_screen_time"), "switch");
  assert.equal(cc.ccFind(h, "media_player.playstation_5").power, "switch.ps5_power");
  assert.equal(cc.ccFind(h, "media_player.xbox_series_x").power, "remote.xbox_series_x");
  assert.equal(cc.ccFind(h, "sensor.kids_switch_used_screen_time").time_remaining, "sensor.kids_switch_time_remaining");
  assert.equal(cc.ccFindKey(h, "media_player.super_nintendo").startsWith("retro"), true);
  assert.equal(make("console-card", PS, h)._items.model, "ps5");
  assert.equal(make("console-card", XBOX, h)._items.model, "xsx");
  assert.match(make("console-card", PS, h).shadowRoot.innerHTML, /Trophy level/);
  assert.doesNotMatch(make("console-card", PS, h).shadowRoot.innerHTML, /Games/);
  assert.match(make("console-card", NS, h).shadowRoot.innerHTML, /Screen time today/);
  // No collection beside a PlayStation, an Xbox or a Switch, whatever the option.
  for (const config of [PS, XBOX, NS]) {
    const html = make("console-card", { ...config, show_collection: true }, h).shadowRoot.innerHTML;
    assert.doesNotMatch(html, /class="col"|cg-add|Collection/, config.entity);
  }
  assert.equal(make("console-card", PS, h)._items.collection, null);
});

test("retro collection: a refusal is shown in the card alone, a tag is as long as the integration keeps it", async () => {
  const card = colCard();
  manage(card);
  click(card, '.cg-row[data-i="1"]');
  assert.match(card.shadowRoot.innerHTML, /class="cg-tag-in"[^>]*maxlength="32"/);
  let args;
  card._hass.callService = async (...a) => {
    args = a;
  };
  await press(card, '.cg-ft[data-i="0"]');
  // The fifth argument turns Home Assistant's own notification off.
  assert.equal(args[4], false);
});

test("a redraw keeps the text field being typed in, with its caret", () => {
  const card = colCard();
  manage(card);
  let range;
  let focused = 0;
  card.shadowRoot.activeElement = { localName: "input", dataset: { k: "cg-add-in" }, selectionStart: 2, selectionEnd: 4, selectionDirection: "forward" };
  const query = card.shadowRoot.querySelector;
  card.shadowRoot.querySelector = (sel) => (sel === '[data-k="cg-add-in"]' ? { focus: () => focused++, setSelectionRange: (...a) => (range = a) } : query.call(card.shadowRoot, sel));
  card._byPointer = true;
  card._sig = null;
  card._render();
  assert.equal(focused, 1);
  assert.deepEqual(range, [2, 4, "forward"]);
});

test("retro: the editor texts name the retro consoles, in every language", () => {
  for (const [lang, table] of Object.entries(json(cc.CC_I18N))) {
    for (const key of ["ed_entity_helper", "no_console"]) assert.match(table[key], /Retro Consoles/, `${lang}.${key}`);
  }
  assert.equal(cc.CC_I18N.en.no_console, "No game console found. A retro console can be added with the Retro Consoles integration.");
  assert.equal(cc.CC_I18N.fr.no_console, "Aucune console de jeu trouvée. Une console rétro peut être ajoutée avec l'intégration Retro Consoles.");
  // The power switch and the play time are found, or counted, for a retro console too: the helpers say so.
  assert.match(cc.CC_I18N.en.ed_power_helper, /retro console's switch is found on its own/);
  assert.match(cc.CC_I18N.en.ed_play_time_helper, /counted from the history \(PlayStation, Xbox, retro console\)/);
  assert.match(cc.CC_I18N.fr.ed_power_helper, /console rétro est trouvé tout seul/);
});

const withRemote = (remote, opts = {}) => makeHass({ mqtt: false, remote, ...opts });

test("PS5 Remote Play: found beside the PSN console, or alone; not for a PS4, by name among several", () => {
  const h = withRemote("on");
  const found = cc.ccFind(h, "media_player.playstation_5");
  assert.equal(found.power_state, "switch.ps5");
  assert.equal(found.power, "switch.ps5", "it turns the console on and off");
  assert.equal(cc.ccFind(withRemote("on", { mqtt: true }), "media_player.playstation_5").power, "switch.ps5_power", "PS5-MQTT keeps the power button");
  const alone = withRemote("on", { psn: false });
  assert.ok(cc.ccConsoles(alone).includes("switch.ps5"));
  assert.ok(!cc.ccConsoles(h).includes("switch.ps5"));
  assert.equal(make("console-card", { entity: "switch.ps5" }, alone)._items.state, "online");
  const ps4 = { ...h, devices: { ...h.devices, ps5: { name: "PlayStation 4", model: "PlayStation 4" } } };
  assert.equal(cc.ccFind(ps4, "media_player.playstation_5").power_state, undefined);
  const two = {
    ...h,
    entities: { ...h.entities, "switch.den": { entity_id: "switch.den", device_id: "den", platform: "ps5_remoteplay" } },
    states: { ...h.states, "switch.den": st("switch.den", "off") },
    devices: { ...h.devices, den: { name: "PlayStation 5", model: "PlayStation 5" } },
  };
  assert.equal(cc.ccFind(two, "media_player.playstation_5").power_state, "switch.den");
});

test("the real state wins over the account's: on without a game, off despite one, no answer", () => {
  const card = (remote, ps, config = {}) => make("console-card", { ...PS, ...config }, withRemote(remote, { ps }));
  const on = card("on", "off");
  assert.equal(on._items.state, "online");
  assert.match(on.shadowRoot.innerHTML, /Console on.*For 35 min/s);
  assert.doesNotMatch(on.shadowRoot.innerHTML, /Home screen|>Online</);
  assert.equal(card("on", "playing")._items.state, "playing");
  const off = card("off", "playing");
  assert.equal(off._items.state, "standby");
  assert.equal(off._items.title, null, "a game the account still reports is not shown");
  assert.equal(card("unavailable", "on")._items.state, "offline");
  assert.equal(card("unavailable", "playing")._items.state, "playing");
  // Any entity as the real state; without one, nothing changes.
  const h = makeHass({ ps: "on" });
  h.states["sensor.console"] = st("sensor.console", "rest");
  assert.equal(make("console-card", { ...PS, power_state: "sensor.console" }, h)._items.state, "standby");
  assert.doesNotMatch(make("console-card", PS, h).shadowRoot.innerHTML, /class="on7"/);
  assert.match(make("console-mini-card", PS, withRemote("on", { ps: "off" })).shadowRoot.innerHTML, /For 35 min/);
});

test("time on: by day, a restart within the session, a day without data, no game time", async () => {
  const D = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime();
  const row = (s, t) => ({ s, lu: t / 1000 });
  const days = [10, 11, 12, 13, 14, 15, 16].map((d) => D(d));
  const rows = [
    row("off", D(11)), row("on", D(11, 23)), row("off", D(12, 1)),
    row("unavailable", D(13)), row("off", D(14)),
    row("on", D(16, 18)), row("unavailable", D(16, 19)), row("on", D(16, 19, 5)),
  ];
  const log = cc.ccPowerLog(rows, days, D(16, 20));
  assert.deepEqual(json(log.days), [null, 60, 60, null, 0, 0, 120], "midnight splits a session; no record or no answer: no data");
  assert.equal(log.week, 240);
  assert.equal(log.since, D(16, 18), "the restart does not cut the session");
  const cut = cc.ccPowerLog([row("on", D(16, 10)), row("unavailable", D(16, 11)), row("on", D(16, 13))], days, D(16, 14));
  assert.equal(cut.today, 120, "a long silence is not time on");
  assert.equal(cut.since, D(16, 13));
  assert.deepEqual(json(cc.ccPowerLog([], days, D(16, 20))), { days: [null, null, null, null, null, null, null], today: null, week: null, since: null });

  const asked = [];
  const h = withRemote("on", { ps: "off" });
  h.callWS = async (msg) => (asked.push(msg), h.__history);
  const card = make("console-card", PS, h);
  const week = asked.find((m) => m.entity_ids.includes("switch.ps5"));
  assert.deepEqual(json(week.entity_ids), ["switch.ps5"]);
  await new Promise((r) => setTimeout(r, 0));
  const html = card.shadowRoot.innerHTML;
  assert.equal(html.match(/class="ob[ "]/g).length, 7);
  assert.match(html, /Session/);
  assert.ok(!asked.some((m) => m !== week && m.entity_ids.includes("switch.ps5")), "time on is not play time");
  const n = asked.length;
  card.hass = h;
  assert.equal(asked.length, n, "not asked again on each update");
  assert.doesNotMatch(make("console-card", { ...PS, show_power_history: false }, h).shadowRoot.innerHTML, /class="on7"/);
  // A history that says nothing: seven dashed days, not seven days at zero.
  const empty = make("console-card", PS, { ...h, callWS: async () => ({}) });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(empty.shadowRoot.innerHTML.match(/class="ob nd/g).length, 7);
  // Never a call that could wake the console.
  assert.equal(h.calls.length, 0);
});

test("several accounts: the one playing is shown, the console keeps its name, both count", () => {
  const h = withRemote("on", { ps: "off" });
  h.entities["media_player.second"] = { entity_id: "media_player.second", device_id: "ps5b", platform: "playstation_network" };
  h.states["media_player.second"] = st("media_player.second", "playing", { media_title: "Moon Quest" });
  h.devices = { ...h.devices, ps5b: { name: "Second PS5", model: "PlayStation 5", via_device_id: "psn2" }, psn2: { name: "Guest" } };
  const asked = [];
  h.callWS = async (m) => (asked.push(m), {});
  const card = make("console-card", { ...PS, accounts: ["media_player.second"] }, h);
  assert.equal(card._items.title, "Moon Quest");
  assert.equal(card._items.name, "PlayStation 5");
  assert.match(card.shadowRoot.innerHTML, /Guest/);
  assert.ok(asked.some((m) => ["media_player.playstation_5", "media_player.second"].every((e) => m.entity_ids.includes(e))));
});
