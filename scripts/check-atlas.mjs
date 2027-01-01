// The Zotero Plugins Atlas guard: Weavero's own re-check of the Atlas's code checks, over the BUILT
// add-on, before anyone else grades it. Weavero has grade A ("Recommended") on
// https://zoteroplugins.org/p/weavero; the maintainer's aim (2026-12-14): never lose the A.
//
//   npm run check:atlas                        (node scripts/check-atlas.mjs; postbuild runs it)
//   node scripts/check-atlas.mjs --xpi <path>  (any XPI: a release, a branch build)
//   node scripts/check-atlas.mjs --dir <path>  (a build folder; default .scaffold/build/addon)
//   node scripts/check-atlas.mjs --json <out>  (also write every finding as JSON)
//
// What it reads, as the Atlas reads a release (its docs/methodology.md, "What we look at"): every code
// file the add-on SHIPS -- .js / .mjs / .cjs / .jsm, and the inline scripts of its .html / .xhtml / .xul
// pages -- not src/. A use that arrives through a dependency counts the same. Each file is also compiled
// (node:vm Script: parsed, never run) to estimate the Atlas's coverage rule.
//
// What it checks (the checks, their concern and their source lines: scripts/check-atlas-lib.mjs, which
// cites the analyzer at github.com/iliasbeshimov/zoteroplugins.org commit 5cdb71f7c018 of 2026-12-14,
// analyzer 0.13.2, rules 0.9.1-preview):
//   - code transparency: hidden characters (Trojan Source, ST-UNICODE, high); obfuscation signals
//     (`_0x` names, dense escapes, obfuscator signatures: ST-OBFUSCATED high, -POSSIBLE medium);
//   - where data goes: every host named in a string of the code, against scripts/atlas-known.json
//     (the Atlas's category for each host Weavero ships, from its host table): an unrecorded host, a
//     developer server, cloud function, telemetry host or public bare IP is medium; plain http to a
//     host not recorded as an identifier is medium (sends-unencrypted); an address the Atlas would take
//     for the address of a request, on a host recorded as unknown to it, is medium;
//   - capabilities: remote-code (eval of fetch/.text()/.json(), loadSubScript or import() of http(s):
//     high), dynamic-code (low), native-code (js-ctypes: medium), process-launch (medium),
//     filesystem / clipboard / login-manager (low), own-server and Zotero.Server.Endpoints (medium),
//     disables-security (security prefs: high), changes-settings-zotero (proxy, sync, httpServer,
//     findPDFs, app.update, link prompts: medium, one step down when put back), self-installs /
//     installs-addons (rated by hash and http; a route beyond the count pinned in atlas-known.json:
//     medium), changes-addons (medium), network-intercept (medium), db-write (own tables medium,
//     Zotero's tables or zotero.sqlite high), browser-credentials and encrypted-code (tripwires: high),
//     remote-script (a page's web script: low);
//   - coverage: a code file over 64 MiB, over 256 MiB in all, or more than 20% of the code bytes that
//     do not compile: no grade.
// The grade, as the Atlas gives it (score.ts:1035-1077): any high -> C, any medium -> B, else A.
//
// FAILS (exit 1) when any finding is above low, or the grade is below A. A finding above low is never
// fixed by editing atlas-known.json to make it pass: AGENTS.md's hard invariant says a feature that
// needs one goes to the maintainer before any code, as a decision. Exit 2: nothing to read.
//
// Known limits (it reads tokens, the Atlas walks a syntax tree and traces requests): it follows the
// Atlas's main ways of tracing a request, among them the one that cost 1.4.0-beta.4 and beta.5 the A for a
// link that is never requested, and says which it leaves out (scripts/check-atlas-requests-lib.mjs); so any
// host the Atlas does not know is a finding until recorded. An A here is this check's, not the site's. It cannot see either whether
// an install or a settings change is asked or silent; who can reach a server; a launch of the system's
// own openers (low at the Atlas, medium here). Where it cannot tell, it reports the higher concern.
// Not reproduced at all: downloads that run a program, npm/PyPI runs, AI agents, zotero:// links that
// run code, translators, borrowed identities -- each needs a process launch, a server or a network
// call that the checks above already put to the maintainer. The live card stays the reference: the
// Tuesday review compares it with work/atlas-grade-log.md (the maintainer's private layer), and
// .github/workflows/check-xpi.yml runs the Atlas's own checker on each published XPI.

