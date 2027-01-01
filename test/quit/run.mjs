#!/usr/bin/env node
// Weavero's QUIT test (`npm run test:quit`): a real Zotero really ended while Weavero's files are still being written.
// A write runs after its file's earlier ones; the quit waits for it (src/lib/store.ts "THE QUIT WAITS", 2026-12-24). The
// suite's own Zotero cannot be ended by a spec, hence a script; the rule itself: test/unit/store-quit.unit.ts.
//
// Per Zotero, one throwaway profile and data folder under .scaffold/quit/, the driver add-on (test/quit/driver) beside Weavero:
//   idle   nothing pending: how long a quit takes (told, no failure);
//   held   every file's chain held 3 s, a new state given, the quit: the new state is on the disk, in each file;
//   after  beside each file, a cut ".tmp" as a killed write leaves it: Weavero starts and reads the new state, whole;
//   starting  a new state, Weavero restarted, the quit while it still starts: the new state is on the disk, and read at the
//          next start. windows.json was written with no window in it then (Zotero 10, 2026-12-25);
//   windows, cold, back  two windows more, tabs, pins, hidden collections: Zotero closed 0 to 2.5 s after its window came, then
//          started again: nothing lost. Zotero 10 also: killed during a write (killed), windows closed by their user before
//          the quit, the last window closed on a Mac, windows.json put back by hand from the day's backup (backup);
//   docs   Zotero 10, ended by its last window's X: a tab closed before stays closed, two windows closed one after the other
//          both come back, once each, and a window closed while it still fills loses nothing;
//   limit  the chains held 25 s: the quit goes on at the limit (10 s), each file whole, its name in the log.
//
// Three parts more, each alone, in a profile of its own (31 Dec 2026):
//   --copies          documents open twice, the second copy locked, a split of another second copy: the same tabs after a restart;
//   --move-from <z>   Zotero 10 <z> quits with a window that holds only its library tab, its name and a hidden collection; --zotero, an 11, has both;
//   --tabs <n>        two main windows with 15 and 8 tabs, one paper in both: <n> starts on a quiet computer and <n> with every core
//                     busy (--burn <processes>, default 3 a core), then a session switch and back: each window has its own tabs, none twice.
//
// usage: node test/quit/run.mjs [--xpi <xpi>] [--zotero <binary>]... [--idle <n>] [--skip-limit] [--closed-only]
//   --closed-only: the "docs" part alone. --xpi default .scaffold/build/weavero.xpi; --zotero default ZOTERO_PLUGIN_ZOTERO_BIN_PATH. No window unless
//   WV_TEST_HEADED=1. Exit 0 when all passed. NEVER point it at a real profile: it makes its own.
import { spawn } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { noNet, ownHome, prefsJs } from "../upgrade/run.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, "..", "..");
/** The files, and what each holds of the new state. windows.json: the hidden collections, on Zotero 10 only (11 keeps its windows itself). */
const FILES = {
    "windows.json": null, "tab-sessions.json": "WVQ session new", "bookmarks.json": "WVQ folder new", "outlines.json": "wvq-new",
    "people.json": "WVQ note new", "citing/PERSON.json": "\"cited\":[7]",
};
/** A one-page PDF. */
const PDF = (() => {
    const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>"];
    let body = "%PDF-1.4\n", xref = "xref\n0 4\n0000000000 65535 f \n";
    objs.forEach((o, i) => { xref += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    return body + xref + "trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
})();
/** Zotero's launcher is a shell script on Linux and Zotero its child: ended as a group, or Zotero itself lives on.
 * @param {number | undefined} pid @returns {boolean} whether something was there */
const endAll = (pid) => { try { process.kill(process.platform === "win32" ? Number(pid) : -Number(pid), "SIGKILL"); return !!pid; } catch (e) { return false; } };
const args = (/** @type {string} */ n) => process.argv.flatMap((a, i) => (a === n && process.argv[i + 1] ? [process.argv[i + 1]] : []));
const sleep = (/** @type {number} */ ms) => new Promise((r) => { setTimeout(r, ms); });
let bad = 0;
/** @param {string} name @param {boolean} ok @param {unknown} [detail] */
const check = (name, ok, detail) => { if (!ok) bad++; console.log("    " + (ok ? "ok    " : "FAIL  ") + name + (ok || detail === undefined ? "" : "  " + JSON.stringify(detail).slice(0, 500))); };

/** @param {string} exe @param {string} xpi @param {number} proxyPort @param {boolean} [closedOnly] the "docs" part, in a profile of its own */
async function zotero(exe, xpi, proxyPort, closedOnly = process.argv.includes("--closed-only"), part = "") {
    const dir = path.join(repo, ".scaffold", "quit", path.basename(path.dirname(exe)).replace(/[^\w.-]/g, "_") + (closedOnly ? "-docs" : "") + (part ? "-" + part : ""));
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
        const p = spawn(/** @type {any} */ (more || {}).exe || exe, ["-profile", profile, "-no-remote", "--dataDir", data], {
            env: { ...ownHome(dir), MOZ_CRASHREPORTER_DISABLE: "1", ...(process.env.WV_TEST_HEADED === "1" ? {} : { MOZ_HEADLESS: "1" }) }, stdio: ["ignore", "pipe", "pipe"], detached: process.platform !== "win32",
        });
        const leave = () => { endAll(p.pid); };
        process.once("exit", leave);
        p.stdout.on("data", (d) => { chunks.push(d); }); p.stderr.on("data", (d) => { chunks.push(d); });
        const end = await new Promise((r) => {
            const killed = /** @type {any} */ (more || {}).killAfter;
            if (killed) { const g = setInterval(() => { if (existsSync(out + ".go")) { clearInterval(g); setTimeout(() => { endAll(p.pid); }, killed); } }, 20); }
            const t = setTimeout(() => { endAll(p.pid); r({ code: "killed after 4 min" }); }, 240000);
            p.on("exit", (code, signal) => { clearTimeout(t); r({ code: signal || code, at: Date.now() }); });
            p.on("error", (e) => { clearTimeout(t); r({ code: String(e) }); });
        });
        for (let i = 0; i < 50 && endAll(p.pid); i++) await sleep(100);   // fixed-wait: polls the end of the process group
        process.off("exit", leave);
        await sleep(1000);   // fixed-wait: the profile's lock and the last of its output, after the process is gone
        const text = Buffer.concat(chunks).toString("utf8");
        if (session === "killed") return { killed: end.code };
        writeFileSync(log, text);
        let res = /** @type {any} */ ({ error: "no results: " + log });
        try { res = JSON.parse(readFileSync(out, "utf8")); } catch (e) {}
        check(session + ": the session ran, Zotero ended by itself", !res.error && end.at > 0, [res.error, end.code]);
        // A crash after the files are closed is seen without Weavero too (Zotero 11.0, 3 of 30 quits, 2026-12-24): told only.
        if (end.code !== 0) console.log("    told, no failure: exit " + end.code);
        // A window closed while Zotero still fills it: Zotero's own "There was an error starting Zotero"; the quit goes on once it is answered.
        let alerts = "";
        try { alerts = readFileSync(out + ".alert", "utf8").trim(); } catch (e) {}
        if (alerts) { if (session === "cold") console.log("    told, no failure: Zotero's alert, answered: " + alerts.slice(0, 200)); else check(session + ": no alert", false, alerts); }
        return { ...res, text, s: (end.at - res.quitAt) / 1000 };
    };
    /** Each file against the state: "new" where `wanted`, whole always. @param {any} ids @param {string} zv @param {boolean} wanted @param {string} [w] the state's word */
    const disk = (ids, zv, wanted, w = "new") => {
        for (const [name, word] of Object.entries(FILES)) {
            if (word === null && !/^10\./.test(zv)) continue;
            const f = path.join(store, name.replace("PERSON", ids.person));
            let doc = null, text = "";
            try { text = readFileSync(f, "utf8"); doc = JSON.parse(text); } catch (e) {}
            const is = word === null ? JSON.stringify((doc && doc.anchorHidden) || "").includes("C" + ids.coll[w]) : text.includes(word.replace("new", w).replace("[7]", w === "new" ? "[7]" : "[9]"));
            if (!wanted) check(name + " is whole", !!doc);
            else check(name + " holds the last state", !!doc && is, text.slice(0, 300));
        }
    };

    const kinds = () => { try { const d = JSON.parse(readFileSync(path.join(store, "windows.json"), "utf8")); return d.windows.map((/** @type {any} */ g) => g.kind).sort().join(" ") + (d.anchorHidden ? " hidden" : ""); } catch (e) { return String(e); } };
    /** The windows, their tabs and pins, and the hidden collections: none is lost that nobody closed. Zotero 10 has them in
     *  windows.json, 11 in its own session. @param {boolean} z10 */
    const windowsKept = async (z10) => {
        const wj = path.join(store, "windows.json");
        const [one, two] = /** @type {number[]} */ ((await start("windows", { pdf: PDF })).items || []);
        const read = (/** @type {any} */ r) => /** @type {any[]} */ (r.readers || []);
        /** @param {any} r */
        const has = (r) => (r.mains || []).some((/** @type {any} */ m) => m.includes(one));
        /** @param {any} r */
        const look = (r) => JSON.stringify([(r.mains || []).map((/** @type {any} */ m, /** @type {number} */ i) => m + " pinned " + r.pins[i]).sort(), read(r).map(String).sort(), r.hidden]);
        const first = await start("back"), was = look(first), all = kinds(), full = z10 ? readFileSync(wj, "utf8") : "";
        check("fixture: two windows beside the main one, tabs and a pin in each", has(first) && (z10 ? read(first).includes(two) && first.mains.length === 2 : first.mains.length === 3) && first.mains.every((/** @type {any} */ x) => x.length) && first.pins.every((/** @type {any} */ x) => x.length), look(first));
        for (const delay of [0, 300, 700, 1000, 1300, 2500]) {
            if (z10) writeFileSync(wj, full);
            const c = await start("cold", { delay });
            const what = "Zotero closed " + delay + " ms after its window came (Weavero ready: " + c.ready + ", its windows all back: " + (c.guard === false) + ")";
            if (z10) check(what + ": the file as rich as before", kinds() === all, [all, kinds()]);
            const r = await start("back");
            check(what + ": all windows, tabs, pins and hidden collections come back", look(r) === was, [was, look(r)]);
        }
        if (!z10) return;
        for (let i = 0; i < 6; i++) {
            writeFileSync(wj, full);
            const k = await start("killed", { killAfter: 150 + 130 * i });
            check("Zotero killed during a write (" + k.killed + "): the file is whole", k.killed === "SIGKILL" && kinds() === all, [all, kinds(), k]);
        }
        const again = await start("back");
        check("the start after the kills: all of it comes back", look(again) === was, [was, look(again)]);
        // A window closed by its user, then File > Quit: what 1.4.0-beta.2 does (measured 2026-12-25), kept as it is. Within
        // 20 s a reader window noted as closed is taken for a part of the quit; a second main window is not.
        for (const [close, wait, back] of /** @type {[string, number, boolean][]} */ ([["second", 25000, false], ["second", 5000, false], ["reader", 25000, false], ["reader", 5000, true]])) {
            writeFileSync(wj, full);
            const c = await start("back", { close, wait, end: "menu" });
            const r = await start("back"), second = close === "second";
            check("the " + (second ? "second main" : "reader") + " window closed " + wait / 1000 + " s before File > Quit " + (back ? "comes back" : "does not come back") + ", the other does",
                has(c) && read(c).includes(two) && (second ? has(r) : read(r).includes(two)) === back && (second ? read(r).includes(two) : has(r)), [one, two, look(c), look(r)]);
        }
        writeFileSync(wj, full);
        await start("back", { close: "others", wait: 300, end: "last window" });
        const l = await start("back");
        console.log("    told, no failure: windows closed one after another until Zotero ends: second main back " + has(l) + ", reader back " + read(l).includes(two));
        writeFileSync(wj, full);
        const before = await start("back", { close: "all", wait: 25000, end: "menu" });
        check("the last window closed, Zotero running on 25 s (a Mac): the main window's part is kept, the closed ones are not", kinds() === "main-anchor hidden", kinds());
        const m = await start("back");
        check("the next start opens the main window alone, its tabs and hidden collections there", m.mains.length === 1 && String(m.mains[0]) === String(before.mains[0]) && !read(m).length && JSON.stringify(m.hidden) === JSON.stringify(before.hidden), [look(before), look(m)]);
        // The way back by hand from a file already emptied: the day's backup, as the release notes say.
        writeFileSync(wj, full);
        const rich = await start("back"), had = kinds(), b = await start("backup"), name = b.took && b.took.result && b.took.result.name;
        check("fixture: a daily backup", /_daily$/.test(String(name)), b.took);
        writeFileSync(wj, "{\"version\":4,\"windows\":[],\"focused\":null}");
        const lost = await start("back");
        check("fixture: the windows and the hidden collections are gone", lost.mains.length === 1 && !read(lost).length && JSON.stringify(lost.hidden) !== JSON.stringify(rich.hidden), look(lost));
        copyFileSync(path.join(store, "backups", String(name), "data", "windows.json"), wj);
        const r = await start("back");
        check("windows.json copied back from the backup, Zotero closed: all of it is there again", look(r) === look(rich) && kinds() === had, [look(rich), look(r), had, kinds()]);
    };

    /** Zotero 10 ended by the X of its last window: it says that it quits once no window is listed any more, and the file got
     *  an old document (28 Dec 2026). */
    const lastX = async () => {
        const files = [path.join(store, "windows.json"), path.join(profile, "session.json")], X = "last window";
        const d = await start("docs", { pdf: PDF, end: "menu" }), [a, b, c] = /** @type {number[]} */ (d.items || []);
        if (!/^10\./.test(d.zotero)) return;
        const full = files.map((f) => readFileSync(f)), again = () => { files.forEach((f, i) => { writeFileSync(f, full[i]); }); };
        const mains = (/** @type {any} */ r) => JSON.stringify((r.mains || []).map(String).sort());
        const all = String([a, b, c]), is = (/** @type {string[]} */ ...l) => JSON.stringify(l.sort());
        const first = await start("back", { end: "menu" });
        check("fixture: three documents in the main window", mains(first) === is(all), first.mains);
        /** @param {string} what @param {object} plan @param {string} want @param {number[]} [readers] */
        const one = async (what, plan, want, readers = []) => {
            again();
            const did = await start("back", plan), r = await start("back", { end: "menu" });
            check(what, mains(r) === want && String(r.readers) === String(readers) && did.loading !== false, { want, readers, got: mains(r), windows: r.readers, before: did.then, loading: did.loading });
        };
        await one("two tabs closed, then the window by its X: they stay closed", { load: [a, b, c], shut: [b, c], end: X }, is(String(a)));
        await one("the same with File > Quit", { load: [a, b, c], shut: [b, c], end: "menu" }, is(String(a)));
        await one("all tabs closed, then the X: none comes back", { shut: [a, b, c], end: X }, is(""));
        await one("the main window closed, the second one 3 s later: both come back, once each, though they share a document", { load: [a], second: c, close: "main", wait: 3000, end: X }, is(all, String(c)));
        await one("the second closed, the main window 3 s later: both come back, once each", { load: [a], second: c, close: "second", wait: 3000, end: X }, is(all, String(c)));
        await one("the main window closed, then File > Quit 3 s later in the second: that one alone", { second: c, close: "main", wait: 3000, end: "menu" }, is(String(c)));
        await one("the main window closed, opened again beside a reader window and closed before its tabs were back", { shut: [c], reader: c, close: "again", wait: 1500, end: "menu" }, is(String([a, b])), [c]);
        await one("a reader window closed, its document a tab again, then the X: no window of its own comes back", { shut: [c], reader: c, tab: true, end: X }, is(all));
        await one("a reader window closed, its document in the main window too, then the X: both come back", { twice: true, reader: c, close: "reader", wait: 1500, end: X }, is(all), [c]);
        for (const delay of [0, 300, 700, 1000, 1300, 2500]) {
            again();
            const cold = await start("cold", { delay, end: X }), r = await start("back", { end: "menu" });
            check("closed by its X " + delay + " ms after it came (Weavero ready: " + cold.ready + "): nothing is lost", mains(r) === is(all), r.mains);
        }
    };
    const sorted = (/** @type {any[]} */ l) => (l || []).slice().sort((x, y) => x - y);
    /** Each window's documents, in no order, the windows in none either. @param {any} r */
    const each = (r) => JSON.stringify((r.mains || []).map((/** @type {number[]} */ m) => sorted(m).join(" ")).sort());

    const copies = async () => {
        const a = await start("copies", { pdf: PDF, end: "menu" }), s = a.sides || {};
        check("fixture: the second copy locked, the other second copy and a document side by side", s.order.length === 5 && s.lock === 2 && String(s.pair) === "4,5", s);
        for (const i of [1, 2]) {
            const b = await start("back", { sides: true, end: "menu" });
            check("start " + i + ": the same tabs locked and side by side", JSON.stringify(b.sides) === JSON.stringify(s), [s, b.sides]);
        }
    };

    const move = async (/** @type {string} */ from) => {
        const a = await start("settings", { exe: from, end: "menu" });
        check("fixture: a Zotero 10, one window, its library tab alone, a name, a hidden collection", /^10\./.test(a.zotero) && String(a.mains) === "" && a.mains.length === 1 && a.names[0] === "WVQ name" && JSON.stringify(a.hidden).includes("C" + a.coll), a);
        for (const i of [1, 2]) {
            const b = await start("back", { name: "WVQ name", end: "menu" });
            check("Zotero " + b.zotero + ", start " + i + ": the name", b.names.length === 1 && b.names[0] === "WVQ name", b.names);
            check("Zotero " + b.zotero + ", start " + i + ": the hidden collection", JSON.stringify(b.hidden).includes("C" + a.coll), [a.coll, b.hidden]);
        }
    };

    const tabs = async (/** @type {number} */ times) => {
        const a = await start("tabs", { pdf: PDF, first: 15, second: 8, end: "menu" }), want = each(a), counts = "8,15";
        const n = (/** @type {any} */ r) => String(sorted((r.mains || []).map((/** @type {any[]} */ m) => m.length)));
        check("fixture: two main windows, 15 and 8 tabs", n(a) === counts, a.mains);
        /** @param {string} what @param {any} r */
        const own = (what, r) => {
            check(what + ": each window has its own tabs, none twice (" + n(r) + ")", each(r) === want, { want, got: each(r) });
            check(what + ": never one more while it was looked at (" + sorted(r.most) + ")", String(sorted(r.most)) === counts, r.most);
            if (each(r) === want && JSON.stringify(r.mains) !== JSON.stringify(a.mains)) console.log("    told, no failure: in another order: " + JSON.stringify([a.mains, r.mains]));
        };
        for (let i = 1; i <= times; i++) own("quiet, start " + i, await start("back", { watch: 8000, end: "menu" }));
        const cores = availableParallelism(), burn = Number(args("--burn")[0] || cores * 3);
        for (let i = 1; i <= times; i++) {
            const fires = Array.from({ length: burn }, () => spawn(process.execPath, ["-e", "for(;;);"], { stdio: "ignore" })), out = () => { for (const f of fires) f.kill("SIGKILL"); };
            process.once("exit", out);
            const t = Date.now();
            try { const r = await start("back", { watch: 8000, end: "menu" }); own("loaded (" + burn + " busy processes on " + cores + " cores, " + ((Date.now() - t) / 1000).toFixed(0) + " s), start " + i, r); }
            finally { out(); process.off("exit", out); }
        }
        const s = await start("switched", { watch: 8000, end: "menu" });
        check("a session of 3 and 2 tabs: those, in its two windows", JSON.stringify(sorted((s.small || []).map((/** @type {any[]} */ m) => m.length))) === "[2,3]" && each({ mains: s.small }) === each({ mains: s.wanted }) && String(sorted(s.smallMost)) === "2,3", [s.wanted, s.small, s.smallMost]);
        own("back to the first session", s);
        own("the start after the switches", await start("back", { watch: 8000, end: "menu" }));
    };
    if (part === "copies") { await copies(); return; }
    if (part === "move") { await move(args("--move-from")[0]); return; }
    if (part === "tabs") { await tabs(Number(args("--tabs")[0])); return; }
    if (closedOnly) { await lastX(); return; }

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
    /** @type {any} */ let b;
    for (const way of ["reload", "update"]) {
        b = await start("starting", { ids: h.ids, pdf: PDF, way, xpi });
        check("fixture: Weavero was still starting at the quit (" + way + ")", b.starting === true, b);
        disk(h.ids, b.zotero, true, "start");
    }
    const c = (await start("after", { ids: h.ids })).said || {};
    check("the next start reads that state", c.hidden === "start" && c.session === "WVQ session start" && c.note === "WVQ note start" && c.outlines === "wvq-start", c);
    await windowsKept(/^10\./.test(b.zotero));
    if (/^10\./.test(b.zotero)) await zotero(exe, xpi, proxyPort, true);
    if (process.argv.includes("--skip-limit")) return;
    const l = await start("held", { ids: h.ids, holdMs: 25000 });
    console.log("    a quit with writes held 25 s: " + l.s.toFixed(1) + " s");
    disk(h.ids, l.zotero, false);
    const said = (l.text.match(/\[Weavero\] quit: gave up waiting for .*/) || [""])[0];
    check("the quit went on at the limit, its log naming the files", ["tab-sessions.json", "bookmarks.json", "outlines.json", "people.json", h.ids.person + ".json"].every((f) => said.includes(f)), said);
}

// An option without what it needs would skip its starts, or run another part, and still say PASS.
for (const [name, fits, wants] of /** @type {Array<[string, (v: string) => boolean, string]>} */ ([
    ["--tabs", (v) => /^[1-9]\d*$/.test(v), "a number of starts, 1 or more"], ["--burn", (v) => /^[1-9]\d*$/.test(v), "a number of processes, 1 or more"],
    ["--move-from", (v) => existsSync(v), "the binary of a Zotero 10"]])) {
    if (process.argv.includes(name) && !(args(name).length && args(name).every(fits))) { console.error(name + " needs " + wants); process.exit(2); }
}
const zoteros = args("--zotero").length ? args("--zotero") : [process.env.ZOTERO_PLUGIN_ZOTERO_BIN_PATH || ""].filter(Boolean);
const xpi = args("--xpi")[0] || path.join(repo, ".scaffold", "build", "weavero.xpi");
if (!zoteros.length || !existsSync(xpi)) { console.error("Needs a Zotero (--zotero) and a build (" + xpi + ")"); process.exit(2); }
process.once("SIGTERM", () => { process.exit(1); });   // stopped from outside: its Zotero is ended with it ("exit" above)
const net = await noNet();
const parts = [process.argv.includes("--copies") && "copies", args("--move-from").length && "move", args("--tabs").length && "tabs"].filter(Boolean);
for (const exe of zoteros) {
    console.log("== " + exe);
    if (!parts.length) await zotero(exe, xpi, net.port);
    for (const part of parts) { console.log("  -- " + part); await zotero(exe, xpi, net.port, false, String(part)); }
}
net.close();
console.log(bad ? "FAIL: " + bad + " check(s)" : "PASS");
process.exit(bad ? 1 : 0);
