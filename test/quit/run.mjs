#!/usr/bin/env node
// Weavero's QUIT test (`npm run test:quit`): a real Zotero really ended while Weavero's files are still being written.
// A write runs after its file's earlier ones; the quit waits for it (src/lib/store.ts "THE QUIT WAITS", 2026-12-24). The
// suite's own Zotero cannot be ended by a spec, hence a script; the rule itself: test/unit/store-quit.unit.ts.
//
// Per Zotero, one throwaway profile and data folder under .scaffold/quit/, the driver add-on (test/quit/driver) beside Weavero:
//   idle   nothing pending: how long a quit takes (told, no failure);
//   held   every file's chain held 3 s, a new state given, the quit: the new state is on the disk, in each file;
//   after  beside each file, a cut ".tmp" as a killed write leaves it: Weavero starts and reads the new state, whole;
//   limit  the chains held 25 s: the quit goes on at the limit (10 s), each file whole, its name in the log.
//
// usage: node test/quit/run.mjs [--xpi <xpi>] [--zotero <binary>]... [--idle <n>] [--skip-limit]
//   --xpi default .scaffold/build/weavero.xpi; --zotero default ZOTERO_PLUGIN_ZOTERO_BIN_PATH. No window unless
//   WV_TEST_HEADED=1. Exit 0 when all passed. NEVER point it at a real profile: it makes its own.
import { spawn } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { noNet, prefsJs } from "../upgrade/run.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, "..", "..");
/** The files, and what each holds of the new state. windows.json: the hidden collections, on Zotero 10 only (11 keeps its windows itself). */
const FILES = {
    "windows.json": null, "tab-sessions.json": "WVQ session new", "bookmarks.json": "WVQ folder new", "outlines.json": "wvq-new",
    "people.json": "WVQ note new", "citing/PERSON.json": "\"cited\":[7]",
};
const args = (/** @type {string} */ n) => process.argv.flatMap((a, i) => (a === n && process.argv[i + 1] ? [process.argv[i + 1]] : []));
const sleep = (/** @type {number} */ ms) => new Promise((r) => { setTimeout(r, ms); });
let bad = 0;
/** @param {string} name @param {boolean} ok @param {unknown} [detail] */
const check = (name, ok, detail) => { if (!ok) bad++; console.log("    " + (ok ? "ok    " : "FAIL  ") + name + (ok || detail === undefined ? "" : "  " + JSON.stringify(detail).slice(0, 500))); };

