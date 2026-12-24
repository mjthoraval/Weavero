// The switch-gating census (DEC-42): every entry of the per-window wiring tables
// (window-wiring.ts WV_MAIN_WIRES / WV_READER_WIRES), the feature(s) the registry
// (src/features.ts) says it belongs to, and that feature's own switch (its `master`,
// or the master of the feature it is `partOf`), with whether the entry already
// carries a `gate`.
//
//   node --import tsx scripts/gating-census.mjs [--md]
//
// Read only: prints a summary, or (--md) a markdown table.

import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const url = (p) => pathToFileURL(join(ROOT, p)).href;

const g = globalThis;
const had = { Zotero: "Zotero" in g, Services: "Services" in g };
if (!had.Zotero) g.Zotero = {};
if (!had.Services) g.Services = {};
let wiring, registry;
try {
  wiring = await import(url("src/modules/window-wiring.ts"));
  registry = await import(url("src/features.ts"));
} finally {
  if (!had.Zotero) delete g.Zotero;
  if (!had.Services) delete g.Services;
}

const feats = registry.WV_FEATURES;
const byId = new Map(feats.map((f) => [f.id, f]));
/** The switch that turns feature `f` off: its master, else its partOf's, transitively. */
function switchOf(f, seen = new Set()) {
  if (!f || seen.has(f.id)) return null;
  seen.add(f.id);
  if (f.master) return f.master;
  if (f.partOf) return switchOf(byId.get(f.partOf), seen);
  return null;
}

const rows = [];
const add = (table, e, key) => {
  const owners = feats.filter((f) => (f.wiring || []).includes(key));
  const sw = [...new Set(owners.map((f) => switchOf(f)).filter(Boolean))];
  rows.push({
    table, id: e.id, key,
    on: Array.isArray(e.on) ? e.on.join("+") : e.on,
    undo: e.unwire ? (e.unwire === "auto" ? "auto" : "own") : (e.diesWithWindow ? "dies" : "-"),
    features: owners.map((f) => f.id),
    noSwitch: owners.filter((f) => !switchOf(f)).map((f) => f.id + (f.noSwitch ? ": " + f.noSwitch : "")),
    switches: sw,
    gate: e.gate ? (Array.isArray(e.gate) ? e.gate.join("|") : e.gate) : "",
  });
};
for (const e of wiring.WV_MAIN_WIRES) add("main", e, e.id);
for (const e of wiring.WV_READER_WIRES) add("reader", e, "reader:" + e.id);

const md = process.argv.includes("--md");
if (md) {
  console.log("| # | table | entry | on | undo | feature(s) | switch | gate |");
  console.log("|---|---|---|---|---|---|---|---|");
  rows.forEach((r, i) => console.log(`| ${i + 1} | ${r.table} | ${r.id} | ${r.on} | ${r.undo} | ${r.features.join(", ") || "(none)"} | ${r.switches.join(", ") || "-"} | ${r.gate || "-"} |`));
}
else {
  const n = (f) => rows.filter(f).length;
  console.log(`main entries: ${n((r) => r.table === "main")}, reader entries: ${n((r) => r.table === "reader")}, total ${rows.length}`);
  console.log(`claimed by no feature: ${n((r) => !r.features.length)}`);
  console.log(`with a feature switch: ${n((r) => r.switches.length)} (one switch: ${n((r) => r.switches.length === 1)}, several: ${n((r) => r.switches.length > 1)})`);
  console.log(`feature without a switch: ${n((r) => r.features.length && !r.switches.length)}`);
  console.log(`gated: ${n((r) => r.gate)}`);
  console.log(`undo declared: auto ${n((r) => r.undo === "auto")}, own ${n((r) => r.undo === "own")}, dies ${n((r) => r.undo === "dies")}, none ${n((r) => r.undo === "-")}`);
  for (const r of rows) console.log([r.table, r.id, r.on, r.undo, r.features.join(",") || "-", r.switches.join(",") || "-", r.gate || "-"].join("\t"));
}
