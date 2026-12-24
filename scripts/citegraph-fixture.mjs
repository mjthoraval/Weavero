// A MADE-UP Zotero data folder for the Citation Graph's measure (scripts/citegraph-
// measure.mjs): a zotero.sqlite with the tables and columns the measure reads, and a
// Weavero Cited by store (cited-by/shard-NN.json + entries/NN/<att>.jsonlz4) in the
// formats cited-by.ts writes -- invented authors, titles and DOIs, nothing from anyone's
// library. Its ground truth (papers and links it planted) goes to fixture.json, for the
// measure to be compared with.
//
//   node --import tsx scripts/citegraph-fixture.mjs <new folder> --items <n> [--seed <s>]
//
// The library: one user library and one group; topics (one collection each, under a
// parent collection); years skewed to recent ones; ~75 % of items with a DOI; ~4 % of the
// user library's items copied into the group (same title, first author, year, DOI: the
// builder folds them into one work); ~1 % in the trash; ~88 % with a PDF. Each PDF cites
// ~28 references (3 % have no usable cache, "none"): ~45 % of them items of the library
// (an earlier paper, mostly of the same topic, often one already cited: a few become
// hubs), matched 92 % of the time (Weavero's measured recall is 85.9 %); the rest works
// outside the library, from a pool per topic where a few are cited very often. Entry keys
// carry noise as real PDFs do: a title head lost (10 %), a DOI lost (15 %), a DOI cut short
// by a line break (1 %).

import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { mozlz4Encode } from "./citegraph-lz4.mjs";
import { wvRefCompact } from "../src/lib/ref-match.ts";

const CB_SHARDS = 32, CB_STORE_V = 2, CB_ENT_DIRS = 64, CB_ENT_V = 1;

function args(argv) {
    const o = { dir: "", items: 0, seed: 20261219 };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === "--items") o.items = Number(argv[++i]);
        else if (argv[i] === "--seed") o.seed = Number(argv[++i]);
        else o.dir = argv[i];
    }
    if (!o.dir || !(o.items > 0)) throw new Error("usage: node --import tsx scripts/citegraph-fixture.mjs <new folder> --items <n> [--seed <s>]");
    return o;
}

/** mulberry32: a small seeded generator, the same library for the same seed. */
function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const SYL = ["ka", "lo", "ver", "dan", "mi", "sor", "te", "bru", "nel", "gar", "fi", "ost", "ru", "pe", "lan", "zo", "hel", "mar", "qui", "tas", "bo", "rin", "es", "ul"];
const WORDS = ["spreading", "splashing", "bubbles", "droplets", "thin", "films", "jets", "impact", "capillary", "waves", "viscous", "flow", "instability", "coalescence",
    "entrapment", "cavity", "surface", "tension", "soft", "elastic", "rough", "walls", "pools", "sheets", "rims", "fingers", "foam", "drainage", "cold", "plates"];
const LINKS = ["of", "on", "in", "under", "near", "with", "and"];

