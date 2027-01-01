#!/usr/bin/env node
// Weavero's UPDATE-PATH system test (`npm run test:upgrade`; design and the
// store inventory: test/upgrade/README.md).
//
// Proves that a user on a previous release who updates to the new build keeps
// Weavero's data and settings. Per (previous release, Zotero) pair, in a
// throwaway profile and data directory under .scaffold/upgrade/:
//   session "prime"    the previous release's XPI is installed; Zotero starts
//                      and quits (a used profile: the session files);
//   session "seed"     the previous release runs again; the driver
//                      add-on (test/upgrade/driver) runs seed.upgrade.js, copies
//                      the data and prefs, updates Weavero in place to the new
//                      XPI (AddonManager, as Zotero's updater does) and runs
//                      check.upgrade.js ("live");
//   session "restart"  Zotero starts again on the same profile: the checks
//                      run again ("restart").
// Each session ends by quitting Zotero; the launcher reads its results file,
// and requires every check the seed calls for by name (requiredChecks), so a
// check that stops running fails the pair instead of passing unseen.
//
// usage: node test/upgrade/run.mjs [--from <tag|xpi>]... [--to <xpi>] [--zotero <exe>]... [--timeout <min>]
//   --from    a release tag (downloaded once with `gh release download` into
//             .scaffold/upgrade/xpi/<tag>/) or an XPI path; repeatable. Default:
//             the latest release and the latest pre-release, if newer. Only a
//             version OLDER than the new build is run (Gecko's order); one that
//             is not would be a downgrade no user takes, and is skipped, named.
//   --to      the new build; default .scaffold/build/weavero.xpi (npm run build).
//   --zotero  a zotero.exe / zotero binary; repeatable. Default:
//             ZOTERO_PLUGIN_ZOTERO_BIN_PATH (environment or .env), as `npm test`.
//   --timeout minutes per Zotero session (default 8); a session killed at the
//             timeout fails its pair.
// Exit 0 when every pair passed, 1 otherwise, 2 when nothing could run.
// Summary: .scaffold/upgrade/summary.json.
//
// NEVER point it at a real profile: it creates its own and writes test data.
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readlinkSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..", "..");
const out = path.join(repo, ".scaffold", "upgrade");
const WV_ID = "weavero@mjthoraval";
const DRIVER_ID = "weavero-upgrade-driver@mjthoraval";

/** @param {string} name */
function args(name) {
    const a = process.argv.slice(2), v = [];
    for (let i = 0; i < a.length; i++) if (a[i] === name && i + 1 < a.length) v.push(a[++i]);
    return v;
}

/** ZOTERO_PLUGIN_ZOTERO_BIN_PATH from the environment, else from .env. */
function envZotero() {
    if (process.env.ZOTERO_PLUGIN_ZOTERO_BIN_PATH) return process.env.ZOTERO_PLUGIN_ZOTERO_BIN_PATH;
    try {
        const m = readFileSync(path.join(repo, ".env"), "utf8").match(/^\s*ZOTERO_PLUGIN_ZOTERO_BIN_PATH\s*=\s*"?([^"\r\n]+)"?/m);
        if (m) return m[1].trim();
    } catch (e) {}
    return "";
}

function gh(argv) {
    const r = spawnSync("gh", argv, { cwd: repo, encoding: "utf8", shell: process.platform === "win32" });
    if (r.status !== 0) throw new Error("gh " + argv.join(" ") + " failed: " + (r.stderr || r.stdout));
    return r.stdout;
}

/** The default previous versions: the latest release, and the latest pre-release when it is newer. */
function defaultFroms() {
    const list = JSON.parse(gh(["release", "list", "--limit", "30", "--json", "tagName,isPrerelease,isLatest,publishedAt"]));
    const rel = list.find((r) => r.isLatest) || list.find((r) => !r.isPrerelease);
    const pre = list.filter((r) => r.isPrerelease && /^v\d/.test(r.tagName))
        .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))[0];
    const v = [];
    if (rel) v.push(rel.tagName);
    if (pre && (!rel || String(pre.publishedAt) > String(rel.publishedAt))) v.push(pre.tagName);
    return v;
}

