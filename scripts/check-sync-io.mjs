// The ratchet on sync main-thread I/O in src/: per file and per rule, the count may go down, never up.
//
//   npm run check:sync-io                         (node scripts/check-sync-io.mjs)
//   node scripts/check-sync-io.mjs --update       (write the current counts; refuses to raise any)
//   node scripts/check-sync-io.mjs --update --allow-raise "<reason>"   (a deliberate new sync read)
//
// The rules (check-sync-io-lib.mjs): Zotero.File.getContents, getContentsFromURL, Zotero.File.getResource,
// a sync XHR (`.open(m, u, false)`), loadSubScript. Why: under Firefox 153 a sync read of a local URL is
// many times slower (zotero/zotero ae95feae01, 11.0-beta.15; z11rel140, 2026-12-22). A new sync read is
// written async (getContentsAsync, getContentsFromURLAsync, IOUtils) or, when it must be sync (a value
// needed before the first await of start-up), raised here with its reason in its own build: commit.
// Compares with scripts/sync-io-baseline.json ({ files: { "src/...": { rule: n } }, raises? }) and FAILS
// (exit 1) when a file's count for a rule went up (absent = 0). prebuild runs it after check:any.

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { countSyncIO } from "./check-sync-io-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");
const BASELINE = join(ROOT, "scripts", "sync-io-baseline.json");
const EXT = /\.(ts|js|mjs)$/;

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p, out);
        else if (EXT.test(name)) out.push(relative(ROOT, p).split(sep).join("/"));
    }
    return out;
}

function current() {
    const files = {};
    for (const f of walk(SRC).sort()) {
        const c = countSyncIO(readFileSync(join(ROOT, f), "utf8"));
        if (Object.keys(c).length) files[f] = c;
    }
    return files;
}

/** "file rule: a -> b" for every count that goes up from `base` to `now`. */
function rises(base, now) {
    const out = [];
    for (const f of Object.keys(now)) {
        for (const [rule, b] of Object.entries(now[f])) {
            const a = (base[f] && base[f][rule]) || 0;
            if (b > a) out.push(`  ${f} ${rule}: ${a} -> ${b}`);
        }
    }
    return out;
}

function main() {
    const now = current();
    const argv = process.argv.slice(2);
    const update = argv.includes("--update");
    const ar = argv.indexOf("--allow-raise");
    const reason = ar >= 0 ? (argv[ar + 1] || "").trim() : "";
    const doc = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : null;
    const base = doc ? doc.files : {};
    const up = rises(base, now);
    if (update) {
        if (doc && up.length && !reason) {
            console.error("check:sync-io: --update refuses to raise these counts (write the read async instead):");
            for (const l of up) console.error(l);
            console.error('A deliberate sync read: --update --allow-raise "<reason>", in its own build: commit.');
            process.exit(1);
        }
        const raises = doc && Array.isArray(doc.raises) ? doc.raises.slice() : [];
        if (doc && up.length) raises.push({ date: new Date().toISOString().slice(0, 10), reason, rises: up.map(s => s.trim()) });
        writeFileSync(BASELINE, JSON.stringify({
            _about: "Sync main-thread I/O calls per file and rule in src/, held by scripts/check-sync-io.mjs (prebuild). Lower with --update; raise only with --update --allow-raise \"<reason>\" in its own build: commit, never by hand.",
            files: now,
            ...(raises.length ? { raises } : {}),
        }, null, 2) + "\n");
        console.log(`check:sync-io: baseline written (${Object.keys(now).length} files)`);
        return;
    }
    if (!doc) {
        console.error("check:sync-io: no baseline (scripts/sync-io-baseline.json). Write it with: node scripts/check-sync-io.mjs --update");
        process.exit(1);
    }
    if (up.length) {
        console.error("check:sync-io: new sync main-thread I/O in src/ (count went UP):");
        for (const l of up) console.error(l);
        console.error("Use the async form (Zotero.File.getContentsAsync, getContentsFromURLAsync, IOUtils.*). A deliberate one: --update --allow-raise \"<reason>\".");
        process.exit(1);
    }
    const down = rises(now, base);
    if (down.length) console.log("check:sync-io: counts went DOWN; lower the baseline with --update:\n" + down.join("\n"));
    else console.log(`check:sync-io: at the baseline (${Object.keys(now).length} files).`);
}

main();