function main() {
    const o = args(process.argv.slice(2));
    const dir = path.resolve(o.dir);
    if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw new Error("not a new folder: " + dir);
    const R = rng(o.seed);
    const pick = (a) => a[Math.floor(R() * a.length)];
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const surname = () => { let s = ""; const n = 2 + Math.floor(R() * 2); for (let i = 0; i < n; i++) s += pick(SYL); return cap(s); };
    const title = (k) => {
        const w = [cap(pick(WORDS))];
        const n = 3 + Math.floor(R() * 5);
        for (let i = 0; i < n; i++) w.push(i % 2 ? pick(LINKS) : pick(WORDS));
        w.push("(study " + k + ")");
        return w.join(" ");
    };
    const N = o.items;
    const T = Math.max(4, Math.round(N / 250));

    // ---- the library's papers ----
    // A paper: { id, lib, topic, year, first, authors, title, doi, deleted, copyOf, copy, pdf }.
    const papers = [];
    let nextId = 1;
    for (let k = 0; k < N; k++) {
        const topic = Math.min(T - 1, Math.floor(T * Math.pow(R(), 1.3)));
        const noDate = R() < 0.05;
        const year = noDate ? 0 : 1960 + Math.floor(66 * Math.sqrt(R()));
        const authors = [surname(), surname(), surname()].slice(0, 1 + Math.floor(R() * 3));
        papers.push({ id: nextId++, lib: R() < 0.04 ? 2 : 1, topic, year, first: authors[0], authors, title: title(k), doi: R() < 0.75 ? "10.5555/inv." + k : "",
            deleted: R() < 0.01, copyOf: 0, copy: 0, pdf: R() < 0.88 });
    }
    // Copies in the group of ~4 % of My Library's papers: same work, folded by the builder.
    const copies = [];
    for (const p of papers) {
        if (p.lib !== 1 || p.deleted || R() >= 0.04) continue;
        const c = { ...p, id: nextId++, lib: 2, copyOf: p.id, copy: 0, pdf: false };
        p.copy = c.id;
        copies.push(c);
    }
    const all = papers.concat(copies);
    // Papers in order of year (citations go back in time), per topic.
    const byTopic = Array.from({ length: T }, () => []);
    for (const p of papers.slice().sort((a, b) => (a.year || 1990) - (b.year || 1990) || a.id - b.id)) byTopic[p.topic].push(p);

    // Works outside the library, a pool per topic.
    const pools = Array.from({ length: T }, (_, t) => Array.from({ length: Math.max(20, Math.round(N * 1.5 / T)) }, (_, j) => {
        const authors = [surname(), surname()];
        return { first: authors[0], authors, year: 1950 + Math.floor(75 * Math.sqrt(R())), title: title("x" + t + "." + j), doi: R() < 0.6 ? "10.5556/ext." + t + "." + j : "" };
    }));

    // ---- the database ----
    fs.mkdirSync(dir, { recursive: true });
    const db = new DatabaseSync(path.join(dir, "zotero.sqlite"));
    db.exec(`
        CREATE TABLE libraries (libraryID INTEGER PRIMARY KEY, type TEXT NOT NULL);
        CREATE TABLE itemTypesCombined (itemTypeID INTEGER PRIMARY KEY, typeName TEXT);
        CREATE TABLE fieldsCombined (fieldID INTEGER PRIMARY KEY, fieldName TEXT);
        CREATE TABLE baseFieldMappingsCombined (itemTypeID INT, baseFieldID INT, fieldID INT);
        CREATE TABLE items (itemID INTEGER PRIMARY KEY, itemTypeID INT, libraryID INT, key TEXT);
        CREATE TABLE itemDataValues (valueID INTEGER PRIMARY KEY, value);
        CREATE TABLE itemData (itemID INT, fieldID INT, valueID INT);
        CREATE TABLE creators (creatorID INTEGER PRIMARY KEY, firstName TEXT, lastName TEXT);
        CREATE TABLE itemCreators (itemID INT, creatorID INT, creatorTypeID INT, orderIndex INT);
        CREATE TABLE itemAttachments (itemID INTEGER PRIMARY KEY, parentItemID INT, linkMode INT, contentType TEXT, path TEXT);
        CREATE TABLE collections (collectionID INTEGER PRIMARY KEY, collectionName TEXT, parentCollectionID INT, libraryID INT);
        CREATE TABLE collectionItems (collectionID INT, itemID INT, orderIndex INT);
        CREATE TABLE deletedItems (itemID INTEGER PRIMARY KEY);
        CREATE TABLE deletedCollections (collectionID INTEGER PRIMARY KEY);
        INSERT INTO libraries VALUES (1, 'user'), (2, 'group');
        INSERT INTO itemTypesCombined VALUES (1, 'note'), (2, 'attachment'), (3, 'annotation'), (4, 'journalArticle'), (5, 'book');
        INSERT INTO fieldsCombined VALUES (1, 'title'), (2, 'DOI'), (3, 'url'), (4, 'extra'), (5, 'date'), (6, 'volume'), (7, 'pages'), (8, 'publicationTitle'), (9, 'bookTitle');
        INSERT INTO baseFieldMappingsCombined VALUES (5, 8, 9);
    `);
    db.exec("BEGIN");
    const insItem = db.prepare("INSERT INTO items VALUES (?, ?, ?, ?)");
    const insVal = db.prepare("INSERT INTO itemDataValues VALUES (?, ?)");
    const insData = db.prepare("INSERT INTO itemData VALUES (?, ?, ?)");
    const insCr = db.prepare("INSERT INTO creators VALUES (?, ?, ?)");
    const insIc = db.prepare("INSERT INTO itemCreators VALUES (?, ?, 1, ?)");
    const insAtt = db.prepare("INSERT INTO itemAttachments VALUES (?, ?, ?, ?, ?)");
    const insColl = db.prepare("INSERT INTO collections VALUES (?, ?, ?, ?)");
    const insCi = db.prepare("INSERT INTO collectionItems VALUES (?, ?, 0)");
    const insDel = db.prepare("INSERT INTO deletedItems VALUES (?)");
    const valId = new Map();
    let nv = 1, nc = 1;
    const val = (v) => { let id = valId.get(v); if (!id) { id = nv++; valId.set(v, id); insVal.run(id, v); } return id; };
    insColl.run(1, "Topics", null, 1);
    for (let t = 0; t < T; t++) insColl.run(2 + t, "Topic " + t, 1, 1);
    const fid = { title: 1, DOI: 2, date: 5, volume: 6, pages: 7, publicationTitle: 8 };
    for (const p of all) {
        insItem.run(p.id, 4, p.lib, "K" + p.id);
        insData.run(p.id, fid.title, val(p.title));
        if (p.doi) insData.run(p.id, fid.DOI, val(p.doi));
        if (p.year) insData.run(p.id, fid.date, val(p.year + "-00-00 " + p.year));
        insData.run(p.id, fid.publicationTitle, val("Journal of Invented Flows"));
        insData.run(p.id, fid.volume, val(String(1 + (p.id % 90))));
        insData.run(p.id, fid.pages, val(String(100 + (p.id % 900))));
        p.authors.forEach((a, i) => { insCr.run(nc, "A.", a); insIc.run(p.id, nc, i); nc++; });
        if (p.lib === 1) insCi.run(2 + p.topic, p.id);
        if (p.deleted) insDel.run(p.id);
    }
    // PDFs: attachment items under their papers.
    const atts = [];
    for (const p of all) {
        if (!p.pdf) continue;
        const att = nextId++;
        insItem.run(att, 2, p.lib, "K" + att);
        insAtt.run(att, p.id, 0, "application/pdf", "storage:paper.pdf");
        atts.push({ att, p });
    }
    db.exec("COMMIT");
    db.close();

    // ---- the Cited by store ----
    const cbDir = path.join(dir, "weavero", "cited-by");
    for (let d = 0; d < CB_ENT_DIRS; d++) fs.mkdirSync(path.join(cbDir, "entries", String(d).padStart(2, "0")), { recursive: true });
    const shards = Array.from({ length: CB_SHARDS }, () => ({}));
    const citedCount = new Map();
    const truth = { papers: N, copies: copies.length, deleted: papers.filter((p) => p.deleted).length, pdfs: atts.length, entries: 0, entriesLibrary: 0,
        entriesMatched: 0, entriesOutside: 0, linksMyLibrary: 0, worksMyLibrary: 0 };
    const pairs = new Set();
    const workOf = (p) => (p.copyOf ? p.copyOf : p.id);
    const byId = new Map(all.map((p) => [p.id, p]));
    for (const { att, p } of atts) {
        const src = R() < 0.03 ? "none" : R() < 0.02 ? "sdt" : "ft";
        const s = src === "none" ? "" : src + ":" + (5000 + att) + ":" + (1700000000000 + att);
        const rec = { s, src, p: p.id, l: p.lib, g: 1, c: [] };
        shards[att % CB_SHARDS][String(att)] = rec;
        if (src === "none") continue;
        const n = Math.max(0, Math.min(120, Math.round(28 + 10 * (R() + R() + R() - 1.5) * 2)));
        const x = [], k = [];
        const earlier = byTopic[p.topic].filter((q) => q.id !== p.id && (q.year || 1990) <= (p.year || 2026));
        for (let i = 0; i < n; i++) {
            let cited = null;
            if (R() < 0.45) {
                // A paper of the library: same topic mostly, often one already cited (preferential).
                let list = earlier;
                if (R() < 0.2 || !list.length) { const t = Math.floor(R() * T); list = byTopic[t].filter((q) => (q.year || 1990) <= (p.year || 2026) && q.id !== p.id); }
                if (list.length) cited = list[Math.floor(list.length * Math.pow(R(), 2.2))];
                if (cited && cited.id === p.id) cited = null;
            }
            let w = cited;
            if (!w) { const pool = pools[R() < 0.85 ? p.topic : Math.floor(R() * T)]; w = pool[Math.floor(pool.length * Math.pow(R(), 3))]; }
            const vol = String(1 + Math.floor(R() * 90)), pg = String(100 + Math.floor(R() * 900));
            x.push(w.authors.map((a) => a + ", A.").join(", ") + " (" + (w.year || "n.d.") + ") " + w.title + ". J. Invented Flows " + vol + ", " + pg + "." + (w.doi ? " doi:" + w.doi : ""));
            const cut = R() < 0.01;
            k.push([wvRefCompact(w.first), w.year ? String(w.year) : "", R() < 0.1 ? "" : wvRefCompact(w.title).slice(0, 40),
                cut ? "10.1016/j" : w.doi && R() >= 0.15 ? w.doi : "", vol + "|" + pg]);
            truth.entries++;
            if (cited) {
                truth.entriesLibrary++;
                if (R() < 0.92) {
                    truth.entriesMatched++;
                    const m = [i, cited.id];
                    if (cited.copy) m.push(cited.copy);
                    rec.c.push(m);
                    citedCount.set(cited.id, (citedCount.get(cited.id) || 0) + 1);
                    // Ground truth: a link of My Library's graph.
                    const a = byId.get(workOf(p)), b = byId.get(workOf(cited));
                    if (a.lib === 1 && b.lib === 1 && !a.deleted && !b.deleted && a.id !== b.id) pairs.add(a.id + ">" + b.id);
                }
            }
            else truth.entriesOutside++;
        }
        const doc = { v: CB_ENT_V, s, src, lf: "fixture", kf: "fixture", x, k };
        fs.writeFileSync(path.join(cbDir, "entries", String(att % CB_ENT_DIRS).padStart(2, "0"), att + ".jsonlz4"), mozlz4Encode(Buffer.from(JSON.stringify(doc), "utf8")));
    }
    for (let s2 = 0; s2 < CB_SHARDS; s2++) {
        fs.writeFileSync(path.join(cbDir, "shard-" + String(s2).padStart(2, "0") + ".json"), JSON.stringify({ v: CB_STORE_V, gen: 1, lv: "fixture", mv: "fixture", recs: shards[s2] }));
    }
    truth.linksMyLibrary = pairs.size;
    truth.worksMyLibrary = papers.filter((p) => p.lib === 1 && !p.deleted).length;
    truth.topics = T;
    truth.seed = o.seed;
    fs.writeFileSync(path.join(dir, "fixture.json"), JSON.stringify(truth, null, 1) + "\n");
    process.stdout.write(JSON.stringify(truth) + "\n");
}

try { main(); }
catch (e) { process.stderr.write("citegraph-fixture: " + (e && e.message ? e.message : e) + "\n"); process.exit(1); }
