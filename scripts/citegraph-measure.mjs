// Citation Graph, phase P0's measure (plan work/citation-graph-plan-2026-12-11.md §7):
// build the graph of a REAL library, read only, from a COPY of its Zotero data folder,
// and print its size (papers, links, missing papers, clusters, years) and the cost of
// each step (time, memory). The plan's limits (the ~2,000-node cap, the missing-paper
// threshold, VOSviewer-style thresholds before drawing) are sized from these figures.
//
//   node --import tsx scripts/citegraph-measure.mjs <copy of the data folder> [options]
//
//   --sqlite <file>     the database to read (default: <folder>/zotero.sqlite, else
//                       <folder>/zotero.sqlite.bak -- Zotero's own backup)
//   --store <folder>    the Cited by store (default: <folder>/weavero/cited-by)
//   --libs user|all|<id,id>   the scope's libraries (default: user = My Library)
//   --collection <id>   the scope: that collection and its subcollections (D1)
//   --min <n>           the missing-paper threshold (default 2, D3)
//   --cap <n>           the drawing cap (default 2000)
//   --out <file.json>   also write the report there
//   --export <dir>      also write graph.graphml, nodes.csv, edges.csv, missing.ris
//                       there: THEY HOLD THE LIBRARY'S TITLES -- keep them private
//
// What it reads, the way Weavero reads it: the regular items of every user and group
// library out of the trash, with the fields and the first creator the References index
// takes (refs.ts _wvRefsRead) put through the index itself (ref-match.ts), so that a
// work's DOIs, compact title, first author and year are Weavero's; the Cited by store
// (weavero/cited-by/shard-NN.json, wvCbShardLoad) and each PDF's entries file
// (cited-by/entries/NN/<attachment>.jsonlz4) for the entries' keys.
//
// Needs Node with node:sqlite (run here with Node 24.16.0).
//
// Read only: the database is opened read-only and immutable (node:sqlite), nothing is
// written in the folder, and the script refuses a database whose journal or
// write-ahead log is not empty (open, or copied while Zotero ran): copy the folder
// with Zotero closed first. The report holds counts
// and times only -- no title, no name, no id.

import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { mozlz4Decode } from "./citegraph-lz4.mjs";
import { wvRefIndexNew, wvRefIndexPut, wvRefIndexGet } from "../src/lib/ref-match.ts";
import { wvCbIndexNew, wvCbShardLoad } from "../src/lib/ref-citedby.ts";
import { wvCgBuild, wvCgStats, wvCgClusters, wvCgTimeLayout, wvCgBubbles, wvCgAdjacency } from "../src/lib/citegraph-build.ts";
import { wvCgGraphML, wvCgCsv, wvCgRis } from "../src/lib/citegraph-export.ts";

// cited-by.ts CB_SHARDS, CB_STORE_V, CB_ENT_DIRS, CB_ENT_V (module constants, not exported).
const CB_SHARDS = 32, CB_STORE_V = 2, CB_ENT_DIRS = 64, CB_ENT_V = 1;
// refs.ts DOC_TYPES and Zotero.Attachments.LINK_MODE_LINKED_URL.
const DOC_TYPES = ["application/pdf", "application/epub+zip"], LINKED_URL = 3;

function args(argv) {
    const o = { dir: "", sqlite: "", store: "", libs: "user", collection: 0, min: 2, cap: 2000, out: "", exp: "" };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        const v = () => { if (i + 1 >= argv.length) throw new Error(a + " needs a value"); return argv[++i]; };
        if (a === "--sqlite") o.sqlite = v();
        else if (a === "--store") o.store = v();
        else if (a === "--libs") o.libs = v();
        else if (a === "--collection") o.collection = Number(v());
        else if (a === "--min") o.min = Number(v());
        else if (a === "--cap") o.cap = Number(v());
        else if (a === "--out") o.out = v();
        else if (a === "--export") o.exp = v();
        else if (a.startsWith("--")) throw new Error("unknown option " + a);
        else o.dir = a;
    }
    if (!o.dir) throw new Error("usage: node --import tsx scripts/citegraph-measure.mjs <copy of a Zotero data folder> [--sqlite f] [--store dir] [--libs user|all|1,2] [--collection id] [--min n] [--cap n] [--out f.json] [--export dir]");
    return o;
}