/** An XPI path for a tag or a path. */
function fromXpi(spec) {
    if (/\.xpi$/i.test(spec)) {
        // ".../v1.2.5/weavero.xpi" is labelled by its folder, "weavero-v1.2.5.xpi" by its name.
        const base = path.basename(spec, ".xpi");
        return { label: base === "weavero" ? path.basename(path.dirname(spec)) : base, xpi: path.resolve(spec) };
    }
    const dir = path.join(out, "xpi", spec);
    const xpi = path.join(dir, "weavero.xpi");
    if (!existsSync(xpi)) {
        mkdirSync(dir, { recursive: true });
        gh(["release", "download", spec, "--pattern", "weavero.xpi", "--dir", dir, "--clobber"]);
    }
    return { label: spec, xpi };
}

/** The version in an XPI's manifest.json. The zip is read by hand (end of
 *  central directory, the entry, stored or deflated): no dependency. */
export function xpiVersion(xpi) {
    const b = readFileSync(xpi);
    let eocd = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
        if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error(xpi + " is not a zip file");
    const entries = b.readUInt16LE(eocd + 10);
    let off = b.readUInt32LE(eocd + 16);
    for (let n = 0; n < entries && b.readUInt32LE(off) === 0x02014b50; n++) {
        const method = b.readUInt16LE(off + 10), size = b.readUInt32LE(off + 20);
        const nameLen = b.readUInt16LE(off + 28), extraLen = b.readUInt16LE(off + 30), commentLen = b.readUInt16LE(off + 32);
        const local = b.readUInt32LE(off + 42);
        if (b.toString("utf8", off + 46, off + 46 + nameLen) === "manifest.json") {
            const start = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
            const raw = b.subarray(start, start + size);
            return String(JSON.parse((method === 8 ? inflateRawSync(raw) : raw).toString("utf8")).version);
        }
        off += 46 + nameLen + extraLen + commentLen;
    }
    throw new Error("no manifest.json in " + xpi);
}

/** Gecko's version order, as AddonManager applies it (Services.vc.compare,
 *  xpcom/base/nsVersionComparator.cpp): dot-separated parts, each
 *  <number a><string b><number c><extra d>; a missing string sorts AFTER any
 *  string, so 1.3.0-beta.2 < 1.3.0-dev.115 < 1.3.0-updpath.2 < 1.3.0.
 *  Negative when a is older than b. */
export function vcompare(a, b) {
    const strtol = (s) => {
        const m = /^\s*([+-]?\d+)/.exec(s);
        return m ? [parseInt(m[1], 10), s.slice(m[0].length)] : [0, s];
    };
    const parse = (part) => {
        const r = { a: 0, b: /** @type {string | null} */ (null), c: 0, d: /** @type {string | null} */ (null) };
        if (part == null || part === "") return r;
        if (part === "*") { r.a = Number.MAX_SAFE_INTEGER; return r; }
        const [na, rest] = strtol(part);
        r.a = na;
        if (rest === "") return r;
        if (rest[0] === "+") { r.a++; r.b = "pre"; return r; }
        const i = rest.search(/[0-9+-]/);
        if (i < 0) { r.b = rest; return r; }
        r.b = rest.slice(0, i);
        const [nc, extra] = strtol(rest.slice(i));
        r.c = nc;
        r.d = extra === "" ? null : extra;
        return r;
    };
    const cmpStr = (x, y) => (x === null ? (y === null ? 0 : 1) : y === null ? -1 : x < y ? -1 : x > y ? 1 : 0);
    const A = String(a).split("."), B = String(b).split(".");
    for (let i = 0; i < Math.max(A.length, B.length); i++) {
        const p = parse(A[i]), q = parse(B[i]);
        const r = (p.a - q.a) || cmpStr(p.b, q.b) || (p.c - q.c) || cmpStr(p.d, q.d);
        if (r) return r < 0 ? -1 : 1;
    }
    return 0;
}

/** A dead end on this computer for every request of the test's Zoteros: each is refused (502) and its host noted, so
 *  that nothing of a run reaches a real service, and what a start asks by itself can be read (updlog141).
 *  @returns {Promise<{ port: number, asked: string[], close: () => void }>} */