import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from "node:fs";
import { join, dirname, relative, sep, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import vm from "node:vm";
import { ATLAS_PIN, RANK, scanUnits, pageScripts, coverageFindings, gradeOf, fails, lineStarts, lineOf, MAX_FILE } from "./check-atlas-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CODE = /\.(?:m?js|cjs|jsm)$/i;
const PAGE = /\.(?:x?html?|xul)$/i;

function arg(name) {
    const i = process.argv.indexOf(name);
    return i >= 0 ? process.argv[i + 1] : null;
}

/** The entries of a ZIP file: { name, bytes() }. Stored and deflated entries; no ZIP64. */
function zipEntries(path) {
    const buf = readFileSync(path);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--)
        if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error(path + ": not a ZIP file (no end of central directory)");
    const count = buf.readUInt16LE(eocd + 10);
    let p = buf.readUInt32LE(eocd + 16);
    if (p === 0xffffffff || count === 0xffff) throw new Error(path + ": ZIP64 is not read here");
    const out = [];
    for (let k = 0; k < count; k++) {
        if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(path + ": bad central directory entry " + k);
        const method = buf.readUInt16LE(p + 10);
        const csize = buf.readUInt32LE(p + 20);
        const size = buf.readUInt32LE(p + 24);
        const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
        const local = buf.readUInt32LE(p + 42);
        const name = buf.toString("utf8", p + 46, p + 46 + nlen);
        p += 46 + nlen + xlen + clen;
        if (name.endsWith("/")) continue;
        out.push({
            name, size,
            bytes() {
                if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error(path + ": bad local header for " + name);
                const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
                const data = buf.subarray(start, start + csize);
                if (method === 0) return data;
                if (method === 8) return inflateRawSync(data);
                throw new Error(path + ": " + name + " uses compression method " + method);
            },
        });
    }
    return out;
}

/** Every file under a folder: { name (with /), size, bytes() }. */
function dirEntries(root) {
    const out = [];
    const walk = (d) => {
        for (const n of readdirSync(d)) {
            const p = join(d, n);
            const st = statSync(p);
            if (st.isDirectory()) walk(p);
            else out.push({ name: relative(root, p).split(sep).join("/"), size: st.size, bytes: () => readFileSync(p) });
        }
    };
    walk(root);
    return out;
}