/** @param {string} exe @param {string} xpi @param {number} proxyPort */
async function zotero(exe, xpi, proxyPort) {
    const dir = path.join(repo, ".scaffold", "quit", path.basename(path.dirname(exe)).replace(/[^\w.-]/g, "_"));
    rmSync(dir, { recursive: true, force: true });
    const profile = path.join(dir, "profile"), data = path.join(dir, "data"), store = path.join(data, "weavero"), plan = path.join(dir, "plan.json");
    for (const d of [path.join(profile, "extensions"), data]) mkdirSync(d, { recursive: true });
    copyFileSync(xpi, path.join(profile, "extensions", "weavero@mjthoraval.xpi"));
    writeFileSync(path.join(profile, "extensions", "weavero-quit-driver@mjthoraval"), path.join(here, "driver"));
    writeFileSync(path.join(profile, "prefs.js"), prefsJs(plan, data, proxyPort));
    let n = 0;
    /** One start of Zotero, ended by the driver. @param {string} session @param {object} [more] */
    const start = async (session, more) => {
        const out = path.join(dir, ++n + "-" + session + ".json"), log = out.replace(/json$/, "log");
        writeFileSync(plan, JSON.stringify({ session, out, files: Object.keys(FILES), ...more }));
        appendFileSync(path.join(profile, "prefs.js"), "user_pref(\"extensions.zotero.debug.log\", true);\n");
        const chunks = /** @type {Buffer[]} */ ([]);
        const p = spawn(exe, ["-profile", profile, "-no-remote", "--dataDir", data], {
            env: { ...process.env, MOZ_CRASHREPORTER_DISABLE: "1", ...(process.env.WV_TEST_HEADED === "1" ? {} : { MOZ_HEADLESS: "1" }) }, stdio: ["ignore", "pipe", "pipe"],
        });
        p.stdout.on("data", (d) => { chunks.push(d); }); p.stderr.on("data", (d) => { chunks.push(d); });
        const end = await new Promise((r) => {
            const t = setTimeout(() => { p.kill("SIGKILL"); r({ code: "killed after 4 min" }); }, 240000);
            p.on("exit", (code, signal) => { clearTimeout(t); r({ code: signal || code, at: Date.now() }); });
            p.on("error", (e) => { clearTimeout(t); r({ code: String(e) }); });
        });
        await sleep(1000);   // fixed-wait: the profile's lock and the last of its output, after the process is gone
        const text = Buffer.concat(chunks).toString("utf8");
        writeFileSync(log, text);
        let res = /** @type {any} */ ({ error: "no results: " + log });
        try { res = JSON.parse(readFileSync(out, "utf8")); } catch (e) {}
        check(session + ": the session ran, Zotero ended by itself", !res.error && end.at > 0, [res.error, end.code]);
        // A crash after the files are closed is seen without Weavero too (Zotero 11.0, 3 of 30 quits, 2026-12-24): told only.
        if (end.code !== 0) console.log("    told, no failure: exit " + end.code);
        return { ...res, text, s: (end.at - res.quitAt) / 1000 };
    };
    /** Each file against the state: "new" where `wanted`, whole always. @param {any} ids @param {string} zv @param {boolean} wanted */
    const disk = (ids, zv, wanted) => {
        for (const [name, word] of Object.entries(FILES)) {
            if (word === null && !/^10\./.test(zv)) continue;
            const f = path.join(store, name.replace("PERSON", ids.person));
            let doc = null, text = "";
            try { text = readFileSync(f, "utf8"); doc = JSON.parse(text); } catch (e) {}
            const is = word === null ? JSON.stringify((doc && doc.anchorHidden) || "").includes("C" + ids.coll.new) : text.includes(word);
            if (!wanted) check(name + " is whole", !!doc);
            else check(name + " holds the last state", !!doc && is, text.slice(0, 300));
        }
    };

    const idle = [];
    for (let i = 0; i < Number(args("--idle")[0] || 1); i++) idle.push((await start("idle")).s);
    console.log("    a quit with nothing pending: " + idle.map((s) => s.toFixed(1)).join(", ") + " s");
    const h = await start("held", { holdMs: 3000 });
    if (!h.ids) return;
    console.log("    Zotero " + h.zotero + ", Weavero " + h.weavero + "; a quit with writes held 3 s: " + h.s.toFixed(1) + " s");
    disk(h.ids, h.zotero, true);
    check("people.json holds the tags too", readFileSync(path.join(store, "people.json"), "utf8").includes("WVQ tag new"));
    for (const name of Object.keys(FILES)) writeFileSync(path.join(store, name.replace("PERSON", h.ids.person)) + ".tmp", "{\"people\":[{\"id\":\"wvq-cut\",\"no");
    const a = await start("after", { ids: h.ids });
    check("the next start reads the last state, never the cut .tmp", JSON.stringify(a.said) === JSON.stringify({
        hidden: "new", session: "WVQ session new", bookmarks: ["WVQ folder old", "WVQ folder new"], outlines: "wvq-new", note: "WVQ note new", tags: ["WVQ tag new"], citing: [7],
    }), a.said);
    if (process.argv.includes("--skip-limit")) return;
    const l = await start("held", { ids: h.ids, holdMs: 25000 });
    console.log("    a quit with writes held 25 s: " + l.s.toFixed(1) + " s");
    disk(h.ids, l.zotero, false);
    const said = (l.text.match(/\[Weavero\] quit: gave up waiting for .*/) || [""])[0];
    check("the quit went on at the limit, its log naming the files", ["tab-sessions.json", "bookmarks.json", "outlines.json", "people.json", h.ids.person + ".json"].every((f) => said.includes(f)), said);
}

const zoteros = args("--zotero").length ? args("--zotero") : [process.env.ZOTERO_PLUGIN_ZOTERO_BIN_PATH || ""].filter(Boolean);
const xpi = args("--xpi")[0] || path.join(repo, ".scaffold", "build", "weavero.xpi");
if (!zoteros.length || !existsSync(xpi)) { console.error("Needs a Zotero (--zotero) and a build (" + xpi + ")"); process.exit(2); }
const net = await noNet();
for (const exe of zoteros) { console.log("== " + exe); await zotero(exe, xpi, net.port); }
net.close();
console.log(bad ? "FAIL: " + bad + " check(s)" : "PASS");
process.exit(bad ? 1 : 0);