export async function noNet() {
    const asked = /** @type {string[]} */ ([]);
    const server = http.createServer((req, res) => {
        let host = "";
        try { host = new URL(String(req.url)).hostname; } catch (e) {}
        asked.push(host || "?");
        res.writeHead(502).end();
    });
    server.on("connect", (req, socket) => {
        asked.push(String(req.url).replace(/:\d+$/, ""));
        socket.on("error", () => {});
        socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    });
    await new Promise((r) => { server.listen(0, "127.0.0.1", () => r(null)); });
    const at = server.address();
    return { port: at && typeof at === "object" ? at.port : 0, asked, close: () => { server.close(); } };
}

/** prefs.js of a fresh test profile (the scaffold's test-profile prefs, plus
 *  the driver's plan, Zotero's debug store from the start, no updates, no
 *  network-heavy defaults, no speech, and a connector port of its own).
 *  WV_UPG_PREFS, a JSON object merged last, changes a pref for one run. Not the
 *  scaffold's WV_TEST_PREFS: a gate exports that one with its own connector port.
 *  Guard: test/unit/upgrade-prefs.unit.ts.
 *  @param {string} planPath @param {string} dataDir @param {number} [proxyPort] noNet's; 0: the network as it is */
export function prefsJs(planPath, dataDir, proxyPort = 0) {
    const prefs = {
        "extensions.experiments.enabled": true,
        "extensions.autoDisableScopes": 0,
        "extensions.enabledScopes": 5,
        "extensions.update.enabled": false,
        "extensions.update.autoUpdateDefault": false,
        "extensions.getAddons.cache.enabled": false,
        "xpinstall.signatures.required": false,
        "app.update.enabled": false,
        "app.update.auto": false,
        "datareporting.policy.dataSubmissionEnabled": false,
        "browser.dom.window.dump.enabled": true,
        "extensions.zotero.dataDir": dataDir,
        "extensions.zotero.useDataDir": true,
        "extensions.zotero.firstRun.skipFirefoxProfileAccessCheck": true,
        "extensions.zotero.firstRunGuidance": false,
        "extensions.zotero.firstRun2": false,
        "extensions.zotero.reportTranslationFailure": false,
        "extensions.zotero.automaticScraperUpdates": false,
        "extensions.zotero.backup.numBackups": 0,
        "extensions.zotero.sync.autoSync": false,
        "extensions.zotero.httpServer.enabled": true,
        "extensions.zotero.httpServer.port": 23141,
        "extensions.zotero.debug.store": true,
        "extensions.zotero.debug.level": 5,
        "extensions.zotero.debug.store.limit": 50000000,
        "extensions.zoteroMacWordIntegration.installed": true,
        "extensions.zoteroMacWordIntegration.skipInstallation": true,
        "extensions.zoteroWinWordIntegration.skipInstallation": true,
        "extensions.zoteroOpenOfficeIntegration.skipInstallation": true,
        "extensions.wvupgrade.plan": planPath,
        // No speech: every reader that opens asks for the computer's voices, and on Linux
        // speech-dispatcher writes its whole list (1.4 MB) to its log, in memory, at each
        // start. With this pref Gecko answers with fake voices. Not
        // media.webspeech.synth.enabled = false: the reader then never becomes ready.
        "media.webspeech.synth.test": true,
        ...(proxyPort ? {
            "network.proxy.type": 1,
            "network.proxy.http": "127.0.0.1", "network.proxy.http_port": proxyPort,
            "network.proxy.ssl": "127.0.0.1", "network.proxy.ssl_port": proxyPort,
        } : {}),
        ...JSON.parse(process.env.WV_UPG_PREFS || "{}"),
    };
    return Object.entries(prefs).map(([k, v]) => "user_pref(" + JSON.stringify(k) + ", " + JSON.stringify(v) + ");").join("\n") + "\n";
}

/** The environment of a Zotero that this script or the quit test starts. A temporary folder of its own, `dir`/tmp:
 *  Zotero unpacks its translators and styles in <temporary folder>/zotero at a first start, so two Zoteros started
 *  side by side with one temporary folder take each other's files away, and the one that loses stops on the question
 *  "unable to load translators and styles" (31 Dec 2026). On Linux a HOME of its own, `dir`/home: what
 *  Zotero writes outside its profile stays there (25 Dec 2026: a Zotero started by hand with a throwaway profile put its
 *  add-in into the real LibreOffice). Elsewhere the environment as it is: the folders do not come from HOME there.
 *  Guard: test/unit/upgrade-prefs.unit.ts.
 *  @param {string} dir @param {string} [platform] @returns {Record<string, string | undefined>} */