const mb = (b) => Math.round(b / 1048576 * 10) / 10;
function mem() {
    const m = process.memoryUsage();
    return { rssMB: mb(m.rss), heapMB: mb(m.heapUsed) };
}

/** The steps' times and memory, in order. */
const steps = [];
let t0 = performance.now();
function step(name, extra) {
    const t = performance.now();
    steps.push({ step: name, ms: Math.round((t - t0) * 10) / 10, ...mem(), ...(extra || {}) });
    t0 = performance.now();
}

/** The database's field ids for `name` (and the type-specific fields mapped to it when
 *  `base`), as refs.ts take() asks Zotero.ItemFields. */
function fieldIds(db, name, base) {
    const fields = hasTable(db, "fieldsCombined") ? "fieldsCombined" : "fields";
    const maps = hasTable(db, "baseFieldMappingsCombined") ? "baseFieldMappingsCombined" : "baseFieldMappings";
    const ids = db.prepare("SELECT fieldID FROM " + fields + " WHERE fieldName = ?").all(name).map((r) => Number(r.fieldID));
    if (base && ids.length) for (const r of db.prepare("SELECT fieldID FROM " + maps + " WHERE baseFieldID = ?").all(ids[0])) ids.push(Number(r.fieldID));
    return ids;
}
function hasTable(db, t) {
    return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
}

function readLibrary(db) {
    const types = hasTable(db, "itemTypesCombined") ? "itemTypesCombined" : "itemTypes";
    const typeName = new Map(db.prepare("SELECT itemTypeID, typeName FROM " + types).all().map((r) => [Number(r.itemTypeID), String(r.typeName)]));
    const skip = [...typeName].filter(([, n]) => n === "note" || n === "attachment" || n === "annotation").map(([id]) => id);
    const fieldOf = new Map();
    const take = (name, base) => { for (const id of fieldIds(db, name, base)) fieldOf.set(id, name); };
    take("title", true); take("DOI", false); take("url", false); take("extra", false);
    take("date", true); take("volume", true); take("pages", true); take("originalDate", false);
    take("archiveID", false); take("publicationTitle", true); take("journalAbbreviation", false); take("issue", false);
    const libs = "i.libraryID IN (SELECT libraryID FROM libraries WHERE type IN ('user', 'group'))";
    const notDeleted = "i.itemID NOT IN (SELECT itemID FROM deletedItems)";
    const recs = new Map();
    const fids = [...fieldOf.keys()];
    const q = "SELECT i.itemID, i.libraryID, d.fieldID, v.value, i.itemTypeID FROM items i"
        + " JOIN itemData d ON d.itemID = i.itemID JOIN itemDataValues v ON v.valueID = d.valueID"
        + " WHERE " + libs + " AND " + notDeleted
        + (skip.length ? " AND i.itemTypeID NOT IN (" + skip.map(() => "?").join(",") + ")" : "")
        + " AND d.fieldID IN (" + fids.map(() => "?").join(",") + ")";
    for (const row of db.prepare(q).iterate(...skip, ...fids)) {
        const id = Number(row.itemID);
        let r = recs.get(id);
        if (!r) { r = { id, lib: Number(row.libraryID), itemType: typeName.get(Number(row.itemTypeID)) || "" }; recs.set(id, r); }
        const name = fieldOf.get(Number(row.fieldID));
        if (name && r[name] === undefined) r[name] = String(row.value == null ? "" : row.value);
    }
    // Regular items with no field at all (no title, nothing) are not in the index either.
    const creators = new Map();
    for (const row of db.prepare("SELECT ic.itemID, ic.orderIndex, c.lastName, c.firstName FROM itemCreators ic"
        + " JOIN creators c ON c.creatorID = ic.creatorID JOIN items i ON i.itemID = ic.itemID WHERE " + libs
        + " ORDER BY ic.itemID, ic.orderIndex").iterate()) {
        const id = Number(row.itemID);
        const r = recs.get(id);
        if (!r) continue;
        const name = String(row.lastName || row.firstName || "");
        if (Number(row.orderIndex) === 0) r.first = name;
        let a = creators.get(id);
        if (!a) creators.set(id, a = []);
        a.push(name);
    }
    const parentOf = new Map();
    for (const row of db.prepare("SELECT a.parentItemID, a.itemID FROM itemAttachments a JOIN items i ON i.itemID = a.itemID"
        + " WHERE a.parentItemID IS NOT NULL AND a.linkMode != ? AND a.contentType IN (" + DOC_TYPES.map(() => "?").join(",") + ")"
        + " AND " + libs + " AND " + notDeleted).iterate(LINKED_URL, ...DOC_TYPES)) {
        const p = Number(row.parentItemID);
        parentOf.set(Number(row.itemID), p);
        const r = recs.get(p);
        if (r) r.pdf = true;
    }
    const colls = new Map();
    for (const row of db.prepare("SELECT ci.collectionID, ci.itemID FROM collectionItems ci"
        + " WHERE ci.collectionID NOT IN (SELECT collectionID FROM deletedCollections)").iterate()) {
        const id = Number(row.itemID);
        let a = colls.get(id);
        if (!a) colls.set(id, a = []);
        a.push(Number(row.collectionID));
    }
    const userLibs = db.prepare("SELECT libraryID FROM libraries WHERE type = 'user'").all().map((r) => Number(r.libraryID));
    const groupLibs = db.prepare("SELECT libraryID FROM libraries WHERE type = 'group'").all().map((r) => Number(r.libraryID));
    return { recs, creators, colls, parentOf, userLibs, groupLibs };
}