/** Whether a script compiles (parsed only, never run), and the error when it does not. */
function compiles(text, name) {
    try {
        new vm.Script(text, { filename: name });
        return { parsed: true };
    } catch (e) {
        // A module (import/export at top level) is not a classic script; it is not checked here.
        if (/^\s*(?:import\s*[\w{*"'`]|export\s)/m.test(text)) return { parsed: true, module: true };
        return { parsed: false, error: String(e && e.message || e).slice(0, 200) };
    }
}

function main() {
    const xpi = arg("--xpi");
    const dir = arg("--dir") || join(ROOT, ".scaffold", "build", "addon");
    const jsonOut = arg("--json");
    const knownPath = arg("--known") || join(ROOT, "scripts", "atlas-known.json");
    const t0 = Date.now();
    const target = xpi || dir;
    if (!existsSync(target)) {
        console.error("check:atlas: nothing to read at " + target + (xpi ? "" : ": build first (npm run build), or pass --xpi <file>"));
        process.exit(2);
    }
    const known = JSON.parse(readFileSync(knownPath, "utf8"));
    const entries = xpi ? zipEntries(xpi) : dirEntries(dir);
    const units = [], files = [], texts = new Map();
    const remote = [];
    for (const e of entries) {
        const isCode = CODE.test(e.name), isPage = PAGE.test(e.name);
        if (!isCode && !isPage) continue;
        if (e.size > MAX_FILE) { files.push({ path: e.name, bytes: e.size, parsed: true }); continue; }
        const text = e.bytes().toString("utf8");
        texts.set(e.name, text);
        if (isCode) {
            const c = compiles(text, e.name);
            files.push({ path: e.name, bytes: Buffer.byteLength(text), parsed: c.parsed, error: c.error });
            units.push({ file: e.name, text, base: 0 });
        } else {
            const pg = pageScripts(text);
            for (const r of pg.remote) remote.push({ file: e.name, ...r });
            for (const u of pg.units) {
                const c = compiles(u.text, e.name);
                files.push({ path: e.name + "@" + u.base, bytes: Buffer.byteLength(u.text), parsed: c.parsed, error: c.error });
                units.push({ file: e.name, text: u.text, base: u.base });
            }
        }
    }
    const { findings } = scanUnits(units, known);
    for (const r of remote)
        findings.push({ cap: "remote-script", label: "Its pages ask for web scripts, which Zotero blocks", concern: "low", file: r.file, offset: r.offset, evidence: r.url, why: "Low at the Atlas (preview.ts:480)." });
    findings.push(...coverageFindings(files));

    // Locations: file:line.
    const starts = new Map();
    for (const f of findings) {
        const text = texts.get(f.file);
        if (text === undefined) { f.where = f.file; continue; }
        if (!starts.has(f.file)) starts.set(f.file, lineStarts(text));
        f.where = f.file + ":" + lineOf(starts.get(f.file), f.offset);
    }
    findings.sort((a, b) => RANK[b.concern] - RANK[a.concern] || a.cap.localeCompare(b.cap) || a.where.localeCompare(b.where));

    const bytes = files.reduce((n, f) => n + f.bytes, 0);
    const grade = gradeOf(findings);
    const ms = Date.now() - t0;
    console.log(`check:atlas: ${relative(ROOT, target) || target}: ${files.length} code files and page scripts, ${bytes} bytes; ` +
        `Atlas rules as of ${ATLAS_PIN.commit.slice(0, 12)} (${ATLAS_PIN.date}, analyzer ${ATLAS_PIN.analyzer}, rules ${ATLAS_PIN.rules}, hosts ${ATLAS_PIN.hostTable}), ${ms} ms`);

    const above = findings.filter((f) => RANK[f.concern] > RANK.low);
    for (const f of above)
        console.error(`  [${f.concern.toUpperCase()}] ${f.label} (${f.cap}) -- ${f.where}\n      ${f.evidence}\n      ${f.why}`);
    // Low and none: one line per capability, with a count and the first places.
    const groups = new Map();
    for (const f of findings.filter((x) => RANK[x.concern] <= RANK.low)) {
        const k = f.concern + " " + f.cap;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(f);
    }
    for (const list of groups.values()) {
        const f = list[0];
        const hosts = f.cap === "data-sharing" ? ": " + list.map((x) => x.host + (x.concern === "low" && /^Unknown/.test(x.why) ? " (unknown to the Atlas, untraced)" : "")).join(", ") : "";
        console.log(`  [${f.concern}] ${f.label} (${f.cap}): ${list.length} place${list.length > 1 ? "s" : ""}, first ${list.slice(0, 3).map((x) => x.where).join(", ")}${hosts}`);
    }
    console.log(`check:atlas: grade ${grade.letter} (${grade.label}; worst finding: ${grade.worst}).`);
    if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ pin: ATLAS_PIN, target, grade, findings: findings.map(({ offset, ...f }) => f) }, null, 2) + "\n");
    if (fails(findings)) {
        console.error("check:atlas: FAILED: " + above.length + " finding(s) above low would cost the A on zoteroplugins.org. " +
            "Fix the code. A feature that needs such a finding goes to the maintainer as a decision before any code (AGENTS.md, Hard invariants); " +
            "scripts/atlas-known.json records reviewed facts, it is not a way to make this pass.");
        process.exit(1);
    }
}

main();