export function ownHome(dir, platform = process.platform) {
    const env = { ...process.env }, tmp = path.join(dir, "tmp");
    mkdirSync(tmp, { recursive: true });
    for (const k of ["TMPDIR", "TMP", "TEMP"]) env[k] = tmp;   // Linux and macOS read the first, Windows the others
    if (platform !== "linux") return env;
    const home = path.join(dir, "home"), x = path.join(env.HOME || "", ".Xauthority");
    mkdirSync(home, { recursive: true });
    if (!env.XAUTHORITY && env.HOME && existsSync(x)) env.XAUTHORITY = x;   // the screen of a run with a window
    for (const k of ["XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME"]) delete env[k];
    env.HOME = home;
    return env;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pidAlive(pid) {
    try { process.kill(pid, 0); return true; } catch (e) { return !!e && /** @type {{ code?: string }} */ (e).code === "EPERM"; }
}

/** Whether `pid` is a live process running the executable `exe`, so a kill
 *  can never reach another program that reused the pid (MJT's own Zotero is
 *  another executable). No WMI: Get-Process on Windows, ps on macOS (untested
 *  so far). Not for Linux: isOwn. */
function pidIsExe(pid, exe) {
    let p = "";
    try {
        if (process.platform === "win32") {
            const r = spawnSync("powershell", ["-NoProfile", "-NonInteractive", "-Command",
                "(Get-Process -Id " + Number(pid) + " -ErrorAction SilentlyContinue).Path"], { encoding: "utf8", timeout: 20000 });
            p = String(r.stdout || "").trim();
        }
        else p = String(spawnSync("ps", ["-o", "comm=", "-p", String(Number(pid))], { encoding: "utf8" }).stdout || "").trim();
    } catch (e) { return false; }
    if (!p) return false;
    const norm = (x) => {
        let r = x;
        try { r = realpathSync(x); } catch (e) {}
        r = path.resolve(r);
        return r.toLowerCase();
    };
    return norm(p) === norm(exe);
}

/** Whether `pid` is the Zotero this session started: the one thing profileHeld and stopOwn go by. On Linux by this
 *  session's own profile folder in its command line, whole and after "-profile": --zotero is a script there, which
 *  starts another file (zotero-bin), so the file says nothing, and a Zotero left after a timeout stayed (31 Dec 2026).
 *  Guard: test/unit/upgrade-stop.unit.ts.
 *  @param {number} pid @param {string} exe @param {string} profile */
export function isOwn(pid, exe, profile) {
    if (process.platform !== "linux") return pidIsExe(pid, exe);
    let a = [];
    try { a = readFileSync("/proc/" + Number(pid) + "/cmdline", "utf8").split("\0"); } catch (e) { return false; }
    const at = a.indexOf("-profile");
    return !!profile && at > 0 && a[at + 1] === profile;
}

/** Stops the Zotero of this session that outlived its launcher, by the pid its driver wrote, and says what was done.
 *  @param {number} pid @param {string} exe @param {string} profile @returns {{ killed: boolean, said: string }} */
export function stopOwn(pid, exe, profile) {
    if (!pid) return { killed: false, said: "this session's driver wrote no pid, nothing killed" };
    if (!isOwn(pid, exe, profile)) return { killed: false, said: "pid " + pid + " is not this session's Zotero (" + (process.platform === "linux" ? profile : exe) + "), not killed" };
    if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"]);
    else { try { process.kill(pid, "SIGKILL"); } catch (e) {} }
    return { killed: true, said: "killed pid " + pid };
}

/** Whether a Zotero still holds the profile. Windows: parent.lock cannot be
 *  removed while held. Linux: the `lock` symlink names "<host>:+<pid>".
 *  macOS keeps only the fcntl lock `.parentlock`, a file that stays after
 *  Zotero exits, so there (and as a second signal on Linux) the session's
 *  own pid is asked. */
function profileHeld(profile, pid, exe) {
    if (process.platform === "win32") {
        const lock = path.join(profile, "parent.lock");
        if (!existsSync(lock)) return false;
        try { rmSync(lock); return false; } catch (e) { return true; }
    }
    try {
        const m = readlinkSync(path.join(profile, "lock")).match(/\+(\d+)$/);
        if (m && pidAlive(Number(m[1]))) return true;
    } catch (e) {}
    return !!pid && pidAlive(pid) && isOwn(pid, exe, profile);
}

/** One Zotero session; resolves when Zotero has exited (or was killed at the timeout). */
async function session(exe, profile, dataDir, logPath, timeoutMs) {
    const t0 = Date.now();
    // This session's part of driver.log: the pid the driver writes at its start.
    const crumbs = path.join(path.dirname(logPath), "driver.log");
    let crumbFrom = 0;
    try { crumbFrom = statSync(crumbs).size; } catch (e) {}
    const crumbText = () => { try { return readFileSync(crumbs).subarray(crumbFrom).toString("utf8"); } catch (e) { return ""; } };
    const ownPid = () => {
        const m = crumbText().match(/start pid=(\d+)/g);
        return m ? Number(m[m.length - 1].replace(/\D+/g, "")) : 0;
    };
    const child = spawn(exe, ["-profile", profile, "-no-remote", "-purgecaches", "--dataDir", dataDir], {
        env: { ...ownHome(path.dirname(profile)), MOZ_CRASHREPORTER_DISABLE: "1" }, stdio: ["ignore", "pipe", "pipe"],
    });
    const chunks = [];
    child.stdout.on("data", (d) => chunks.push(d));
    child.stderr.on("data", (d) => chunks.push(d));
    let timedOut = false;
    const code = await new Promise((resolve) => {
        const t = setTimeout(() => {
            timedOut = true;
            if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
            else child.kill("SIGKILL");
        }, timeoutMs);
        child.on("exit", (c) => { clearTimeout(t); resolve(c); });
        child.on("error", (e) => { clearTimeout(t); chunks.push(Buffer.from("spawn failed: " + e + "\n")); resolve(-1); });
    });
    writeFileSync(logPath, Buffer.concat(chunks));
    // The launcher has exited; the profile must be free before the next
    // session. A Zotero still holding it (seen once on Zotero 11: the launcher
    // gone, the browser process left running after the driver's quit) is
    // waited for (180 x 0.5 s = 90 s), then killed by the pid THIS session's
    // driver wrote -- only when that pid is still this session's Zotero (isOwn) --
    // and reported.
    const held = () => profileHeld(profile, process.platform === "win32" ? 0 : ownPid(), exe);
    let lingered = null;
    for (let i = 0; i < 180 && held(); i++) await sleep(500);
    if (held()) {
        const stop = stopOwn(ownPid(), exe, profile);
        lingered = "Zotero still held the profile 90 s after its launcher exited; " + stop.said;
        for (let i = 0; stop.killed && i < 40 && held(); i++) await sleep(500);
    }
    // The question Zotero stopped on, as the driver noted it: told even when no results were written.
    const asked = crumbText().match(/ (Zotero stopped on a question: .*)/);
    return { code, timedOut, lingered, dialog: asked ? asked[1] : null, ms: Date.now() - t0 };
}

/** The checks a phase ("live" | "restart") must have run, by name
 *  (check.upgrade.js): the fixed ones, a read-back per seeded store, a record
 *  diff per seeded data file, the update-backup checks when the new version
 *  is 1.3.0 or later or a backup was seeded. */
export function requiredChecks(seedRes, phase, toVersion) {
    const seeded = seedRes.checks.filter((c) => c.ok && /^seed /.test(c.name)).map((c) => {
        let d = null;
        try { d = JSON.parse(c.detail); } catch (e) {}
        return { store: c.name.slice(5), file: d && typeof d.file === "string" ? d.file : null };
    });
    const P = (n) => phase + ": " + n;
    const req = ["the seed and the update are on record", "the new version is installed and active",
        "the running instance is the new version", "init threw nothing",
        "every seeded data file was in the copy before the update and compared", "every user-set pref kept",
        "no console error from Weavero", "the debug output was captured", "no Weavero error in the debug output"].map(P);
    if (phase === "live") req.push(P("installed as an update of the previous version"));
    const mm = (String(toVersion).match(/^(\d+)\.(\d+)/) || []).slice(1).map(Number);
    const backupsDue = mm.length === 2 && (mm[0] > 1 || (mm[0] === 1 && mm[1] >= 3));
    for (const s of seeded) {
        if (s.store === "backups") {
            req.push(P("the manual backup made before the update is still there"), P("the update backup names the version updated from"));
        }
        else req.push(P("reads back: " + s.store));
        if (s.file) req.push(P("no record lost or changed: " + s.file));
    }
    if (backupsDue || seeded.some((s) => s.store === "backups")) {
        req.push(P("one update backup, valid, to the new version"), P("the update backup holds the data files as they were before the update"));
    }
    return [...new Set(req)];
}

async function runPair(exe, from, toXpi, toVersion, timeoutMs, net) {
    // "z11-runner", "z10-test"...: the folder naming the Zotero, else the binary's folder.
    const m = exe.replace(/\\/g, "/").match(/\/(z\d+[\w.-]*)\//i);
    const zlabel = (m ? m[1] : path.basename(path.dirname(exe))).replace(/[^A-Za-z0-9._-]/g, "_");
    const label = from.label + "__" + zlabel;
    const dir = path.join(out, label);
    rmSync(dir, { recursive: true, force: true });
    const profile = path.join(dir, "profile"), dataDir = path.join(dir, "data"), work = path.join(dir, "work");
    for (const d of [profile, dataDir, work, path.join(profile, "extensions")]) mkdirSync(d, { recursive: true });
    copyFileSync(from.xpi, path.join(profile, "extensions", WV_ID + ".xpi"));
    writeFileSync(path.join(profile, "extensions", DRIVER_ID), path.join(here, "driver"));
    const planPath = path.join(work, "plan.json");
    writeFileSync(path.join(profile, "prefs.js"), prefsJs(planPath, dataDir, net ? net.port : 0));
    const base = { label, workDir: work, statePath: path.join(work, "state.json"), toXpi: path.resolve(toXpi) };
    const t0 = Date.now();
    const result = { label, zotero: exe, from: from.label, fromVersion: from.version, fromXpi: from.xpi, to: toXpi, toVersion,
        sessions: {}, checkCounts: null, ok: false, ms: 0 };
    const raw = {};
    for (const s of ["prime", "seed", "restart"]) {
        writeFileSync(planPath, JSON.stringify({ ...base, session: s }, null, 2));
        // Zotero turns debug.store off at each start (debug.js init: a one-shot
        // pref), so it is set again before every session; the last line wins.
        appendFileSync(path.join(profile, "prefs.js"), "user_pref(\"extensions.zotero.debug.store\", true);\n");
        if (net) net.asked.length = 0;
        const run = await session(exe, profile, dataDir, path.join(work, "zotero-" + s + ".log"), timeoutMs);
        let res = null;
        try { res = JSON.parse(readFileSync(path.join(work, "results-" + s + ".json"), "utf8")); } catch (e) {}
        raw[s] = res;
        const failed = res ? res.checks.filter((c) => !c.ok) : [];
        result.sessions[s] = {
            ms: run.ms, exit: run.code, timedOut: run.timedOut, lingered: run.lingered, zotero: res && res.zotero,
            fatal: res ? (res.fatal || run.dialog || run.lingered || (run.timedOut ? "killed at the " + Math.round(timeoutMs / 60000) + "-minute timeout" : null))
                : (run.dialog || "no results file (Zotero did not run the driver, or crashed)") + (run.lingered ? "; " + run.lingered : ""),
            checks: res ? res.checks.length : 0, failed, missing: [], notes: res ? res.notes : [], upgrade: res && res.upgrade,
            versions: res && res.versions,
        };
        console.log("  " + s + ": " + (res ? res.checks.length - failed.length + "/" + res.checks.length + " checks passed" : "NO RESULTS")
            + (result.sessions[s].fatal ? ", FATAL " + String(result.sessions[s].fatal).split("\n")[0] : "")
            + " (" + Math.round(run.ms / 1000) + " s" + (run.timedOut ? ", killed at the timeout" : "")
            + (run.code !== 0 && !run.timedOut ? ", Zotero exit code " + run.code : "") + ")");
        // Told, no failure: the hosts Zotero and Weavero asked, and the check's notes on it.
        const asked = {};
        for (const h of net ? net.asked : []) asked[h] = (asked[h] || 0) + 1;
        result.sessions[s].asked = asked;
        if (Object.keys(asked).length) console.log("    asked, none let out: " + Object.entries(asked).map(([h, n]) => h + " x" + n).join(", "));
        for (const n of res ? res.notes.filter((x) => x.includes("told, no failure: ")) : []) console.log("    " + n);
        for (const f of failed) console.log("    FAIL " + f.name + "  " + String(f.detail).slice(0, 600));
        if (!res || result.sessions[s].fatal) break;
    }
    // Every check the seed calls for ran, by name; and the restart ran the
    // live checks again, all but the live-only "installed as an update".
    if (raw.seed) {
        for (const [s, phase] of [["seed", "live"], ["restart", "restart"]]) {
            if (!raw[s]) continue;
            const names = new Set(raw[s].checks.map((c) => c.name));
            const missing = requiredChecks(raw.seed, phase, toVersion).filter((n) => !names.has(n));
            result.sessions[s].missing = missing;
            for (const n of missing) console.log("    MISSING (" + s + ") " + n);
        }
        const nLive = raw.seed.checks.filter((c) => c.name.startsWith("live: ")).length;
        const nRestart = raw.restart ? raw.restart.checks.filter((c) => c.name.startsWith("restart: ")).length : null;
        result.checkCounts = { live: nLive, restart: nRestart, restartWant: nLive - 1 };
        if (nRestart !== null && nRestart !== nLive - 1) console.log("    COUNT restart ran " + nRestart + " checks, live " + nLive + " (want " + nLive + " - 1 = " + (nLive - 1) + ")");
    }
    result.ms = Date.now() - t0;
    const ss = Object.values(result.sessions);
    const counts = result.checkCounts;
    result.ok = ss.length === 3 && ss.every((x) => !x.fatal && !x.timedOut && !x.failed.length && !x.missing.length)
        && !!counts && counts.restart === counts.restartWant;
    return result;
}

async function main() {
    const zoteros = args("--zotero");
    if (!zoteros.length && envZotero()) zoteros.push(envZotero());
    if (!zoteros.length) { console.error("No Zotero: pass --zotero <exe> or set ZOTERO_PLUGIN_ZOTERO_BIN_PATH"); process.exit(2); }
    const toXpi = args("--to")[0] || path.join(repo, ".scaffold", "build", "weavero.xpi");
    if (!existsSync(toXpi)) { console.error("No new build at " + toXpi + ": run `npm run build` first or pass --to"); process.exit(2); }
    const toVersion = xpiVersion(toXpi);
    const candidates = (args("--from").length ? args("--from") : defaultFroms()).map(fromXpi)
        .map((f) => ({ ...f, version: xpiVersion(f.xpi) }));
    // Only an update: a hotfix 1.2.6 is not "updated" from 1.3.0-beta.2
    // (AddonManager would downgrade it, which no user's updater does).
    const froms = candidates.filter((f) => vcompare(f.version, toVersion) < 0);
    for (const f of candidates) {
        if (!froms.includes(f)) console.log("skip " + f.label + " (" + f.version + "): not older than the new build " + toVersion + ", a downgrade no user takes");
    }
    if (!froms.length) { console.error("No previous version older than " + toVersion + " to update from"); process.exit(2); }
    const timeoutMs = Number(args("--timeout")[0] || 8) * 60000;
    mkdirSync(out, { recursive: true });
    const results = [];
    // WV_UPG_NET=1: the real network, to see what the services answer.
    const net = process.env.WV_UPG_NET === "1" ? null : await noNet();
    for (const exe of zoteros) {
        for (const from of froms) {
            console.log("== " + from.label + " (" + from.version + ") -> " + path.basename(toXpi) + " (" + toVersion + ") on " + exe);
            results.push(await runPair(exe, from, toXpi, toVersion, timeoutMs, net));
            const r = results[results.length - 1];
            console.log("  => " + (r.ok ? "PASS" : "FAIL") + " in " + Math.round(r.ms / 1000) + " s"
                + (r.checkCounts ? " (" + r.checkCounts.live + " live + " + r.checkCounts.restart + " restart checks)" : ""));
        }
    }
    if (net) net.close();
    writeFileSync(path.join(out, "summary.json"), JSON.stringify(results, null, 2));
    console.log("summary: " + path.join(out, "summary.json"));
    for (const r of results) console.log((r.ok ? "PASS " : "FAIL ") + r.label + " (" + Math.round(r.ms / 1000) + " s)");
    process.exit(results.every((r) => r.ok) ? 0 : 1);
}

// Run as a script; imported (a check of vcompare / xpiVersion), nothing runs.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch((e) => { console.error(e); process.exit(2); });
}
