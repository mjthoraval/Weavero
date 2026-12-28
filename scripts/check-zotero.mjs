// Which of Zotero's internal names Weavero leans on have gone, or changed, between two Zotero builds: read
// from the files of the two builds in some seconds, before any Zotero is started.
//
//   npm run check:zotero -- --zotero <newer Zotero> --against <older Zotero>
//
// For the day a new Zotero comes out (the upstream-check skill), beta to beta above all: not part of the build,
// of CI or of a release, for a source that serves two Zoteros always has names only the older one needs.
// Without --against, the older one is the Zotero installed on this computer.
// Each is a Zotero folder (the one that holds app/omni.ja; "C:/Program Files/Zotero") or an app/omni.ja file.
// Options: --all (every place, both texts of a changed method in full, the names left unjudged),
//          --src <folder> (another copy of src/, to ask what an older Weavero would have met),
//          --json (the findings, for a script).
// Exit code: 1 when a name Weavero uses without asking whether it is there has gone or was moved
// from where Weavero replaces it, or a method it calls now refuses or takes fewer arguments; 0 otherwise; 2 when a build cannot be read. Nothing is written, nothing is asked of the network.
//
// The names come from src/ itself (check-zotero-lib.mjs), never from a list kept by hand. What it cannot see:
// a name that is still there and behaves otherwise. "Nothing obvious has gone" is never "compatible": the specs say that.

import { readFileSync, readdirSync, statSync, existsSync, openSync, readSync, closeSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateRawSync } from "node:zlib";
import { partOf, compareZotero, heading, indexSource, indexZotero, report } from "./check-zotero-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** A ZIP file's entries, name -> its text; Mozilla's omni.ja (the directory first) reads the same way. */
export function readZip(path) {
    const buf = readFileSync(path);
    let e = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error(path + " is not a ZIP file");
    const out = new Map();
    let p = buf.readUInt32LE(e + 16);
    for (let k = buf.readUInt16LE(e + 10); k > 0; k--) {
        if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(path + ": its directory cannot be read");
        const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), n = buf.readUInt16LE(p + 28);
        const at = buf.readUInt32LE(p + 42), name = buf.toString("utf8", p + 46, p + 46 + n);
        p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
        out.set(name, () => {
            const s = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), d = buf.subarray(s, s + size);
            if (method !== 0 && method !== 8) throw new Error(path + ": " + name + " is packed in a way not read here (" + method + ")");
            return (method ? inflateRawSync(d) : d).toString("utf8");
        });
    }
    return out;
}

/** Where a Zotero's files are: { ja, dir, version, milestone, library }. */
export function locate(path) {
    const file = existsSync(path) && statSync(path).isFile();
    const bases = file ? [dirname(dirname(path)), dirname(path)] : [path, join(path, "Contents", "Resources"), join(path, "Zotero.app", "Contents", "Resources")];
    const ja = file ? path : bases.map(d => join(d, "app", "omni.ja")).find(existsSync);
    if (!ja) throw new Error("no Zotero there: " + path + " (no app/omni.ja)");
    const dir = dirname(dirname(ja));
    const ini = (f, key) => { try { return (new RegExp("^" + key + "=(.*)$", "m").exec(readFileSync(f, "utf8")) || [])[1]?.trim() || ""; } catch { return ""; } };
    const library = [join(dir, "libxul.so"), join(dir, "xul.dll"), join(dir, "..", "MacOS", "XUL"), join(dir, "XUL")].find(existsSync) || null;
    return { ja, dir, library, version: ini(join(dir, "app", "application.ini"), "Version") || "?",
        build: ini(join(dir, "app", "application.ini"), "BuildID"), milestone: ini(join(dir, "platform.ini"), "Milestone") };
}

/** The names in the Firefox library: runs of name characters, 5 or more, that end a C string. */
export function platformNames(file) {
    const out = new Set(), fd = openSync(file, "r"), size = 1 << 24, buf = Buffer.allocUnsafe(size + 64);
    let keep = 0;
    try {
        for (;;) {
            const n = readSync(fd, buf, keep, size, null), len = keep + n;
            if (!n) break;
            let st = -1;
            for (let i = 0; i < len; i++) {
                const c = buf[i];
                if ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c === 95) { if (st < 0) st = i; }
                else { if (c === 0 && st >= 0 && i - st >= 5 && i - st < 50) out.add(buf.latin1Slice(st, i)); st = -1; }
            }
            keep = st >= 0 && len - st < 64 ? len - st : 0;
            if (keep) buf.copy(buf, 0, len - keep, len);
        }
    }
    finally { closeSync(fd); }
    return out;
}

export function readZotero(where, withPlatform) {
    const zip = readZip(where.ja), files = [];
    for (const [file, text] of zip) if (partOf(file)) files.push({ file, text: text() });
    let set = null;
    const library = where.library ? () => set ||= platformNames(where.library) : null;
    // Firefox's own elements and styles, in the omni.ja beside app/: read only when a class seems gone
    let own = null;
    const toolkit = () => {
        if (own) return own;
        own = new Set();
        const ja = join(where.dir, "omni.ja");
        if (existsSync(ja)) for (const [file, text] of readZip(ja)) if (/^chrome\/toolkit\/.*\.(?:css|js|mjs)$/.test(file)) for (const w of text().match(/[A-Za-z_][\w-]*/g) || []) own.add(w);
        return own;
    };
    return indexZotero({ files, names: zip.keys(), platform: withPlatform && library ? library() : null, library, toolkit });
}

export function readSource(dir) {
    const out = [];
    const walk = (d) => { for (const n of readdirSync(d).sort()) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(?:ts|js|mjs)$/.test(n) && !n.endsWith(".d.ts")) out.push({ file: relative(dir, p).split(sep).join("/"), text: readFileSync(p, "utf8") }); } };
    walk(dir);
    return out;
}

/** The Zotero installed in the usual place, for a comparison that names only the newer one. */
const installed = () => ["C:/Program Files/Zotero", "/usr/lib/zotero", "/Applications/Zotero.app"].find(d => { try { locate(d); return true; } catch { return false; } });

async function main() {
    const argv = process.argv.slice(2), opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
    const newer = opt("--zotero"), older = opt("--against") || installed(), all = argv.includes("--all");
    if (!newer || !older) { console.error("Usage: npm run check:zotero -- --zotero <newer Zotero> [--against <older Zotero>, else the installed one] [--all] [--src <folder>] [--json]"); process.exit(2); }
    const t0 = Date.now();
    let A, B, a, b;
    try {
        A = locate(older); B = locate(newer);
        const platform = A.library && B.library && A.milestone !== B.milestone;
        a = readZotero(A, platform); b = readZotero(B, platform);
    }
    catch (e) { console.error("check:zotero: " + (e && e.message || e)); process.exit(2); }
    const r = compareZotero(indexSource(readSource(opt("--src") || join(ROOT, "src"))), a, b);
    let features = [];
    try { features = (await import(pathToFileURL(join(ROOT, "src", "features.ts")).href)).WV_FEATURES; }
    catch (e) { console.error("check:zotero: no feature names (" + (e && e.message || e) + ")"); }
    const { text, breaks } = report(r, { features, all });
    if (argv.includes("--json")) console.log(JSON.stringify({ from: A.version, to: B.version, breaks, ...r }, null, 1));
    else console.log(`${heading(A.version, B.version, breaks)}\n\nWeavero's source against Zotero ${B.version} (${B.build}), compared with ${A.version} (${A.build}); ${((Date.now() - t0) / 1000).toFixed(1)} s\n\n${text}`);
    process.exitCode = breaks ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