/** A collection and its subcollections' item ids. */
function collectionScope(db, root) {
    const kids = new Map();
    for (const r of db.prepare("SELECT collectionID, parentCollectionID FROM collections").all()) {
        const p = Number(r.parentCollectionID) || 0;
        let a = kids.get(p);
        if (!a) kids.set(p, a = []);
        a.push(Number(r.collectionID));
    }
    const all = [], todo = [root];
    while (todo.length) { const c = todo.pop(); all.push(c); for (const k of kids.get(c) || []) todo.push(k); }
    const ids = [];
    const st = db.prepare("SELECT itemID FROM collectionItems WHERE collectionID = ?");
    for (const c of all) for (const r of st.all(c)) ids.push(Number(r.itemID));
    return { collections: all.length, ids };
}

/** A small histogram: how many values fall in each bin [lo, next lo). */
function hist(values, bins) {
    const out = {};
    for (let i = 0; i < bins.length; i++) {
        const lo = bins[i], hi = i + 1 < bins.length ? bins[i + 1] : Infinity;
        out[hi === Infinity ? lo + "+" : lo === hi - 1 ? String(lo) : lo + "-" + (hi - 1)] = values.filter((v) => v >= lo && v < hi).length;
    }
    return out;
}

function main() {
    const o = args(process.argv.slice(2));
    const dir = path.resolve(o.dir);
    const sqlite = o.sqlite ? path.resolve(o.sqlite) : fs.existsSync(path.join(dir, "zotero.sqlite")) ? path.join(dir, "zotero.sqlite") : path.join(dir, "zotero.sqlite.bak");
    if (!fs.existsSync(sqlite)) throw new Error("no database: " + sqlite);
    // A non-empty journal or write-ahead log: a database in use, or a copy taken while
    // Zotero ran (the log's changes are not in the copy). Zotero leaves an EMPTY
    // zotero.sqlite-wal beside a closed database: that one is fine.
    for (const s of ["-journal", "-wal"]) {
        const f = sqlite + s;
        if (fs.existsSync(f) && fs.statSync(f).size > 0) throw new Error(f + " is not empty: the database looks open, or was copied while Zotero ran. Copy the data folder with Zotero closed (or use its zotero.sqlite.bak) and run on the copy.");
    }
    const cbDir = o.store ? path.resolve(o.store) : path.join(dir, "weavero", "cited-by");
    if (!fs.existsSync(cbDir)) throw new Error("no Cited by store: " + cbDir);
    const dbStat = fs.statSync(sqlite);
    t0 = performance.now();
    step("start");

    // ---- the library ----
    // `immutable`: SQLite takes no lock and creates nothing beside the file (no -shm,
    // no -wal), so the folder is left exactly as it was.
    // pathToFileURL: a Windows path (D:\tmp\...) made into the file URL SQLite reads.
    const url = pathToFileURL(sqlite);
    url.search = "immutable=1";
    const db = new DatabaseSync(url, { readOnly: true });
    const lib = readLibrary(db);
    step("read the database", { regularItems: lib.recs.size, documents: lib.parentOf.size });
    const rix = wvRefIndexNew();
    for (const r of lib.recs.values()) wvRefIndexPut(rix, r);
    const items = new Map();
    for (const id of lib.recs.keys()) {
        const g = wvRefIndexGet(rix, id);
        if (!g) continue;
        const r = lib.recs.get(id);
        items.set(id, { id, lib: g.lib, title: g.title, ct: g.ct, dois: g.dois, first: g.first, year: g.year,
            creators: lib.creators.get(id) || [], journal: String(r.publicationTitle || ""), collections: lib.colls.get(id) || [] });
    }
    step("the References index", { items: items.size });

    // ---- the Cited by store ----
    const cix = wvCbIndexNew();
    const shardV = {};
    let shards = 0;
    for (let s = 0; s < CB_SHARDS; s++) {
        const f = path.join(cbDir, "shard-" + String(s).padStart(2, "0") + ".json");
        if (!fs.existsSync(f)) continue;
        shards++;
        let doc = null;
        try { doc = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { shardV["unreadable"] = (shardV["unreadable"] || 0) + 1; continue; }
        const v = String(doc && doc.v);
        shardV[v] = (shardV[v] || 0) + 1;
        wvCbShardLoad(cix, doc, CB_STORE_V);
    }
    const srcs = {};
    for (const r of cix.recs.values()) srcs[r.src] = (srcs[r.src] || 0) + 1;
    step("read the Cited by index", { shards, shardVersions: shardV, records: cix.recs.size, sources: srcs });
    const keys = new Map();
    let entFiles = 0, entMissing = 0, entStale = 0, entBad = 0, entBytes = 0, entries = 0;
    for (const [att, r] of cix.recs) {
        if (r.src === "none") continue;
        const f = path.join(cbDir, "entries", String(((att % CB_ENT_DIRS) + CB_ENT_DIRS) % CB_ENT_DIRS).padStart(2, "0"), att + ".jsonlz4");
        let buf;
        try { buf = fs.readFileSync(f); } catch (e) { entMissing++; continue; }
        entFiles++;
        entBytes += buf.length;
        let doc;
        try { doc = JSON.parse(Buffer.from(mozlz4Decode(buf)).toString("utf8")); } catch (e) { entBad++; continue; }
        // Another file's entries (the PDF changed since) number other entries: not used.
        if (!doc || doc.v !== CB_ENT_V || doc.s !== r.s || !Array.isArray(doc.k)) { entStale++; continue; }
        keys.set(att, doc.k);
        entries += doc.k.length;
    }
    step("read the entries store", { files: entFiles, filesMissing: entMissing, filesStale: entStale, filesUnreadable: entBad, compressedMB: mb(entBytes), entries });

    // ---- the graph ----
    let libs = null;
    if (o.libs === "user") libs = lib.userLibs;
    else if (o.libs !== "all") libs = o.libs.split(",").map(Number);
    let scope = null, scopeInfo = null;
    if (o.collection) { const c = collectionScope(db, o.collection); scope = c.ids; scopeInfo = { collections: c.collections, items: c.ids.length }; }
    db.close();
    const g = wvCgBuild({ recs: cix.recs, keys, items, libs, scope, minMissing: o.min, listBelow: true });
    step("build the graph");
    const stats = wvCgStats(g);
    step("count");
    const ids = g.works.map((w) => w.id);
    const cl = wvCgClusters(ids, g.edges);
    const clSize = new Map();
    for (const c of cl.values()) clSize.set(c, (clSize.get(c) || 0) + 1);
    const sizes = [...clSize.values()].sort((a, b) => b - a);
    step("clusters (Louvain)", { clusters: sizes.length, clustersOf3: sizes.filter((s) => s >= 3).length, largest10: sizes.slice(0, 10) });
    const lay = wvCgTimeLayout(g.works.map((w) => ({ id: w.id, year: w.year, cluster: cl.get(w.id), weight: w.citedBy })));
    step("Time layout", { lanes: lay.lanes.length, rows: lay.rows });
    const bub = wvCgBubbles(g, cl, o.cap);
    step("bubbles", { overCap: !!bub, bubbles: bub ? bub.bubbles.length : 0, bubbleLinks: bub ? bub.links.length : 0 });
    const adj = wvCgAdjacency(g);
    step("both directions", { citing: adj.out.size, cited: adj.inn.size, citingMissing: adj.missing.size });
    const gml = wvCgGraphML(g, { clusters: cl, withMissing: true });
    const csv = wvCgCsv(g, { clusters: cl, withMissing: true });
    const ris = wvCgRis(g.missing);
    step("exports (in memory)", { graphmlMB: mb(Buffer.byteLength(gml)), csvMB: mb(Buffer.byteLength(csv.nodes) + Buffer.byteLength(csv.edges)), risMB: mb(Buffer.byteLength(ris)) });
    if (o.exp) {
        fs.mkdirSync(o.exp, { recursive: true });
        fs.writeFileSync(path.join(o.exp, "graph.graphml"), gml);
        fs.writeFileSync(path.join(o.exp, "nodes.csv"), "﻿" + csv.nodes);
        fs.writeFileSync(path.join(o.exp, "edges.csv"), "﻿" + csv.edges);
        fs.writeFileSync(path.join(o.exp, "missing.ris"), ris);
        step("exports written");
    }

    const total = steps.reduce((s, x) => s + x.ms, 0);
    const report = {
        produced: new Date().toISOString(),
        database: { file: path.basename(sqlite), modified: dbStat.mtime.toISOString(), MB: mb(dbStat.size) },
        scope: { libs: libs === null ? "all" : libs.length + " librar" + (libs.length === 1 ? "y" : "ies"), collection: scopeInfo, minMissing: o.min, cap: o.cap },
        libraries: { user: lib.userLibs.length, groups: lib.groupLibs.length },
        graph: {
            ...stats,
            works: g.works.length,
            itemsFolded: g.works.reduce((s, w) => s + w.ids.length, 0) - g.works.length,
            worksAlsoInAGroup: g.works.filter((w) => w.libs.length > 1).length,
            skipped: g.skipped,
            citedByHistogram: hist(g.works.map((w) => w.citedBy), [0, 1, 2, 5, 10, 20, 50]),
            citesHistogram: hist(g.works.map((w) => w.cites), [0, 1, 2, 5, 10, 20, 50]),
            missingCitersHistogram: hist(g.missing.concat(g.below).map((m) => m.citers.length), [1, 2, 3, 5, 10, 20, 50]),
            missingMostCited: g.missing.length ? g.missing[0].citers.length : 0,
        },
        steps,
        totalMs: Math.round(total),
        peakRssMB: mb(process.resourceUsage().maxRSS * 1024),
        node: process.version,
    };
    const text = JSON.stringify(report, null, 1);
    if (o.out) fs.writeFileSync(o.out, text + "\n");
    process.stdout.write(text + "\n");
}

try { main(); }
catch (e) { process.stderr.write("citegraph-measure: " + (e && e.message ? e.message : e) + "\n"); process.exit(1); }
