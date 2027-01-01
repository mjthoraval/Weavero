import { wvSetBoolAttr } from "../lib/dom";
import { wvNativeWindows } from "../lib/windows";
import { wvStr } from "../lib/l10n";
import { wvNumberTyped } from "../lib/number-field";
import { wvLivePlugin } from "../lib/live";
import { WvKeyAnswer, WvKeyVerdict } from "../lib/key-check";
import { WV_KEY_SERVICES, WV_KEY_SERVICE_IDS, WvKeyService } from "../lib/key-services";
import { wvOaKeyClean } from "../lib/openalex";
import { wvPrErrText } from "../lib/prefs-reset";
import { wvBkDrawLines, wvBkEscapeCloses, wvBkNameDate as nameDate } from "../lib/prefs-backups";
import { wvFdMoveCanUndo, wvFdRefusalOf } from "../lib/feeds-follow";
import type { WvFdYou } from "../lib/feeds-follow";
import { wvHanShown } from "../lib/people-han";
import { WV_NET_TODAY_PREF, wvNetCounts } from "../lib/net-gate";
import { wvNetName } from "../lib/net-sources";
import { WV_CR_MAIL_PREF, wvCrMailClean } from "../lib/crossref-mail";

/** The plugin members bindPrefChoices calls (prefs-table.ts). */
interface WvPrefChoiceHost {
    _wvPrefsTable?: () => Record<string, { choice?: string }>;
    _wvPrefChoiceSet?: (key: string, on: boolean) => void;
}

/** What Settings -> Updates calls on the plugin (modules/updates.ts). */
interface WvUpdEntryLike { version: string }
/** The user's own keys (key-check.ts, service-keys.ts), as their fields call them. */
interface WvKeyPrefsHost {
    _wvKeyCheck(service: WvKeyService, onWait?: (ms: number) => void, stopped?: () => boolean): Promise<WvKeyAnswer>;
    _wvKeyLast(service: WvKeyService): { at: number; state: WvKeyVerdict } | null;
    _wvBkDateText(ms: number): string;
    _wvKeyText(service: WvKeyService): string;
    _wvKeyState(service: WvKeyService): string;
    _wvKeyHas(service: WvKeyService): boolean;
    _wvKeyKeptText(service: WvKeyService): string;
    _wvKeyPut(service: WvKeyService, text: string): Promise<void>;
    _wvKeyUnlock(service: WvKeyService, again?: boolean): Promise<void>;
    _wvKeyWatch(fn: (s: string) => void): () => void;
    _wvAdsNow(): { there: boolean; left: number | null }; _wvAdsPane(doc: Document): void;
}
interface WvUpdPrefsHost {
    _wvUpdStatus(): {
        installed: string; kind: string; beta: boolean; checking: boolean; lastCheck: number; lastResult: string;
        choice: { action: string; reason: string; entry: WvUpdEntryLike | null } | null;
        installFailed: string;
    };
    /** The end of the install under way (modules/updates.ts). */
    _wvUpdInstallEnd?: Promise<boolean>;
    _wvUpdIssueUrl(): string;
    _wvUpdSetBeta(on: boolean, win?: unknown): Promise<boolean>;
    _wvUpdCheck(o: { manual?: boolean }): Promise<unknown>;
    _wvUpdInstallOffered(): Promise<boolean>;
    _wvBkDateText?(ms: number): string;
}

/** A Settings checkbox of a `choice` row, marked once bound. */
type WvChoiceBox = Element & { checked?: boolean; _wvChoiceBound?: boolean };

/** A G5 group's aggregate checkbox (XUL), marked once bound. */
type WvG5Box = Element & { checked: boolean; _wvG5Bound?: boolean };
/** A G5 aggregate box: a group's (key g5-...) or a sub-group's tick (g11-...), the
 *  switches it covers, and for a group its sub-groups' boxes. */
type WvAggBox = { id: string; cb: WvG5Box; keys: string[]; subs: WvAggBox[] };

/** What Settings -> Feeds calls on the plugin (modules/feeds.ts, modules/people.ts). */
interface FdPrefsPlugin {
    _wvFdSettingsGet(): Promise<{ move?: { at: string; starred: string[]; created: string[]; forms: unknown[]; ask: string[]; seen: string[]; checked?: string[] } | null }>;
    _wvFdMovePlan(): Promise<{ follow: Array<{ name: string }>; create: string[]; ask: Array<{ name: string }>; already: Array<{ name: string }>; forms: string[]; noSelf: string[]; joinNames: string[]; sig: string; due: boolean; blocked: string; askOpen: string[]; askLost: string[] }>;
    _wvFdMoveApply(expect?: string): Promise<unknown>;
    _wvFdBand(): Promise<{ you: WvFdYou; peopleOn: boolean; offFollowed: number }>;
    _wvFdMoveUndo(): Promise<unknown>;
    _wvFdAlertsOpen(from: Window | null): unknown;
    _wvPeopleLoad(): Promise<Array<{ self?: boolean; last?: string; first?: string }>>;
    _wvPeopleOn(): boolean;
    _wvPeopleTabOpen(win: Window, opts: object): unknown;
}

/** The tick guard's memory (C, MJT 2026-12-10 03:53): box key -> the switches that were
 *  on when it was unticked. */
const WV_AGG_MEM_PREF = "weavero._g5AggOn";
/** Above 0 while wvAggSwitch writes: the pref observers then know the write is the box's. */
let WV_AGG_WRITING = 0;

/** A switch as its feature reads it (prefs-table.ts _wvPref): unset = on, and a row read
 *  as strings (newMainWindow, compactTitleBar) holding the text "false" = off. Read with
 *  `!!v` that text counted as on: the box showed the switch ticked, and its untick
 *  remembered it as one to turn back on (pre-merge review of g5cf-m, 2026-12-11). */
function wvAggIsOn(k: string): boolean {
    try {
        const v = Zotero.Prefs.get("weavero." + k);
        if (v === undefined) return true;
        if (typeof v === "string") return v.toLowerCase() !== "false";
        return !!v;
    }
    catch (e) { return true; }
}

/** Whether a switch is on by default (enableAppLinks is not): read on the default branch. */
function wvAggDefOn(k: string): boolean {
    try {
        const d = Services.prefs.getDefaultBranch("extensions.zotero.weavero.");
        const t = d.getPrefType(k);
        if (t === d.PREF_BOOL) return d.getBoolPref(k);
        if (t === d.PREF_STRING) return d.getStringPref(k).toLowerCase() !== "false";
    }
    catch (e) {}
    return true;
}

function wvAggMemRead(): Record<string, string[]> {
    try {
        const v: unknown = Zotero.Prefs.get(WV_AGG_MEM_PREF);
        const o: unknown = typeof v === "string" && v ? JSON.parse(v) : {};
        const out: Record<string, string[]> = {};
        if (o && typeof o === "object") {
            for (const [k, a] of Object.entries(o as Record<string, unknown>)) {
                if (Array.isArray(a)) out[k] = a.filter((x): x is string => typeof x === "string");
            }
        }
        return out;
    }
    catch (e) { return {}; }
}

function wvAggMemWrite(m: Record<string, string[]>) {
    try {
        if (Object.keys(m).length) Zotero.Prefs.set(WV_AGG_MEM_PREF, JSON.stringify(m));
        else Zotero.Prefs.clear(WV_AGG_MEM_PREF);
    }
    catch (e) { Zotero.debug("[Weavero] g5 memory write err: " + (e instanceof Error ? e.message : String(e as string))); }
}

/** A change by hand: the boxes named forget their memory. */
function wvAggForget(ids: string[]) {
    const m = wvAggMemRead();
    let changed = false;
    for (const id of ids) if (id in m) { delete m[id]; changed = true; }
    if (changed) wvAggMemWrite(m);
}

/** THE off / on of a G5 box, a group's or a sub-group's (setg5.9; guard C, MJT
 *  2026-12-10 03:53 "C alone"). Off: remember the switches that are on (the box's own
 *  key; for a group, each sub-group's part too), then turn every switch off. On: turn
 *  back on what the box remembered, or, when it remembers nothing, every switch that is
 *  on by default -- app links are the user's own choice, and a group switched off by the
 *  G5 migration left no memory (review 2026-12-18) -- or all of them when none is (a band
 *  of one switch is that switch); the memories it used go. */
function wvAggSwitch(b: WvAggBox, on: boolean) {
    const m = wvAggMemRead();
    let target: string[];
    if (!on) {
        const was = b.keys.filter(wvAggIsOn);
        if (was.length) m[b.id] = was;
        for (const s of b.subs) {
            const part = s.keys.filter(k => was.includes(k));
            if (part.length) m[s.id] = part;
        }
        target = [];
    }
    else {
        const back = (m[b.id] || []).filter(k => b.keys.includes(k));
        const def = b.keys.filter(wvAggDefOn);
        target = back.length ? back : def.length ? def : b.keys.slice();
        delete m[b.id];
        for (const s of b.subs) {
            if (s.keys.some(k => target.includes(k))) delete m[s.id];
        }
    }
    WV_AGG_WRITING++;
    try {
        for (const k of b.keys) {
            const v = target.includes(k);
            if (wvAggIsOn(k) === v) continue;
            try { Zotero.Prefs.set("weavero." + k, v); }
            catch (e) { Zotero.debug("[Weavero] g5 write err " + k + ": " + (e instanceof Error ? e.message : String(e as string))); }
        }
    }
    finally { WV_AGG_WRITING--; }
    wvAggMemWrite(m);
}
/** The info button and its XUL arrow panel. */
type WvInfoBtn = Element & { _wvInfoBound?: boolean };
type WvInfoPanel = Element & {
    state: string;
    openPopup(anchor: Element, position: string, x: number, y: number, isContext: boolean, attributesOverride: boolean): void;
    hidePopup(): void;
};

// Module: preferences pane binding script.
//
// The pane is a native XUL fragment (see prefs.html). Zotero injects it
// DIRECTLY into the Settings window (plugin panes are parsed defaultXUL=true,
// not loaded in an iframe), and runs this script in a Cu.Sandbox whose
// sandboxPrototype IS that window — so `document` is the Settings window's
// document and our pane content lives in it.
//
// Native `<checkbox preference="extensions.zotero.weavero.X" native="true">`
// is two-way bound by Zotero automatically (defaults are registered on the
// default branch by WeaveroPlugin._wvRegisterDefaultPrefs() at startup), so
// this script no longer binds the checkboxes. It only covers the three things
// native binding can't:
//   1. the Display-mode radiogroup  <->  the boolean `weavero.inlineLinks` pref
//   2. the inline/icon dual-write (one "URLs"/"Markdown"/"App links" toggle
//      writes both the inline- and icon-mode prefs)
//   3. master -> children grey-out (fade a section body when its master is off)
//
// Bundled via esbuild from src/prefs/index.ts to addon/prefs.js (the name
// Zotero looks up). esbuild's IIFE wrapper replaces the old `(function(){…})()`.

    const PREFIX = "extensions.zotero.weavero.";

    function dbg(msg) {
        try { Zotero.debug("[Weavero][prefs] " + msg); } catch (e) {}
    }
    dbg("script loaded");

    /** The controls this script binds by hand read their pref once, when bound
     *  (Zotero's `preference=` elements follow a change by themselves). Each
     *  registers here how to read it again: a reset or a restore of the settings
     *  (bindPrefsReset) changes many prefs while the pane is open. */
    const resyncs: Array<() => void> = [];
    function resyncAll() {
        for (const fn of resyncs) {
            try { fn(); } catch (e) { dbg("resync err: " + wvPrErrText(e)); }
        }
    }

    /** Display-mode radiogroup <-> boolean pref `weavero.inlineLinks`
     *  (true = Inline, false = Icon & popup). Can't use native `preference=`
     *  binding because the pref is a boolean and radio values are strings. */
    function bindMode(rg) {
        if (!rg || rg._wvBound) return;
        rg._wvBound = true;
        const read = () => {
            let inline = true;
            try {
                const v = Zotero.Prefs.get("weavero.inlineLinks");
                inline = v === undefined ? true : !!v;
            } catch (e) {}
            rg.value = inline ? "inline" : "icon";
        };
        read();
        resyncs.push(read);
        const write = () => {
            try { Zotero.Prefs.set("weavero.inlineLinks", rg.value === "inline"); }
            catch (e) { dbg("mode write err: " + e); }
        };
        rg.addEventListener("select", write);
        rg.addEventListener("command", write);
    }

    /** Radiogroup <-> char pref binding. Native `preference=` binding
     *  can't be used for these: the values are strings, not bools. */
    function bindCharRadio(rg, key, allowed, dflt) {
        if (!rg || rg._wvBound) return;
        rg._wvBound = true;
        const read = () => {
            let v = dflt;
            try {
                const p = Zotero.Prefs.get(key);
                if (allowed.includes(p)) v = p;
            } catch (e) {}
            rg.value = v;
        };
        read();
        resyncs.push(read);
        const write = () => {
            try { Zotero.Prefs.set(key, allowed.includes(rg.value) ? rg.value : dflt); }
            catch (e) { dbg(key + " write err: " + e); }
        };
        rg.addEventListener("select", write);
        rg.addEventListener("command", write);
    }

    /** New Fluent arguments for a pane element, keeping its id (weavero.ftl;
     *  the pane links the file). The pane's strings are Fluent messages, so
     *  a label that follows a setting is re-pointed, never overwritten: an
     *  English label written here would race the pane's own translation. */
    function setL10n(el, id, args) {
        if (!el) return;
        try {
            const l10n = el.ownerDocument && el.ownerDocument.l10n;
            if (l10n) l10n.setAttributes(el, id || el.getAttribute("data-l10n-id"), args);
        } catch (e) { dbg("l10n set err: " + e); }
    }

    /** A number <input> <-> int pref, clamped to [min, max]; left empty, it shows the saved one again. `unit` is the
     *  span after the box ("lines", "levels"): its plural follows the number. */
    function bindIntInput(inp, key, min, max, dflt, unit?) {
        if (!inp || inp._wvBound) return;
        inp._wvBound = true;
        const read = () => {
            let v = dflt;
            try { const p = parseInt(String(Zotero.Prefs.get(key)), 10); if (p >= min && p <= max) v = p; } catch (e) {}
            inp.value = String(v);
            setL10n(unit, null, { count: v });
        };
        read();
        resyncs.push(read);
        const write = () => {
            const n = wvNumberTyped(inp.value, min, max);
            if (n !== null) try { Zotero.Prefs.set(key, n); } catch (e) { dbg(key + " write err: " + e); }
            read();
        };
        inp.addEventListener("change", write);
    }

    /** A service's key field (OpenAlex's, oakey140; Semantic Scholar's, srcauto140; the table: lib/key-services.ts):
     *  masked (type="password", as Zotero's own file-sync password), handed over trimmed on change, and when Settings
     *  closes with a key typed and the field not left; never logged. Zotero's key store keeps it (service-keys.ts,
     *  keystore141), asked for it when the field is shown; the "-kept" line says when it could not. The field is empty
     *  then, so an empty field is no word of the user's: the button after that line removes such a key. Under the field, what
     *  the service said of the key (keycheck140; key-check.ts _wvKeyCheck): asked once a key was put or changed (on leaving
     *  the field, or Enter) and by the button beside it, Stop meanwhile; when Settings opens nothing is asked, the last
     *  answer is shown with its date. The key's page opens in the browser (Zotero.launchURL): a plain click would navigate
     *  the Settings window. */
    /** The user's address for Crossref: kept when it is one, or empty; anything else is said under the field and not kept, nor
     *  the address before it. */
    function bindCrossrefMail(doc: Document) {
        const inp = doc.getElementById("wv-cr-mail") as (HTMLInputElement & { _wvBound?: boolean }) | null, line = doc.getElementById("wv-cr-mail-state");
        if (!inp || !line || inp._wvBound) return;
        inp._wvBound = true;
        const kept = (): string => wvCrMailClean(Zotero.Prefs.get(WV_CR_MAIL_PREF));
        const say = (bad: boolean) => {
            line.setAttribute("data-state", bad ? "refused" : "");
            line.textContent = bad ? wvStr("weavero-pref-crossref-mail-bad", null, null) : "";
            if (bad) inp.setAttribute("aria-invalid", "true"); else inp.removeAttribute("aria-invalid");
        };
        const read = () => { inp.value = kept(); say(false); };
        const write = () => {
            const typed = inp.value.trim(), v = wvCrMailClean(typed);
            inp.value = typed;
            if (v !== kept()) Zotero.Prefs.set(WV_CR_MAIL_PREF, v);
            say(!!typed && !v);
        };
        read();
        resyncs.push(read);
        inp.addEventListener("change", write);
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter") write(); });
    }

    function bindServiceKey(doc: Document, service: WvKeyService) {
        const id = WV_KEY_SERVICES[service].field;
        const inp = doc.getElementById(id) as (HTMLInputElement & { _wvBound?: boolean }) | null;
        const btn = doc.getElementById(id + "-check") as HTMLButtonElement | null;
        const drop = doc.getElementById(id + "-remove") as HTMLButtonElement | null;
        const line = doc.getElementById(id + "-state"), kept = doc.getElementById(id + "-kept"), desc = doc.getElementById(id + "-desc");
        if (!inp || !btn || !line || !kept || inp._wvBound) return;
        inp._wvBound = true;
        const P = () => wvLivePlugin() as WvKeyPrefsHost | null;
        const stored = (): string => { const p = P(); return p ? p._wvKeyText(service) : ""; };
        const shut = (): boolean => { const p = P(); return !!p && p._wvKeyState(service) === "shut"; };
        /** Kept, and not to be opened: nothing of it in the field. */
        const unopened = (): boolean => { const p = P(); return !!p && !inp.value.trim() && ["lost", "shut"].includes(p._wvKeyState(service)); };
        const name = WV_KEY_SERVICES[service].name;
        /** The check under way. */
        let run: { stop: boolean } | null = null;
        const say = (text: string, state = "") => { line.setAttribute("data-state", state); if (line.textContent !== text) line.textContent = text; };
        const words = (a: WvKeyAnswer): string => (a.state === "refused" ? wvStr("weavero-key-refused", { service: name }, null)
            : wvStr("weavero-pref-key-state", { state: a.state === "ok" && a.left !== null ? "left" : a.state, service: name, left: a.left || 0 }, null));
        const button = () => {
            btn.hidden = !inp.value.trim() && !run && !shut();
            setL10n(btn, run ? "weavero-people-build-stop" : "weavero-pref-key-check", null);
            if (drop) drop.hidden = !unopened();
        };
        /** The key the answer line speaks of: the store being done with that key changes nothing the service said. */
        let told: string | null = null;
        /** How the key is kept, when it is not as it should be: at once, also while the service is being asked. */
        const keeping = () => {
            const p = P(), how = p ? p._wvKeyKeptText(service) : "";
            if (kept.textContent !== how) kept.textContent = how;
        };
        /** The last answer to this key, with its date; nothing for a key never answered, or none. */
        const last = () => {
            const p = P(), v = told = stored(), l = p && v ? p._wvKeyLast(service) : null;
            if (v && !wvOaKeyClean(v)) say(wvStr("weavero-pref-key-state", { state: "shape", service: name, left: 0 }, null), "refused");
            else if (p && l) say(wvStr("weavero-pref-key-checked", { said: words({ state: l.state, left: null }), date: p._wvBkDateText(l.at) }, null), l.state);
            else say("");
        };
        const check = () => {
            const p = P();
            if (run) run.stop = true;
            run = null;
            // Kept, and the store did not answer: it is asked again, then the key is checked.
            if (p && shut() && !inp.value.trim()) {
                p._wvKeyUnlock(service, true).then(() => { read(); if (stored()) check(); }, () => { dbg("key unlock err"); });
                return;
            }
            if (!p || !wvOaKeyClean(stored())) { last(); button(); return; }
            const me = { stop: false };
            run = me;
            say(wvStr("weavero-pref-key-state", { state: "checking", service: name, left: 0 }, null), "checking");
            button();
            p._wvKeyCheck(service, (ms) => {
                if (run === me) say(wvStr("weavero-people-ds-asking", { source: name, wait: "yes", seconds: Math.round(ms / 1000) }, null), "busy");
            }, () => me.stop).catch((): WvKeyAnswer => ({ state: "unreachable", left: null })).then((a) => {
                // Another check began, or the key changed meanwhile.
                if (run && run !== me) return;
                run = null;
                if (a.state === "stopped") last();
                else { told = stored(); say(words(a), a.state); }
                button();
            }).catch(() => { dbg("key check err"); });
        };
        /** What the field held when it was last filled: another text in it is the user's own, typed. */
        let shown = "";
        const read = () => {
            const v = stored();
            if (inp.value !== v) inp.value = v;
            shown = v;
            follow();
        };
        const follow = () => { keeping(); if (!run && told !== stored()) last(); button(); };
        read();
        resyncs.push(() => { told = null; read(); });
        // Opened or stored since: shown, unless the user is typing another one.
        const p0 = P();
        const unwatch = p0 ? p0._wvKeyWatch((s) => { if (s !== service) return; if (inp.value === shown) read(); else follow(); }) : null;
        if (p0) p0._wvKeyUnlock(service).catch(() => { dbg("key unlock err"); });
        /** The field's key written, and asked about, when it is another one. */
        const write = (): boolean => {
            const v = String(inp.value || "").trim();
            inp.value = v;
            const p = P();
            if (!p || v === stored()) { button(); return false; }
            shown = v;
            p._wvKeyPut(service, v).catch(() => { dbg("key write failed"); });
            check();
            return true;
        };
        inp.addEventListener("change", write);
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter") write(); });
        inp.addEventListener("input", button);
        // A press on the button takes the focus from the field, which writes a new key and starts its check: that click is
        // not a Stop. `pressed`: the check under way when the button went down (undefined: a key or a screen reader).
        let pressed: { stop: boolean } | null | undefined;
        btn.addEventListener("mousedown", () => { pressed = run; });
        btn.addEventListener("click", () => {
            const was = pressed === undefined ? run : pressed;
            pressed = undefined;
            if (write()) return;
            if (!run) { check(); return; }
            if (was !== run) return;
            run.stop = true;
            run = null;
            last();
            button();
        });
        if (drop) drop.addEventListener("click", () => {
            const p = P();
            if (!p || !unopened()) return;
            p._wvKeyPut(service, "").catch(() => { dbg("key write failed"); });
            // The button goes: the keyboard stays where a key is typed.
            inp.focus();
        });
        const out = paneUnloadTarget(doc) || doc.defaultView;
        if (out) out.addEventListener("unload", () => {
            if (unwatch) unwatch();
            if (run) run.stop = true;
            const v = inp.value.trim(), p = P();
            if (p && v && inp.value !== shown && v !== stored()) p._wvKeyPut(service, v).catch(() => { dbg("key write failed"); });
        }, { once: true });
        // The line under the field hears its link's click: Fluent puts a copy of the link in the line each time it
        // translates it, without the link's own listeners.
        if (desc) desc.addEventListener("click", (e: Event) => {
            const a = (e.target as Element).closest("a[data-l10n-name='key-page']");
            if (!a) return;
            e.preventDefault();
            e.stopPropagation();
            try { Zotero.launchURL(a.getAttribute("href") || ""); } catch (er) { dbg("key link err"); }
        });
    }

    /** Ctrl+click split-orientation radiogroup <-> char pref
     *  `weavero.ctrlClickSplit` ("horizontal" default | "vertical"). */
    function bindSplit(rg) {
        bindCharRadio(rg, "weavero.ctrlClickSplit", ["horizontal", "vertical"], "horizontal");
    }

    /** Settings that only exist on Windows (per-window taskbar icons /
     *  buttons go through Win32 calls and are gated on Zotero.isWin in
     *  tabs.ts) stayed clickable on Linux and did nothing (2026-10-01).
     *  Off Windows: grey the checkbox and show the "Windows only" note
     *  instead. Guard: test/prefs-platform.spec.js. */
    function bindPlatformOnly(doc) {
        const onWin = !!(Zotero as any).isWin;
        for (const el of Array.from(doc.querySelectorAll('[data-wv-platform="win"]')) as any[]) {
            el.classList.toggle("wv-platform-off", !onWin);
            const note = el.querySelector(".wv-platform-note");
            if (note) wvSetBoolAttr(note, "hidden", onWin);
            const cb = el.querySelector("checkbox");
            if (cb) wvSetBoolAttr(cb, "disabled", !onWin);
        }
    }

    /** A Zotero with its own windows (zotero#6035): the options for Weavero's
     *  go, a line says why. `data-wv-native-off` marks them -- the reader and
     *  note window options too: a document or note opened in a window is a
     *  main window there, Weavero's reader and note windows never open (MJT
     *  2026-11-26, "leftovers in Z11 in the settings for 'Reader window'").
     *  `data-wv-native-l10n` names the words a description takes there, without
     *  those windows. A row that stays with other masters there names them in
     *  `data-wv-native-gate` (the Advanced Search window's two: Multiple main
     *  windows is hidden, so its "off" must not grey them). Runs BEFORE
     *  bindMasterDisable, which reads data-gated-by once. Guard:
     *  test/prefs-native-windows.spec.js. */
    function bindNativeWindows(doc) {
        if (!wvNativeWindows()) return;
        for (const el of Array.from(doc.querySelectorAll("[data-wv-native-off]")) as any[]) {
            el.style.setProperty("display", "none", "important");
        }
        const swapped: any[] = [];
        for (const el of Array.from(doc.querySelectorAll("[data-wv-native-l10n]")) as any[]) {
            el.setAttribute("data-l10n-id", el.getAttribute("data-wv-native-l10n"));
            swapped.push(el);
        }
        try { if (swapped.length && doc.l10n) doc.l10n.translateElements(swapped); } catch (e) {}
        for (const el of Array.from(doc.querySelectorAll("[data-wv-native-gate]")) as any[]) {
            el.setAttribute("data-gated-by", el.getAttribute("data-wv-native-gate"));
        }
        const note = doc.getElementById("wv-native-windows-note");
        if (note) wvSetBoolAttr(note, "hidden", false);
    }

    /** Master -> children grey-out. Each `.wv-children[data-master]` fades and
     *  blocks pointer events when its master pref is off. Native binding writes
     *  the master pref on toggle; a pref observer keeps the grey-out live. */
    function bindMasterDisable(doc) {
        // Two ways an element is gated by a master pref:
        //   .wv-children[data-master]  — a section's own child container
        //   [data-gated-by]            — a whole sub-section gated by another
        //                                section's master (e.g. the Extras
        //                                sub-sections under "Enable visual extras")
        const items: any[] = [];
        for (const el of Array.from(doc.querySelectorAll(".wv-children[data-master]")) as any[]) {
            items.push({ el, pref: el.getAttribute("data-master") });
        }
        // [data-gated-by] may list several prefs (a search block under a
        // sub-section: the section master AND the sub-section's): greyed
        // while ANY of them is off. A token "a|b" is ONE gate that is on while
        // ANY of a, b is on: the shared link settings act in comments
        // (commentLinks) and in notes (enableNotes), so they grey only when both
        // are off (DEC-47, MJT 2026-12-11; the code side: prefs-table.ts
        // `alsoOn`, held together by test/prefs-gates.spec.js).
        // `data-wv-no-grey`: a block that folds and is searched with its section
        // (its data-gated-by) but whose action works whatever the switches say --
        // Remove Built Data, greyed under References off until 2026-12-03, left no
        // way to clean up before an uninstall (code review 2026-12-02, upgrade-4).
        for (const el of Array.from(doc.querySelectorAll("[data-gated-by]")) as any[]) {
            if (el.hasAttribute("data-wv-no-grey")) continue;
            items.push({ el, pref: el.getAttribute("data-gated-by") });
        }
        if (!items.length) return;
        const win = doc.defaultView || (typeof window !== "undefined" ? window : null);
        const observers: any[] = [];
        // As the group boxes read a switch: the text "false" (compactTitleBar,
        // newMainWindow on an old profile) is off.
        const gateOn = (tok: string) => tok.split("|").filter(Boolean).some(wvAggIsOn);
        const sync = (el, prefs: string[]) => {
            el.classList.toggle("wv-disabled", !prefs.every(gateOn));
        };
        for (const { el, pref } of items) {
            if (!pref || el._wvMasterBound) continue;
            el._wvMasterBound = true;
            const prefs = String(pref).split(/\s+/).filter(Boolean);
            sync(el, prefs);
            for (const one of new Set(prefs.flatMap(t => t.split("|")).filter(Boolean))) {
                try {
                    const full = PREFIX + one;
                    const obs = {
                        observe: (_s, _t, data) => { if (data === full) sync(el, prefs); }
                    };
                    Services.prefs.addObserver(full, obs, false);
                    observers.push({ full, obs });
                } catch (e) { dbg("master observer err: " + e); }
            }
        }
        const unloadAt = paneUnloadTarget(doc) || win;
        if (unloadAt && observers.length) {
            unloadAt.addEventListener("unload", () => {
                for (const o of observers) {
                    try { Services.prefs.removeObserver(o.full, o.obs); } catch (e) {}
                }
            }, { once: true });
        }
    }

    /** Where this pane hears its own close. Zotero sends `unload` to each
     *  top-level element of a plugin pane and THEN nukes the pane's sandbox
     *  (Zotero_Preferences.onUnload); a listener on the window's `unload` runs
     *  after that, into a dead object: every close of Settings logged a
     *  sourceless "can't access dead object", the pref observers stayed, and
     *  the next change of a watched pref logged one more per gated element
     *  (found 2026-11-15 by the Zutilo x Weavero check). The pane's single
     *  top-level element is its `.main-section`, the section nav's parent. */
    function paneUnloadTarget(doc) {
        // Since the G5 Settings (2026-12-09) the pane has no section nav: its own
        // `.wv-pane` class names the top-level element.
        const pane: Element | null = doc.querySelector(".main-section.wv-pane");
        if (pane) return pane;
        const nav: any = doc.querySelector(".wv-nav");
        return (nav && nav.parentElement) || null;
    }

    /** Sticky section strip (the old design's tabs, as scroll-nav). The
     *  `.wv-nav-tab` buttons each carry a `data-target` groupbox id; clicking
     *  scrolls there, the section's header the first line under the strip.
     *  Every groupbox is mapped (by DOM order, between the target ids) to one
     *  of the groups, and an IntersectionObserver highlights the tab of the
     *  topmost group currently in view.
     *  The strip COVERS the top of the scrolled pane, one line of tabs high or
     *  more with the window's width: its height goes into `--wv-nav-h`, which
     *  the pane's scroll-margin-top reads (prefs.html), so every scrollIntoView
     *  in the pane stops under it, Zotero's own (navigateToPane's scrollTo)
     *  included; and nothing under it counts as in view. Until 2026-12-18 a
     *  click put the section at the pane's top, its header behind the strip
     *  (MJT). On the G5 pane there is no strip (9255773e): this returns at once, and
     *  1.3.8's two CSS rules and its guard are not here. */
    function bindSectionNav(doc) {
        const nav: any = doc.querySelector(".wv-nav");
        if (!nav || nav._wvNavBound) return;
        const tabs = Array.from(nav.querySelectorAll(".wv-nav-tab")) as any[];
        const mainSec = nav.parentElement;   // Weavero's own .main-section
        if (!tabs.length || !mainSec) return;
        nav._wvNavBound = true;
        const targetIds = tabs.map(t => t.getAttribute("data-target"));
        // Sections are split into search blocks (.wv-block): track them too,
        // or the strip stops following the scroll inside a long section.
        const groupboxes = Array.from(mainSec.children).filter(
            (g: any) => g.localName === "groupbox"
                || (g.classList && g.classList.contains("wv-block"))) as any[];
        // Assign each groupbox a group index = the most recent target id at/above it.
        let gi = 0;
        for (const gb of groupboxes) {
            const idx = targetIds.indexOf(gb.id);
            if (idx !== -1) gi = idx;
            gb._wvGroup = gi;
        }
        const view0: any = doc.defaultView;
        const scroller = doc.getElementById("prefs-content");   // Zotero's scroller of the panes
        const navHeight = () => Math.ceil(nav.getBoundingClientRect().height);   // 0 while a search hides it
        const syncNavHeight = () => mainSec.style.setProperty("--wv-nav-h", navHeight() + "px");
        syncNavHeight();
        // The last sections are shorter than the pane: room under them (the
        // pane's ::after) lets their header reach the strip too. Made by the
        // click, as much as it needs, and gone once it is out of view.
        let room = 0;
        const setRoom = (px: number) => {
            room = Math.max(0, Math.ceil(px));
            mainSec.style.setProperty("--wv-nav-room", room + "px");
        };
        /** The room each of these scroll positions needs to exist. Measured with
         *  more room than any needs: a pane shorter than its scroller (every
         *  section folded) reports the scroller's height, not its own. */
        const roomAt = (...tops: number[]) => {
            const extra = room + scroller.clientHeight;
            mainSec.style.setProperty("--wv-nav-room", extra + "px");
            const own = scroller.scrollHeight - extra;
            mainSec.style.setProperty("--wv-nav-room", room + "px");
            return tops.map((top) => top + scroller.clientHeight - own);
        };
        /** How far a header is from its place under the strip. */
        const offBy = (el: Element) => el.getBoundingClientRect().top - scroller.getBoundingClientRect().top
            - (parseFloat(view0.getComputedStyle(el).scrollMarginTop) || 0);
        // The header on its way to the strip. A block passed on the way can
        // grow (the structure data's counts are read once it is in view), and
        // a smooth scroll still ends where it was sent at the click: go on
        // from there, unless the user has taken over.
        let goal: Element | null = null;
        let goalUntil = 0;
        const go = (el: Element) => {
            syncNavHeight();
            if (scroller) {
                // Never less room than where the pane is now: it would jump.
                const [want, now] = roomAt(scroller.scrollTop + offBy(el), scroller.scrollTop);
                setRoom(Math.max(want, Math.min(room, now)));
            }
            el.scrollIntoView({ block: "start", behavior: "smooth" });
        };
        const onScrollEnd = () => {
            try {
                if (goal && Date.now() < goalUntil && Math.abs(offBy(goal)) > 1) { go(goal); return; }
                goal = null;
                if (room) setRoom(Math.min(room, roomAt(scroller.scrollTop)[0]));
            } catch (e) { dbg("section nav scroll err: " + wvPrErrText(e)); }
        };
        const onUserMove = () => { goal = null; };
        const USER_MOVES = ["wheel", "mousedown", "keydown", "touchstart"];
        if (scroller) {
            scroller.addEventListener("scrollend", onScrollEnd);
            for (const type of USER_MOVES) scroller.addEventListener(type, onUserMove, true);
        }
        // Click a tab -> its section's header goes right under the strip.
        tabs.forEach((t) => {
            t.addEventListener("click", () => {
                const sec = doc.getElementById(t.getAttribute("data-target"));
                const tgt = sec && (sec.querySelector(".wv-tophead") || sec);
                if (!tgt) return;
                goal = tgt;
                goalUntil = Date.now() + 4000;
                try { go(tgt); }
                catch (e) { tgt.scrollIntoView(); }
            });
        });
        // Master on/off status dot per tab: filled green when the section's
        // master toggle is on, hollow when off. Derives the master pref from
        // the target section's header checkbox, and tracks it live.
        const masterObs: any[] = [];
        tabs.forEach((t) => {
            const tgt = doc.getElementById(t.getAttribute("data-target"));
            const cb: any = tgt && tgt.querySelector(".wv-tophead checkbox[preference]");
            const master = cb ? (cb.getAttribute("preference") || "").replace(PREFIX, "") : "";
            if (!master) return;
            let dot: any = t.querySelector(".wv-nav-dot");
            if (!dot) {
                dot = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
                dot.className = "wv-nav-dot";
                dot.setAttribute("aria-hidden", "true");
                t.insertBefore(dot, t.firstChild);
            }
            const sync = () => {
                let on = true;
                try {
                    const v = Zotero.Prefs.get("weavero." + master);
                    on = v === undefined ? true : !!v;
                } catch (e) {}
                t.classList.toggle("wv-master-off", !on);
            };
            sync();
            try {
                const full = PREFIX + master;
                const obs = { observe: (_s, _t, data) => { if (data === full) sync(); } };
                Services.prefs.addObserver(full, obs, false);
                masterObs.push({ full, obs });
            } catch (e) { dbg("nav master observer err: " + e); }
        });
        const setActive = (i) => tabs.forEach((t, k) => t.classList.toggle("is-active", k === i));
        setActive(0);
        // Scroll-sync: highlight the tab of the topmost group in view, under
        // the strip: watched again when the strip's height changes.
        let io: { observe(target: unknown): void; disconnect(): void } | null = null;
        let ro: { observe(target: unknown): void; disconnect(): void } | null = null;
        let watched = -1;
        const watch = () => {
            const h = navHeight();
            if (h === watched || !view0 || !view0.IntersectionObserver) return;
            watched = h;
            if (io) io.disconnect();
            const visible = new Set<unknown>();
            io = new view0.IntersectionObserver((entries) => {
                for (const e of entries) {
                    if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target);
                }
                for (const gb of groupboxes) {
                    if (visible.has(gb)) { setActive(gb._wvGroup); break; }
                }
            }, { root: scroller, rootMargin: `-${h}px 0px -60% 0px`, threshold: 0 }) as { observe(target: unknown): void; disconnect(): void };
            for (const gb of groupboxes) io.observe(gb);
        };
        try {
            watch();
            if (view0 && view0.ResizeObserver) {
                ro = new view0.ResizeObserver(() => {
                    try { syncNavHeight(); watch(); } catch (e) { dbg("section nav resize err: " + wvPrErrText(e)); }
                }) as { observe(target: unknown): void; disconnect(): void };
                ro.observe(nav);
            }
        } catch (e) { dbg("section nav observer err: " + wvPrErrText(e)); }
        // mainSec: the pane's top-level element, see paneUnloadTarget.
        mainSec.addEventListener("unload", () => {
            for (const o of masterObs) {
                try { Services.prefs.removeObserver(o.full, o.obs); } catch (e) {}
            }
            try {
                if (io) io.disconnect();
                if (ro) ro.disconnect();
                if (scroller) {
                    scroller.removeEventListener("scrollend", onScrollEnd);
                    for (const type of USER_MOVES) scroller.removeEventListener(type, onUserMove, true);
                }
            } catch (e) {}
        }, { once: true });
    }

    /** Live preview of the over-annotation badges next to the "Icons over
     *  annotations" toggle. Reuses the plugin's real icon builders
     *  (_makeLinkSvg / _makeRelationsSvg) so the preview is pixel-identical to
     *  what the reader draws. Theme: _makeLinkSvg keys off `wv-ui-dark` on the
     *  documentElement, which the prefs window doesn't carry — so set it for
     *  the build when the pane is dark, then restore. */
    function bindReaderIconPreview(doc) {
        const host: any = doc.querySelector(".wv-readericon-preview");
        if (!host || host._wvIconsBuilt) return;
        let plugin: any = null;
        try { plugin = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin; } catch (e) {}
        if (!plugin || typeof plugin._makeLinkSvg !== "function") return;
        host._wvIconsBuilt = true;
        let dark = false;
        try {
            const win: any = doc.defaultView;
            dark = !!(win && win.matchMedia && win.matchMedia("(prefers-color-scheme: dark)").matches);
        } catch (e) {}
        const root = doc.documentElement;
        const added = dark && root && !root.classList.contains("wv-ui-dark");
        if (added) { try { root.classList.add("wv-ui-dark"); } catch (e) {} }
        try {
            host.appendChild(plugin._makeLinkSvg(doc));
            host.appendChild(plugin._makeRelationsSvg(doc));
        } catch (e) { dbg("reader icon preview err: " + e); }
        finally { if (added) { try { root.classList.remove("wv-ui-dark"); } catch (e) {} } }
    }

    /** Weavero's own `.main-section` (the prefs window has one per pane, and a
     *  bare `.main-section` query returns the first/General one). Anchor on a
     *  Weavero-specific element and climb to its section. */
    function wvMainSection(doc) {
        try {
            const pane = doc.querySelector(".main-section.wv-pane");
            if (pane) return pane;
            const anchor = doc.getElementById("wv-sec-links") || doc.querySelector(".wv-nav");
            if (!anchor) return null;
            return anchor.closest ? anchor.closest(".main-section") : anchor.parentElement;
        } catch (e) { return null; }
    }

    /** Per-section collapse arrow. prefs.js inserts a ▸ at the front of each
     *  section header; clicking it (or the title, or Enter/Space when the arrow
     *  is focused) collapses the whole section to just its header — its master
     *  card, body, and any [data-gated-by] sub-sections below it. CSS hides
     *  those while `.wv-collapsed` is set, EXCEPT when the pane carries
     *  `.wv-searching` (see bindSearchExpand), so a search still reveals
     *  everything. The master toggle (right end of the header) is left
     *  untouched — collapsing is purely visual. Collapse state is persisted in
     *  `weavero._prefsCollapsed` (comma-list of master pref names) and restored
     *  on the next open. */
    const WV_SUBFOLD_BOUND = new WeakSet<Element>();
    /** setg5.9: each sub-group of setg5.3-5.8 and the parts of option A made from it
     *  (work/mockups/settings-heights-2026-12-09/build.py, table A). Notes, Related Items
     *  and Item Links, Files and Attachments kept their key; Clickable Links and Bookmarks
     *  kept theirs and gave blocks to new parts. */
    const WV_G11_SPLIT: Record<string, string[]> = {
        "g11-reader": ["g11-annreader", "g11-annpane", "g11-outline", "g11-readerkeys"],
        "g11-links": ["g11-links", "g11-linknav", "g11-copylinks"],
        "g11-refs": ["g11-references", "g11-citedby"],
        "g11-lit": ["g11-feeds", "g11-researchers", "g11-peoplenames"],
        "g11-items": ["g11-itemslist", "g11-filters", "g11-columns", "g11-merge"],
        "g11-panes": ["g11-panelayout", "g11-colltree", "g11-filters"],
        "g11-bookmarks": ["g11-bookmarks", "g11-bmlayouts"],
    };
    /** In `weavero._prefsOpenG11`: the list was carried over to the parts of setg5.9. */
    const WV_G11_SPLIT_DONE = "@A";
    /** setg5.11 (MJT 2026-12-10 04:20, "Ok for Choice 1", DEC-32): Cited By and Structure
     *  Data became two sub-groups; open before, both open. Applied after WV_G11_SPLIT, so a
     *  list from before setg5.9 (g11-refs) reaches both too. */
    const WV_G11_SPLIT_B: Record<string, string[]> = {
        "g11-citedby": ["g11-citedby", "g11-sdtdata"],
    };
    const WV_G11_SPLIT_B_DONE = "@B";

    /** A fold's bar is its button (setg5.7, MJT 2026-12-09 21:02, "A click anywhere on
     *  the line should toggle that section"), as Zotero's collapsible section head
     *  (elements/collapsibleSection.js `_handleClick` / `_handleMouseDown` /
     *  `_handleKeyDown`): a click anywhere on it toggles, except on what `skip` names (the
     *  head's own controls); a press does not move the focus to it; Enter or Space on the
     *  focused bar toggles, keys meant for a control inside it stay that control's. */
    function wvFoldHead(head: Element, toggle: () => void, skip: string) {
        const inSkip = (e: Event) => {
            const t = e.target as Element | null;
            return !!(t && typeof t.closest === "function" && t.closest(skip));
        };
        head.addEventListener("mousedown", (e: Event) => {
            if ((e as MouseEvent).button === 0 && !inSkip(e)) e.preventDefault();
        });
        head.addEventListener("click", (e: Event) => {
            if ((e as MouseEvent).button !== 0 || inSkip(e)) return;
            e.stopPropagation();
            toggle();
        });
        head.addEventListener("keydown", (e: Event) => {
            if (e.target !== head) return;
            const k = (e as KeyboardEvent).key;
            if (k === "Enter" || k === " " || k === "Spacebar") {
                e.preventDefault(); e.stopPropagation(); toggle();
            }
        });
    }

    /** The levels' indent (setg5.7, MJT 2026-12-09 21:04, "Add some indent for the
     *  sub-categories"): a G5 sub-group's band and everything in it one step in, a head
     *  inside a sub-group (or directly in a group: Tabs and Windows) and its blocks one
     *  more. The step is set in prefs.html (`data-wv-level`); the level is read from the
     *  markup the folds and the search already use: a `g11-` key in data-wv-in = in a
     *  sub-group; a non-band `.wv-subsec`, or a key naming one, = under a third-level
     *  head. Top-level parts only (a block's own children follow it). */
    function bindLevels(doc) {
        const third = new Set<string>();
        for (const h of Array.from(doc.querySelectorAll(".wv-subsec.wv-head[data-wv-head]:not(.wv-g11)")) as Element[]) {
            third.add(h.getAttribute("data-wv-head") || "");
        }
        for (const el of Array.from(doc.querySelectorAll("[data-wv-in]")) as Element[]) {
            const keys = (el.getAttribute("data-wv-in") || "").split(/\s+/).filter(Boolean);
            if (!keys.some((k) => k.startsWith("g5-"))) continue;
            const up = el.parentElement;
            if (up && up.closest(".wv-block, .wv-subsec")) continue;
            const inSub = el.classList.contains("wv-g11") || keys.some((k) => k.startsWith("g11-"));
            const inThird = (el.classList.contains("wv-subsec") && !el.classList.contains("wv-g11"))
                || keys.some((k) => third.has(k));
            const level = (inSub ? 1 : 0) + (inThird ? 1 : 0);
            if (level) el.setAttribute("data-wv-level", String(level));
            else el.removeAttribute("data-wv-level");
        }
    }

    function bindCollapse(doc) {
        bindLevels(doc);
        const readSet = () => {
            try {
                const v = Zotero.Prefs.get("weavero._prefsCollapsed");
                return new Set(v ? String(v).split(",").filter(Boolean) : []);
            } catch (e) { return new Set(); }
        };
        const writeSet = (set) => {
            try { Zotero.Prefs.set("weavero._prefsCollapsed", Array.from(set).join(",")); }
            catch (e) { dbg("collapse persist err: " + e); }
        };
        // The G5 groups (data-wv-fold="closed", MJT 2026-12-09 Q3): folded until the
        // user opens one; the OPEN ones are remembered, in `weavero._prefsOpenG5`.
        const OPEN_PREF = "weavero._prefsOpenG5";
        const readOpen = () => {
            try {
                const v: unknown = Zotero.Prefs.get(OPEN_PREF);
                return new Set<string>(typeof v === "string" ? v.split(",").filter(Boolean) : []);
            } catch (e) { return new Set<string>(); }
        };
        const writeOpen = (set: Set<string>) => {
            try { Zotero.Prefs.set(OPEN_PREF, Array.from(set).join(",")); }
            catch (e) { dbg("open-groups persist err: " + wvPrErrText(e)); }
        };
        // Each fold's opener by its head key, for a deep link (`wv-prefs-reveal`).
        const openers = new Map<string, () => void>();
        const tops = Array.from(doc.querySelectorAll("groupbox.wv-top")) as any[];
        for (const gb of tops) {
            if (gb._wvCollapseBound) continue;
            const head: any = gb.querySelector(".wv-tophead");
            if (!head) continue;
            gb._wvCollapseBound = true;
            const foldClosed = gb.getAttribute("data-wv-fold") === "closed";
            // The section's gated sub-sections (flat siblings) share the
            // header checkbox's master pref via [data-gated-by].
            const cb: any = head.querySelector("checkbox[preference]");
            const pref = cb && !foldClosed ? (cb.getAttribute("preference") || "").replace(PREFIX, "") : "";
            // A section without a master switch (Backups: its actions work
            // whatever its settings say) folds the blocks that name it in
            // data-wv-in, and keeps its fold under its header key.
            const headKey = gb.getAttribute("data-wv-head") || "";
            const master = pref || headKey;
            const sibs = pref
                ? (Array.from(doc.querySelectorAll('[data-gated-by~="' + pref + '"]')) as any[])
                : headKey ? (Array.from(doc.querySelectorAll('[data-wv-in~="' + headKey + '"]')) as any[]) : [];
            let arrow: any = head.querySelector(".wv-collapse-arrow");
            if (!arrow) {
                arrow = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
                arrow.className = "wv-collapse-arrow";
                arrow.textContent = "▸";   // ▸
                // Keyboard-operable: focusable + Enter/Space toggle (below).
                arrow.setAttribute("tabindex", "0");
                arrow.setAttribute("role", "button");
                arrow.setAttribute("aria-label", wvStr("weavero-pref-section-toggle"));
                head.insertBefore(arrow, head.firstChild);
            }
            // The whole bar is the fold's button (setg5.7, MJT 2026-12-09 21:02, "A click
            // anywhere on the line should toggle that section"), as Zotero's section head
            // (elements/collapsibleSection.js: role button, tabindex 0, aria-expanded,
            // Enter / Space, a click anywhere but on the head's own buttons).
            head.setAttribute("role", "button");
            head.setAttribute("tabindex", "0");
            const apply = (collapsed) => {
                gb.classList.toggle("wv-collapsed", collapsed);
                for (const s of sibs) s.classList.toggle("wv-collapsed-sib", collapsed);
                arrow.setAttribute("aria-expanded", String(!collapsed));
                head.setAttribute("aria-expanded", String(!collapsed));
            };
            // Restore persisted state on mount.
            apply(foldClosed ? !readOpen().has(master) : master ? readSet().has(master) : false);
            const toggle = () => {
                const collapsed = !gb.classList.contains("wv-collapsed");
                apply(collapsed);
                if (foldClosed && master) {
                    const set = readOpen();
                    if (collapsed) set.delete(master); else set.add(master);
                    writeOpen(set);
                }
                else if (master) {
                    const set = readSet();
                    if (collapsed) set.add(master); else set.delete(master);
                    writeSet(set);
                }
            };
            arrow.addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
            arrow.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
                    e.preventDefault(); e.stopPropagation(); toggle();
                }
            });
            // Only the switch's box switches: the CSS lets a press on the group's name (the
            // checkbox's label) through to the bar (`.wv-tophead checkbox` pointer-events), so
            // a click on the name folds and never turns a whole group off by accident.
            wvFoldHead(head, toggle, ".checkbox-check, .wv-collapse-arrow, button, panel");
            if (headKey) openers.set(headKey, () => { if (gb.classList.contains("wv-collapsed")) toggle(); });
        }
        bindSubFolds(doc, openers);
        const ms: Element | null = wvMainSection(doc);
        if (ms && !ms.hasAttribute("data-wv-fold-ready")) {
            // A deep link's target (Zotero's `scrollTo` selector, sent by Weavero's
            // openPreferences): open every fold around it -- its group, its sub-group,
            // the head itself when the target is one -- then scroll to it.
            doc.addEventListener("wv-prefs-reveal", (e: Event) => {
                try {
                    const sel = String((e as CustomEvent).detail || "");
                    const el: Element | null = sel ? doc.querySelector(sel) : null;
                    if (!el) return;
                    const keys: string[] = [];
                    for (let n: Element | null = el; n; n = n.parentElement) {
                        for (const a of ["data-wv-in", "data-wv-head"]) {
                            for (const k of (n.getAttribute(a) || "").split(/\s+/)) if (k) keys.push(k);
                        }
                    }
                    for (const k of keys) { const open = openers.get(k); if (open) open(); }
                    el.scrollIntoView({ block: "start" });
                }
                catch (er) { dbg("prefs reveal err: " + wvPrErrText(er)); }
            });
            ms.setAttribute("data-wv-fold-ready", "true");
        }
    }

    /** The G5 sub-groups (Q10, MJT 2026-12-09 18:46: "Make those sub-level also
     *  collapsible, so that we can quickly get an overview"). Each sub-heading band
     *  (`groupbox.wv-g11`) takes the group heads' arrow and folds the blocks that name
     *  it in data-wv-in, with a class of its own (`wv-collapsed-sub`) so the group's
     *  fold and the sub-group's never undo each other. Folded until opened: opening a
     *  group shows its sub-headings only. The OPEN ones are remembered in
     *  `weavero._prefsOpenG11`. The band is the click target; Enter / Space on the
     *  arrow. A search shows everything (`.wv-searching`), as for the groups. */
    function bindSubFolds(doc, openers: Map<string, () => void>) {
        const OPEN_PREF = "weavero._prefsOpenG11";
        const writeOpen = (set: Set<string>) => {
            try { Zotero.Prefs.set(OPEN_PREF, Array.from(set).join(",")); }
            catch (e) { dbg("open-subgroups persist err: " + wvPrErrText(e)); }
        };
        // setg5.9 (option A, MJT 2026-12-10 03:44 "Do A first"): the 10 sub-groups became 31.
        // A sub-group the user had open opens every part made from it, once: the list then
        // carries WV_G11_SPLIT_DONE and is read as it is from there on.
        const readOpen = () => {
            try {
                const v: unknown = Zotero.Prefs.get(OPEN_PREF);
                let set = new Set<string>(typeof v === "string" ? v.split(",").filter(Boolean) : []);
                let changed = false;
                for (const [done, map] of [[WV_G11_SPLIT_DONE, WV_G11_SPLIT], [WV_G11_SPLIT_B_DONE, WV_G11_SPLIT_B]] as const) {
                    if (set.has(done)) continue;
                    const out = new Set<string>([done]);
                    for (const k of set) for (const n of (map[k] || [k])) out.add(n);
                    set = out;
                    changed = true;
                }
                if (changed) writeOpen(set);
                return set;
            } catch (e) { return new Set<string>(); }
        };
        const heads = Array.from(doc.querySelectorAll("groupbox.wv-g11[data-wv-head]")) as Element[];
        for (const gb of heads) {
            if (WV_SUBFOLD_BOUND.has(gb)) continue;
            const band = gb.querySelector(":scope > label");
            const key = gb.getAttribute("data-wv-head") || "";
            if (!band || !key) continue;
            WV_SUBFOLD_BOUND.add(gb);
            const sibs = Array.from(doc.querySelectorAll('[data-wv-in~="' + key + '"]')) as Element[];
            let arrow: Element | null = band.querySelector(".wv-collapse-arrow");
            if (!arrow) {
                arrow = doc.createElementNS("http://www.w3.org/1999/xhtml", "span") as Element;
                arrow.className = "wv-collapse-arrow";
                arrow.textContent = "▸";   // ▸
                arrow.setAttribute("tabindex", "0");
                arrow.setAttribute("role", "button");
                arrow.setAttribute("aria-label", wvStr("weavero-pref-section-toggle"));
                band.insertBefore(arrow, band.firstChild);
            }
            const arrowEl = arrow;
            band.setAttribute("role", "button");
            band.setAttribute("tabindex", "0");
            const apply = (collapsed: boolean) => {
                gb.classList.toggle("wv-sub-collapsed", collapsed);
                for (const s of sibs) s.classList.toggle("wv-collapsed-sub", collapsed);
                arrowEl.setAttribute("aria-expanded", String(!collapsed));
                band.setAttribute("aria-expanded", String(!collapsed));
            };
            apply(!readOpen().has(key));
            const toggle = () => {
                const collapsed = !gb.classList.contains("wv-sub-collapsed");
                apply(collapsed);
                const set = readOpen();
                if (collapsed) set.delete(key); else set.add(key);
                writeOpen(set);
            };
            // A band's box -- the sub-group's tick, or the switch of a band that took a
            // feature's head (Copy Links, Feeds, Researchers) -- sits before its name
            // (g5cf.2): only the box switches, a press elsewhere on the band folds.
            wvFoldHead(band, toggle, ".checkbox-check, button, panel");
            arrowEl.addEventListener("keydown", (e: Event) => {
                const k = (e as KeyboardEvent).key;
                if (k === "Enter" || k === " " || k === "Spacebar") {
                    e.preventDefault(); e.stopPropagation(); toggle();
                }
            });
            openers.set(key, () => { if (gb.classList.contains("wv-sub-collapsed")) toggle(); });
        }
    }

    /** The G5 group boxes (MJT 2026-12-09 17:52): each header is Zotero's
     *  aggregate checkbox over its features' switches, as Settings > General's
     *  "Automatically disable annotation tools" (preferences_general.js
     *  _initAutoDisableToolCheckbox): all on = ticked, all off = empty, some =
     *  ticked with the check at 50 %. The switches are listed in `data-wv-switches`;
     *  the box follows them live. A switch on trial (devOnly) is in none: off in a release, it would half tick the box.
     *
     *  setg5.9 (MJT 2026-12-10 03:46, "Also add ticks to activate or disable the
     *  sub-sections at once"): a sub-group band whose blocks hold its group's switches
     *  gets the same box, before its name, over those switches only -- so a group is
     *  mixed exactly when its sub-groups differ. g5cf.3 (MJT 2026-12-10 09:16, "A: box
     *  on every switch"): one switch is enough -- that box is then the switch itself,
     *  through the same path (wvAggSwitch with one key: an untick remembers it, a
     *  tick brings it back, so it acts as a plain mirror and the group stays right).
     *  A band that holds its feature's own switch (Copy Links, Feeds, Researchers)
     *  keeps that one; a band with no switch gets an empty slot of the box's size
     *  (`wv-g11-slot`), so every name lines up and every band is one height. Only the
     *  group's OWN bands count: a switch listed by a group but shown under another
     *  group's band would add no box there (none is, since g5cf.5 moved Library's
     *  collapseAdvancedToQuickSearch out of Tabs Menu into Filters). The box alone switches: a press elsewhere on the band folds
     *  (bindSubFolds skips `.checkbox-check`).
     *
     *  Off and on go through ONE function, `wvAggSwitch`, for both kinds of box:
     *  MJT's guard "C alone" (2026-12-10 03:53, DEC-30, work/tick-guard-2026-12-10.html).
     *  Unticking remembers which of the box's switches were on, in
     *  `weavero._g5AggOn` (JSON, box key -> those switches), then turns them all off;
     *  ticking again turns exactly those back on. A group's untick also remembers
     *  each of its sub-groups' part, so a sub-group ticked after its group comes back
     *  as it was. A switch changed by hand while Settings is open (any write that is
     *  not wvAggSwitch's) forgets the memory of every box holding it. A box with no
     *  memory (never unticked, or forgotten) ticks on every switch that is on by
     *  default. No confirmation: Zotero asks only before destructive actions, never
     *  for a checkbox (A, rejected). */
    function bindG5Aggregate(doc) {
        const groups = Array.from(doc.querySelectorAll("checkbox.wv-g5-agg:not(.wv-g11-agg)")) as WvG5Box[];
        if (!groups.length) return;
        const where = (k: string): Element | null => doc.querySelector('.wv-pane checkbox[preference="' + PREFIX + k + '"]');
        const subOf = (el: Element | null): string => {
            for (let n: Element | null = el; n; n = n.parentElement) {
                for (const k of (n.getAttribute("data-wv-in") || n.getAttribute("data-wv-head") || "").split(/\s+/)) {
                    if (k.startsWith("g11-")) return k;
                }
            }
            return "";
        };
        const boxes: WvAggBox[] = [];
        for (const cb of groups) {
            if (cb._wvG5Bound) continue;
            const keys = String(cb.getAttribute("data-wv-switches") || "").split(/\s+/).filter(Boolean);
            const gb = cb.closest("[data-wv-head]");
            const id = (gb && gb.getAttribute("data-wv-head")) || "";
            if (!keys.length || !id) continue;
            const group: WvAggBox = { id, cb, keys, subs: [] };
            const bySub = new Map<string, string[]>();
            for (const k of keys) {
                const s = subOf(where(k));
                if (s) bySub.set(s, [...(bySub.get(s) || []), k]);
            }
            for (const [sid, skeys] of bySub) {
                const sgb = doc.querySelector('.wv-pane .wv-g11[data-wv-head="' + sid + '"]');
                if (!sgb || !(sgb.getAttribute("data-wv-in") || "").split(/\s+/).includes(id)) continue;
                const band = sgb.querySelector(":scope > label");
                if (!band) continue;
                // The band carries its feature's own switch (Copy Links, Feeds, Researchers).
                if (band.querySelector(":scope > checkbox[preference]")) continue;
                let tick = band.querySelector(":scope > checkbox.wv-g11-agg") as WvG5Box | null;
                if (!tick) {
                    tick = doc.createXULElement("checkbox") as WvG5Box;
                    tick.setAttribute("native", "true");
                    tick.className = "wv-g5-agg wv-g11-agg";
                    const h2 = band.querySelector("h2");
                    if (h2) {
                        if (!h2.id) h2.id = "wv-g11h-" + sid;
                        tick.setAttribute("aria-labelledby", h2.id);
                    }
                    band.insertBefore(tick, h2 || null);
                }
                const sub: WvAggBox = { id: sid, cb: tick, keys: skeys, subs: [] };
                group.subs.push(sub);
                boxes.push(sub);
            }
            boxes.push(group);
        }
        // A band with no switch: an empty slot of the box's size before its name (g5cf.3), a
        // checkbox Zotero lays out like the others, hidden, out of the focus order and of the
        // accessibility tree. Structure Data's becomes its build option's box where Zotero has
        // the API (bindSdtBuild, g5cf.4).
        for (const band of Array.from(doc.querySelectorAll(".wv-pane .wv-g11 > label")) as Element[]) {
            if (band.querySelector(":scope > checkbox")) continue;
            const slot = doc.createXULElement("checkbox");
            slot.setAttribute("native", "true");
            slot.className = "wv-g11-slot";
            slot.setAttribute("aria-hidden", "true");
            slot.setAttribute("tabindex", "-1");
            band.insertBefore(slot, band.querySelector(":scope > h2"));
        }
        const byKey = new Map<string, WvAggBox[]>();
        for (const b of boxes) for (const k of b.keys) byKey.set(k, [...(byKey.get(k) || []), b]);
        const sync = (b: WvAggBox) => {
            const on = b.keys.filter(wvAggIsOn).length;
            b.cb.checked = on > 0;
            b.cb.classList.toggle("wv-g5-mixed", on > 0 && on < b.keys.length);
        };
        for (const b of boxes) {
            if (b.cb._wvG5Bound) continue;
            b.cb._wvG5Bound = true;
            sync(b);
            b.cb.addEventListener("command", () => {
                wvAggSwitch(b, !!b.cb.checked);
                for (const x of boxes) sync(x);
            });
        }
        const observers: { full: string; obs: { observe: (s: unknown, t: unknown, d: string) => void } }[] = [];
        for (const [k, held] of byKey) {
            try {
                const full = PREFIX + k;
                const obs = { observe: (_s: unknown, _t: unknown, data: string) => {
                    if (data !== full) return;
                    // A write that is not the box's own is a change by hand: the boxes holding
                    // this switch forget what they remembered (C, MJT 03:53).
                    if (!WV_AGG_WRITING) wvAggForget(held.map(x => x.id));
                    for (const x of held) sync(x);
                } };
                Services.prefs.addObserver(full, obs, false);
                observers.push({ full, obs });
            } catch (e) { dbg("g5 observer err: " + wvPrErrText(e)); }
        }
        const unloadAt = paneUnloadTarget(doc) || doc.defaultView;
        if (unloadAt && observers.length) {
            unloadAt.addEventListener("unload", () => {
                for (const o of observers) {
                    try { Services.prefs.removeObserver(o.full, o.obs); } catch (e) {}
                }
            }, { once: true });
        }
    }

    /** An info panel's text never taller than the screen's room beside its
     *  button: the larger of the room below and above it, less the arrow and
     *  a margin, as the text box's max-height, with a scrollbar past it
     *  (`.wv-info-body` overflow-y: auto). Gecko then places the panel on the
     *  side it fits (it flips an arrow panel above when below is short).
     *  The Feeds panel (~585 px of text) under a button in the middle of the
     *  screen ran past the screen's bottom, cut mid-sentence, and could not be
     *  scrolled (G-20261220-16). Guard: test/prefs-info-pop-fit.spec.js. */
    function fitInfoBody(btn: Element, pop: Element) {
        try {
            const body = pop.querySelector(".wv-info-body") as HTMLElement | null;
            const view = btn.ownerDocument && btn.ownerDocument.defaultView as (Window & { mozInnerScreenY?: number }) | null;
            if (!body || !view || !view.screen) return;
            const r = btn.getBoundingClientRect();
            const y0 = (view.mozInnerScreenY || 0) + r.top;
            const y1 = (view.mozInnerScreenY || 0) + r.bottom;
            const top = view.screen.availTop || 0;
            const bottom = top + (view.screen.availHeight || 0);
            // The arrow, the panel's frame and shadow, and a margin from the screen's edge.
            const room = Math.max(bottom - y1, y0 - top) - 48;
            body.style.maxHeight = room > 120 ? Math.floor(room) + "px" : "120px";
        }
        catch (e) {}
    }

    /** The info button (Q8 = I1, MJT 2026-12-09 18:04-18:06): an "i" beside a
     *  feature whose one line is not enough opens its popup, a XUL arrow panel
     *  in the same block (`data-wv-info` names it). The popup's links -- inline
     *  ones (Fluent data-l10n-name) and "More in the guide" -- open in the
     *  browser through Zotero.launchURL: a plain click would navigate the
     *  Settings window itself. Its one picture comes in a light and a dark
     *  version from the XPI (`data-wv-src-light` / `-dark`, under the plugin's
     *  root URI). */
    function bindInfoPopups(doc) {
        const btns = Array.from(doc.querySelectorAll(".wv-info-btn[data-wv-info]")) as WvInfoBtn[];
        const root = String((wvLivePlugin() as { _rootURI?: string } | null)?._rootURI || "");
        const view = doc.defaultView;
        const dark = () => {
            try { return !!(view && view.matchMedia && view.matchMedia("(prefers-color-scheme: dark)").matches); }
            catch (e) { return false; }
        };
        for (const btn of btns) {
            if (btn._wvInfoBound) continue;
            const pop = doc.getElementById(btn.getAttribute("data-wv-info") || "") as WvInfoPanel | null;
            if (!pop) continue;
            btn._wvInfoBound = true;
            // Its words from wvStr, written here: an icon-only HTML button takes no
            // data-l10n-id (Fluent would replace its children; prefs-l10n.spec.js).
            try {
                const tip = wvStr("weavero-pref-info-button");
                btn.setAttribute("title", tip);
                btn.setAttribute("aria-label", tip);
            }
            catch (e) {}
            const setImages = () => {
                for (const img of Array.from(pop.querySelectorAll("img.wv-info-img")) as HTMLImageElement[]) {
                    const rel = img.getAttribute(dark() ? "data-wv-src-dark" : "data-wv-src-light");
                    if (rel && root) img.src = root + rel;
                }
            };
            btn.addEventListener("click", (e: Event) => {
                e.stopPropagation();
                if (pop.state === "open" || pop.state === "showing") { pop.hidePopup(); return; }
                setImages();
                fitInfoBody(btn, pop);
                btn.setAttribute("aria-expanded", "true");
                pop.openPopup(btn, "after_start", 0, 0, false, false);
            });
            pop.addEventListener("popuphidden", (e: Event) => {
                if (e.target === pop) btn.setAttribute("aria-expanded", "false");
            });
            pop.addEventListener("click", (e: Event) => {
                const a = (e.target as Element | null)?.closest?.("a[href]");
                if (!a) return;
                e.preventDefault();
                e.stopPropagation();
                try { Zotero.launchURL(a.getAttribute("href") || ""); } catch (er) { dbg("info link err: " + wvPrErrText(er)); }
                pop.hidePopup();
            });
        }
    }

    /** Data Sources (netset141): the services' names from their one table, the requests sent to each today, live, and a
     *  name's popup: what the service is, when it is asked and what is sent, in the words of the Data Sources page. */
    function bindNetSources(doc: Document) {
        const pop = doc.getElementById("wv-src-pop") as unknown as WvInfoPanel | null;
        const names = Array.from(doc.querySelectorAll(".wv-src-name[data-wv-src]")) as WvInfoBtn[];
        const head = doc.getElementById("wv-src-pop-name"), about = doc.getElementById("wv-src-pop-about"), list = doc.getElementById("wv-src-pop-lines");
        if (!pop || !head || !about || !list || !names.length || names[0]._wvInfoBound) return;
        (wvLivePlugin() as WvKeyPrefsHost | null)?._wvAdsPane(doc);
        const idOf = (b: Element) => b.getAttribute("data-wv-src") || "";
        const read = () => {
            const n = wvNetCounts(), p = wvLivePlugin() as WvKeyPrefsHost | null;
            for (const b of names) {
                const id = idOf(b), row = b.parentElement as Element;
                const left = id === "ads" && p && p._wvKeyHas("ads") ? p._wvAdsNow().left : null;
                setL10n(row.querySelector(".wv-src-today"), left === null ? "weavero-pref-source-today" : "weavero-pref-source-left", left === null ? { n: n[id] || 0 } : { n: n[id] || 0, left });
                if (id === "ads") {
                    const keyed = !!p && p._wvKeyHas("ads"), tick = doc.getElementById("wv-src-c-ads");
                    if (tick) wvSetBoolAttr(tick, "disabled", !keyed);
                    setL10n(row.querySelector(".wv-src-gives"), "weavero-pref-source-gives", { source: keyed ? "adskey" : "ads" });
                }
                if (id === "s2") setL10n(row.querySelector(".wv-src-gives"), "weavero-pref-source-gives", { source: p && p._wvKeyHas("s2") ? "s2key" : "s2" });
            }
        };
        let of: WvInfoBtn | null = null;
        for (const b of names) {
            b._wvInfoBound = true;
            const id = idOf(b);
            b.textContent = wvNetName(id);
            b.addEventListener("click", (e: Event) => {
                e.stopPropagation();
                const again = of === b && (pop.state === "open" || pop.state === "showing");
                if (pop.state !== "closed") pop.hidePopup();
                if (again) return;
                const say = (msg: string) => wvStr(msg, { source: id }, null);
                head.textContent = wvNetName(id);
                about.textContent = say("weavero-people-ds-about");
                list.textContent = "";
                for (const field of ["when", "sent", ...(id === "openalex" || id === "scholar" ? ["also"] : [])]) {
                    for (const [tag, text] of [["dt", wvStr("weavero-people-ds-field", { field }, null)], ["dd", say("weavero-people-ds-" + field)]]) {
                        const el = doc.createElementNS("http://www.w3.org/1999/xhtml", tag);
                        el.textContent = text;
                        list.appendChild(el);
                    }
                }
                fitInfoBody(b, pop);
                of = b;
                b.setAttribute("aria-expanded", "true");
                pop.openPopup(b, "after_start", 0, 0, false, false);
            });
        }
        pop.addEventListener("popuphidden", (e: Event) => {
            if (e.target === pop) for (const b of names) b.setAttribute("aria-expanded", String(b === of && pop.state === "open"));
        });
        pop.addEventListener("click", (e: Event) => {
            const a = (e.target as Element | null)?.closest?.("a[href]");
            if (!a) return;
            e.preventDefault();
            try { Zotero.launchURL(a.getAttribute("href") || ""); } catch (er) { dbg("source link err: " + wvPrErrText(er)); }
            pop.hidePopup();
        });
        read();
        const obs = { observe: () => { try { read(); } catch (e) { dbg("sources err: " + wvPrErrText(e)); } } };
        const today = "extensions.zotero." + WV_NET_TODAY_PREF, host = wvLivePlugin() as WvKeyPrefsHost | null;
        Services.prefs.addObserver(today, obs, false);
        const unwatch = host ? host._wvKeyWatch(() => { obs.observe(); }) : null;
        const out = paneUnloadTarget(doc) || doc.defaultView;
        if (out) out.addEventListener("unload", () => { if (unwatch) unwatch(); try { Services.prefs.removeObserver(today, obs); } catch (e) {} }, { once: true });
    }

    /** Each band's "Learn more" (MJT 2026-12-20 16:45: "Any explanation should not be longer than one line.
     *  Anything else should move to the online documentation"): a link at the end of the band's first
     *  description, as Zotero's own "Learn more" (preferences_account.xhtml, the sync intro), to the band's
     *  section of the guide. Fluent clones a named link into the translated line, so one listener on the
     *  pane opens every one in the browser through Zotero.launchURL: a plain click would navigate the
     *  Settings window itself. */
    function bindGuideLinks(doc) {
        const ms = wvMainSection(doc) as (Element & { _wvGuideBound?: boolean }) | null;
        if (!ms || ms._wvGuideBound) return;
        ms._wvGuideBound = true;
        ms.addEventListener("click", (e: Event) => {
            const a = (e.target as Element | null)?.closest?.("a.wv-guide-link[href]");
            if (!a) return;
            e.preventDefault();
            e.stopPropagation();
            try { Zotero.launchURL(a.getAttribute("href") || ""); } catch (er) { dbg("guide link err: " + wvPrErrText(er)); }
        });
    }

    /** Reveal matches inside a collapsed section. Zotero's search highlights a
     *  match but never opens a <details>, so while the Settings search box has
     *  text we force every `.wv-collapsible` open (App link schemes) AND mark
     *  the pane `.wv-searching` so the collapse CSS stops hiding collapsed
     *  sections; when it's cleared we undo both. `document` is the prefs window,
     *  so the search field is reachable directly. */
    function bindSearchExpand(doc) {
        let sf: any = null;
        try { sf = document.getElementById("prefs-search"); } catch (e) {}
        if (!sf || sf._wvExpandBound) return;
        sf._wvExpandBound = true;
        const apply = () => {
            try {
                const active = !!(sf.value && String(sf.value).trim());
                const ms = wvMainSection(doc);
                if (ms) ms.classList.toggle("wv-searching", active);
                const items = doc.querySelectorAll("details.wv-collapsible");
                for (const dt of items as any) {
                    if (active) {
                        if (!dt.open) { dt.dataset.wvForcedOpen = "1"; dt.open = true; }
                    } else if (dt.dataset.wvForcedOpen) {
                        dt.open = false;
                        delete dt.dataset.wvForcedOpen;
                    }
                }
            } catch (e) { dbg("searchExpand err: " + e); }
        };
        sf.addEventListener("command", apply);
        sf.addEventListener("input", apply);
        apply();   // sync now in case the pane mounts with a search already typed
    }

    /** Search blocks: Zotero's Settings search hides every direct child of
     *  the pane with no match, so each setting is its own block and its
     *  section / sub-section / group header ([data-wv-head="K"]) is another.
     *  Keep a header shown while any block under it ([data-wv-in~="K"])
     *  survives the search -- a CSS :has() rule per key, so there is no race
     *  with Zotero's async, root-by-root search pass. Zotero's own rule is
     *  `.hidden-by-search { display: none !important }`; the higher
     *  specificity here wins, and `revert` restores the element's own
     *  display. A header with no surviving block stays hidden, so a search
     *  with no Weavero match still hides the whole pane. */
    function bindSearchHeaders(doc) {
        const ms: any = wvMainSection(doc);
        if (!ms || ms._wvSearchHeadBound) return;
        ms._wvSearchHeadBound = true;
        const keys = Array.from(new Set((Array.from(ms.querySelectorAll("[data-wv-head]")) as any[])
            .map((e) => e.getAttribute("data-wv-head")).filter(Boolean)));
        if (!keys.length) return;
        const rules = keys.map((k) =>
            `.main-section > [data-wv-head="${k}"].hidden-by-search:has(~ [data-wv-in~="${k}"]:not(.hidden-by-search))`
            + " { display: revert !important; }").join("\n")
            // The reverse, for blocks that are the master switch's own scope
            // (`data-wv-with`, e.g. Hide Title Bar's "Apply to" row): shown
            // whenever their header itself matches -- a search for "hide
            // title" showed the switch without the windows it applies to
            // (MJT 2026-10-05).
            + "\n" + keys.map((k) =>
                `.main-section > [data-wv-head="${k}"]:not(.hidden-by-search) ~ [data-wv-with~="${k}"].hidden-by-search`
                + " { display: revert !important; }").join("\n");
        // Into the pane's existing <style>: a new element in .main-section
        // would be one more search root of its own.
        const st: any = ms.querySelector("style");
        if (st) st.textContent += "\n" + rules;
    }

    /** Don't toggle a checkbox / radio when the user was SELECTING its label
     *  text (drag-to-select, so it can be copied). Native XUL toggles on the
     *  mouseup `click`; if the gesture moved the pointer or left a non-empty
     *  selection, swallow that click in CAPTURE phase (on the pane root, before
     *  it reaches the checkbox) so the toggle is suppressed but the selection
     *  stays. A plain click (no movement, collapsed selection) still toggles. */
    function bindLabelClickGuard(doc) {
        const root = doc.querySelector(".main-section") || doc.documentElement;
        if (!root || root._wvLabelGuard) return;
        root._wvLabelGuard = true;
        let downX = 0, downY = 0, onLabel = false;
        root.addEventListener("mousedown", (e: any) => {
            try {
                downX = e.screenX; downY = e.screenY;
                onLabel = !!(e.target && e.target.closest
                    && e.target.closest(".checkbox-label, .radio-label"));
            } catch (er) { onLabel = false; }
        }, true);
        root.addEventListener("click", (e: any) => {
            if (!onLabel) return;
            let moved = 999, hasSel = false;
            try { moved = Math.abs(e.screenX - downX) + Math.abs(e.screenY - downY); } catch (er) {}
            try {
                const sel = (doc.defaultView || (typeof window !== "undefined" ? window : null));
                const s = sel && sel.getSelection && sel.getSelection();
                hasSel = !!(s && !s.isCollapsed && String(s).length);
            } catch (er) {}
            if (moved > 4 || hasSel) {
                try { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); } catch (er) {}
            }
        }, true);
    }

    /** Outline text size: radios for the mode + a px dropdown for Fixed,
     *  both writing the one pref `weavero.outlineTextSize`. */
    function bindOutlineTextSize(doc) {
        const rg: any = doc.getElementById("wv-outline-textsize-mode");
        const ml: any = doc.getElementById("wv-outline-textsize-px");
        if (!rg || !ml || rg._wvBound) return;
        rg._wvBound = true;
        const FIXED = ["8", "9", "10", "11", "12", "13", "14", "15", "16", "18", "20", "24"];
        const plugin: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
        const current = () => {
            let v = "zotero";
            try { v = String(Zotero.Prefs.get("weavero.outlineTextSize") || "zotero"); } catch (e) {}
            try { if (plugin && plugin._wvOutlineTextSizeNorm) v = plugin._wvOutlineTextSizeNorm(v) || "zotero"; } catch (e) {}
            return v;
        };
        const v = current();
        // Current sizes in the two Zotero labels (weavero.ftl's -px messages).
        try {
            if (plugin && plugin._wvOutlineSizePx) {
                for (const r of Array.from(rg.querySelectorAll("radio")) as any[]) {
                    const m = r.getAttribute("value");
                    if (m === "zotero") setL10n(r, "weavero-pref-outline-size-zotero-px", { px: plugin._wvOutlineSizePx("zotero") });
                    if (m === "itemPane") setL10n(r, "weavero-pref-outline-size-item-pane-px", { px: plugin._wvOutlineSizePx("itemPane") });
                }
            }
        } catch (e) {}
        const show = (s: string) => {
            const fixed = FIXED.includes(s);
            rg.value = fixed ? "fixed" : s;
            ml.value = fixed ? s : "13";
        };
        show(v);
        resyncs.push(() => show(current()));
        const write = () => {
            const mode = rg.value;
            const out = mode === "fixed" ? (FIXED.includes(ml.value) ? ml.value : "13") : (mode === "itemPane" ? "itemPane" : "zotero");
            try { Zotero.Prefs.set("weavero.outlineTextSize", out); } catch (e) { dbg("outline size write err: " + e); }
        };
        rg.addEventListener("select", write);
        rg.addEventListener("command", write);
        // Picking a px size means Fixed.
        ml.addEventListener("command", () => { rg.value = "fixed"; write(); });
    }

    /** Outline keyboard shortcuts (issue #51): click a box, press the keys.
     *  Lone modifiers wait for the key; Esc or leaving the box cancels;
     *  Remove clears. A combination someone already uses is refused, with
     *  its owner named (the plugin's _wvOutlineKeyConflict). */
    function bindOutlineKeys(doc) {
        const box: any = doc.getElementById("wv-outline-keys");
        if (!box || box._wvBound) return;
        box._wvBound = true;
        const P = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
        for (const row of Array.from(box.querySelectorAll(".wv-okey-row")) as any[]) {
            const id = row.getAttribute("data-wv-okey");
            const input: any = row.querySelector(".wv-okey-input");
            const clear: any = row.querySelector(".wv-okey-clear");
            const msg: any = row.querySelector(".wv-okey-msg");
            const show = () => {
                const p = P();
                const s = p ? p._wvOutlineKeyGet(id) : null;
                input.value = s ? p._wvOutlineKeyLabel(s) : "";
                input.placeholder = wvStr("weavero-pref-outline-key-none");
                clear.disabled = !s;
            };
            const say = (t: string, bad: boolean) => { msg.textContent = t; msg.classList.toggle("wv-okey-bad", !!bad); };
            /** The shortcut set; refused, it is said here, where "Saved." or "Removed." was. */
            const keep = (v: string): boolean => {
                try { Zotero.Prefs.set("weavero.outlineKey." + id, v); return true; }
                catch (er) { Zotero.logError(er as Error); say(wvStr("weavero-unsaved-setting"), true); return false; }
            };
            show();
            resyncs.push(show);
            input.addEventListener("focus", () => { input.value = ""; input.placeholder = wvStr("weavero-pref-outline-key-press"); say(wvStr("weavero-pref-outline-key-esc-hint"), false); });
            input.addEventListener("blur", () => { show(); if (!msg.classList.contains("wv-okey-bad")) say("", false); });
            input.addEventListener("keydown", (e: any) => {
                try {
                    if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) return;   // keep Tab for moving on
                    e.preventDefault(); e.stopPropagation();
                    if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) { say("", false); input.blur(); return; }
                    const p = P(); if (!p) return;
                    const s = p._wvOutlineKeySpecFromEvent(e);
                    if (!s) return;   // a modifier alone: wait for the key
                    const owner = p._wvOutlineKeyConflict(s, id);
                    if (owner) { say(wvStr("weavero-pref-outline-key-taken", { keys: p._wvOutlineKeyLabel(s), owner }), true); return; }
                    if (!keep(JSON.stringify(s))) return;
                    say(wvStr("weavero-pref-outline-key-saved"), false);
                    input.blur();
                } catch (er) { dbg("outline key record err: " + er); }
            });
            clear.addEventListener("click", () => {
                if (keep("")) say(wvStr("weavero-pref-outline-key-removed"), false);
                show();
            });
        }
    }

    // The item pane sections' Settings grid (the levels' defaults and the
    // "always shown" pins, dev.112-161) is gone from the pane (MJT
    // 2026-11-03, "Remove these settings. They are just confusing at the
    // moment, so I will just design the default first"); the prefs stay,
    // read by pane-scope.ts, at their table defaults.

    /** "Up to 2 lines" reads wrong under Fixed height, which is exactly that many
     *  (MJT 2026-11-06): the lead's message selects on the mode. */
    function bindTitleLinesLead(doc) {
        const rg = doc.getElementById("wv-title-lines");
        const lead = doc.getElementById("wv-title-lines-lead");
        if (!rg || !lead || lead._wvBound) return;
        lead._wvBound = true;
        const show = () => { setL10n(lead, null, { mode: rg.value === "fixed" ? "fixed" : "other" }); };
        rg.addEventListener("select", show);
        rg.addEventListener("command", show);
        show();
        resyncs.push(show);
    }

    /** "Build Zotero's structure data for all PDFs" (modules/sdt-build.ts,
     *  citations M5): no native binding -- turning it on counts the library and
     *  shows the costs first (the plugin's _wvSbAskOn); off and Stop turn the pref
     *  off. Hidden where the API is missing. A status line (counting, progress and
     *  time left, waiting, paused, done) and Pause / Resume, Stop, refreshed every
     *  second while the pane is open. */
    function bindSdtBuild(doc) {
        const block: any = doc.getElementById("wv-sdt-build-block");
        const cb: any = doc.getElementById("wv-sdt-build");
        if (!block || !cb || cb._wvBound) return;
        cb._wvBound = true;
        const P = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
        const p0: any = P();
        if (!p0 || typeof p0._wvSbApi !== "function" || !p0._wvSbApi()) {
            block.style.setProperty("display", "none", "important");
            return;
        }
        const status: any = doc.getElementById("wv-sdt-build-status");
        const btns: any = doc.getElementById("wv-sdt-build-btns");
        const pause: any = doc.getElementById("wv-sdt-build-pause");
        const stop: any = doc.getElementById("wv-sdt-build-stop");
        const details = doc.getElementById("wv-sdt-build-details");
        // "Your libraries": a heading, the status line, one line per count (the
        // plugin's _wvSbStatsL10n names the lines to show, by key).
        const stats = doc.getElementById("wv-sdt-stats");
        const ROWS = ["pdfs", "built", "failed", "other", "todo", "disk", "missing", "time", "space"];
        const rowEl: Record<string, ReturnType<typeof doc.getElementById>> = {};
        for (const k of ROWS) rowEl[k] = doc.getElementById("wv-sdt-st-" + k);
        const prefOn = (k) => { try { return Zotero.Prefs.get("weavero." + k) === true; } catch (e) { return false; } };
        // g5cf.4 (MJT 2026-12-10 09:24, "Ok"): the Structure Data band's box, before its name,
        // is this option: it takes the empty slot bindG5Aggregate left (that slot stays where
        // the API is missing, above). One path for both boxes (`toggle`): ticking shows the
        // costs first, unticking stops the build; `sync` keeps them together. Not a G5
        // aggregate box (no wv-g5-agg class, not in data-wv-switches): the Literature group's
        // box never starts a build.
        let band: WvG5Box | null = null;
        const bandLab: Element | null = doc.querySelector('.wv-pane .wv-g11[data-wv-head="g11-sdtdata"] > label');
        if (bandLab) {
            let b = bandLab.querySelector(":scope > checkbox.wv-g11-slot, :scope > checkbox.wv-g11-sdt") as WvG5Box | null;
            const h2 = bandLab.querySelector(":scope > h2");
            if (!b) {
                b = doc.createXULElement("checkbox") as WvG5Box;
                b.setAttribute("native", "true");
                bandLab.insertBefore(b, h2);
            }
            b.className = "wv-g11-sdt";
            b.removeAttribute("aria-hidden");
            b.removeAttribute("tabindex");
            if (h2) {
                if (!h2.id) h2.id = "wv-g11h-g11-sdtdata";
                b.setAttribute("aria-labelledby", h2.id);
            }
            band = b;
        }
        let lastStatus = "";
        const lastRow: Record<string, string> = {};
        const sync = () => {
            const p: any = P();
            if (!p || typeof p._wvSbStatusL10n !== "function") return;
            const on = prefOn("referencesBuildStructure");
            const zotero = !!p._wvSbZoteroBuilds();
            if (cb.checked !== on) cb.checked = on;
            // Off while Remove Built Data runs, as that block's own button is (the
            // plugin's _wvSbAskOn refuses then too).
            const busy = zotero || !!p._wvSbAsking || !!p._wvSbCleaning;
            wvSetBoolAttr(cb, "disabled", busy);
            if (band) {
                if (band.checked !== on) band.checked = on;
                // The option's block is greyed with References off (data-gated-by); the
                // band's box, outside it, follows.
                wvSetBoolAttr(band, "disabled", busy || !prefOn("enableReferences"));
            }
            const s = p._wvSbStatusL10n();
            const key = s ? s.id + JSON.stringify(s.args || {}) : "";
            if (key !== lastStatus) {
                lastStatus = key;
                if (s) setL10n(status, s.id, s.args || {});
                wvSetBoolAttr(status, "hidden", !s);
            }
            const t = typeof p._wvSbStatsL10n === "function" ? p._wvSbStatsL10n() : null;
            const shown: Record<string, { id: string; args: Record<string, unknown> }> = {};
            if (t) {
                for (const r of t.rows) shown[r.key] = r;
                // The first count: its progress on the PDFs line.
                if (t.counting && !s) shown.pdfs = { id: "weavero-sdt-build-status-counting", args: { done: t.counting.done, total: t.counting.total } };
            }
            for (const k of ROWS) {
                const el = rowEl[k];
                if (!el) continue;
                const r = shown[k];
                const rk = r ? r.id + JSON.stringify(r.args || {}) : "";
                if (rk === lastRow[k]) continue;
                lastRow[k] = rk;
                if (r) setL10n(el, r.id, r.args || {});
                wvSetBoolAttr(el, "hidden", !r);
            }
            wvSetBoolAttr(stats, "hidden", !s && !Object.keys(shown).length);
            // Details… shows on or off (MJT 2026-12-04, sdtui Q4: off, its window has the
            // counts and the lists, no run); Pause and Stop only while the option is on.
            // None of them where Zotero builds the data itself.
            // And only while there is a run to pause or stop -- a count, a build, a wait for
            // the computer to be idle -- or while paused (Resume): with the data up to date
            // they read as a build under way (MJT 2026-12-20 16:42, "Is it currently being
            // built?", status "up to date", nothing queued). The option's box still turns it off.
            const paused = prefOn("referencesBuildStructurePaused");
            const sbSt = String((p._wvSbStO && p._wvSbStO.state) || "");
            const live = paused || !!p._wvSbRunning || sbSt === "scanning" || sbSt === "running" || sbSt === "waiting";
            wvSetBoolAttr(btns, "hidden", zotero);
            wvSetBoolAttr(pause, "hidden", !on || !live);
            wvSetBoolAttr(stop, "hidden", !on || !live);
            const want = prefOn("referencesBuildStructurePaused") ? "weavero-sdt-build-resume" : "weavero-sdt-build-pause";
            if (pause.getAttribute("data-l10n-id") !== want) setL10n(pause, want, {});
        };
        const toggle = async (want: boolean) => {
            const p: any = P();
            if (!p) return;
            if (want) {
                // On only once the costs were shown and confirmed.
                cb.checked = false;
                if (band) band.checked = false;
                try { await p._wvSbAskOn(doc.defaultView); } catch (e) { dbg("sdt build ask err: " + e); }
            }
            else p._wvSbTurnOff();
            sync();
        };
        cb.addEventListener("command", () => { void toggle(!!cb.checked); });
        const bandBox = band;
        if (bandBox) bandBox.addEventListener("command", () => { void toggle(!!bandBox.checked); });
        pause.addEventListener("click", () => { const p: any = P(); if (p) p._wvSbSetPaused(!prefOn("referencesBuildStructurePaused")); sync(); });
        stop.addEventListener("click", () => { const p: any = P(); if (p) p._wvSbTurnOff(); sync(); });
        if (details) details.addEventListener("click", () => { const p = P(); if (p && typeof p._wvSbDetailsOpen === "function") p._wvSbDetailsOpen(doc.defaultView); });
        const win: any = doc.defaultView;
        // Counted once the block is in view (its section unfolded, scrolled to), as
        // Remove Built Data measures (bindSdtClean): the count stats every PDF's folder.
        const count = () => {
            const p = P();
            if (!p || typeof p._wvSbStats !== "function") return;
            try { p._wvSbStats().then(() => { try { sync(); } catch (e) {} }, () => {}); } catch (e) { dbg("sdt stats err: " + wvPrErrText(e)); }
        };
        let io: { observe(target: unknown): void; disconnect(): void } | null = null;
        try {
            if (win && win.IntersectionObserver) {
                io = new win.IntersectionObserver((entries) => {
                    for (const e of entries) if (e.isIntersecting) { count(); break; }
                }, { threshold: 0 }) as { observe(target: unknown): void; disconnect(): void };
                io.observe(block);
            }
        } catch (e) { io = null; }
        if (!io) count();
        let iv: any = null;
        try { iv = win.setInterval(() => { try { sync(); } catch (e) {} }, 1000); } catch (e) {}
        const unloadAt = paneUnloadTarget(doc) || win;
        if (unloadAt) unloadAt.addEventListener("unload", () => { try { win.clearInterval(iv); } catch (e) {} try { if (io) io.disconnect(); } catch (e) {} }, { once: true });
        sync();
        // Bound (the suite waits for it before it clicks).
        block.setAttribute("data-wv-bound", "true");
    }

    /** Remove Built Data (modules/sdt-build.ts, MJT 2026-11-24): the line says what
     *  the built data takes, measured in the background once the block is in view (the
     *  plugin's _wvSbCleanMeasure: "Measuring…" meanwhile, nothing when there is
     *  none); the button asks, then removes (_wvSbCleanAsk); while that runs, its
     *  progress, then what it removed. Shown on every Zotero: without
     *  Zotero.SDT.ensure the build option is hidden, but the Cited by index is
     *  built there too. Refreshed every second while the pane is open. */
    function bindSdtClean(doc) {
        const block: any = doc.getElementById("wv-sdt-clean-block");
        const btn: any = doc.getElementById("wv-sdt-clean");
        if (!block || !btn || btn._wvBound) return;
        btn._wvBound = true;
        const P = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
        const p0: any = P();
        if (!p0 || typeof p0._wvSbCleanMeasure !== "function") {
            block.style.setProperty("display", "none", "important");
            return;
        }
        const line: any = doc.getElementById("wv-sdt-clean-size");
        const result: any = doc.getElementById("wv-sdt-clean-result");
        // Cited by paused for the free space, or its index's writes failing (safety-5).
        const disk = doc.getElementById("wv-cb-disk-note");
        const last = { line: "", result: "", disk: "" };
        const show = (el, s, k) => {
            const key = s ? s.id + JSON.stringify(s.args || {}) : "";
            if (key === last[k]) return;
            last[k] = key;
            if (s) setL10n(el, s.id, s.args || {});
            wvSetBoolAttr(el, "hidden", !s);
        };
        const sync = () => {
            const p: any = P();
            if (!p || typeof p._wvSbCleanL10n !== "function") return;
            const s = p._wvSbCleanL10n();
            show(line, s.line, "line");
            show(result, s.result, "result");
            if (disk && typeof p._wvCbDiskNoteL10n === "function") show(disk, p._wvCbDiskNoteL10n(), "disk");
            // busy covers Build's count and warning too (_wvSbAsking), as the Build
            // checkbox is off while this cleaning runs.
            wvSetBoolAttr(btn, "disabled", !!(s.busy || s.empty));
        };
        btn.addEventListener("click", async () => {
            const p: any = P();
            if (!p) return;
            wvSetBoolAttr(btn, "disabled", true);
            try { await p._wvSbCleanAsk(doc.defaultView); } catch (e) { dbg("sdt clean err: " + e); }
            sync();
        });
        // Measured once the block is in view -- its section unfolded, scrolled to --
        // not when the pane opens: a measure stats every attachment's folder, and
        // the pane measured it each time Settings opened, the block folded or far
        // below (code review 2026-12-02, upgrade-8). The button measures anyway
        // (_wvSbCleanAsk); a measure is kept a few seconds (SB_MEASURE_FRESH_MS).
        const measure = () => {
            const p = P();
            if (!p) return;
            try { p._wvSbCleanMeasure().then(() => { try { sync(); } catch (e) {} }, () => {}); } catch (e) { dbg("sdt measure err: " + e); }
        };
        const win: any = doc.defaultView;
        let io: { observe(target: unknown): void; disconnect(): void } | null = null;
        try {
            if (win && win.IntersectionObserver) {
                io = new win.IntersectionObserver((entries) => {
                    for (const e of entries) if (e.isIntersecting) { measure(); break; }
                }, { threshold: 0 }) as { observe(target: unknown): void; disconnect(): void };
                io.observe(block);
            }
        } catch (e) { io = null; }
        if (!io) measure();
        let iv: any = null;
        try { iv = win.setInterval(() => { try { sync(); } catch (e) {} }, 1000); } catch (e) {}
        const unloadAt = paneUnloadTarget(doc) || win;
        if (unloadAt) unloadAt.addEventListener("unload", () => { try { win.clearInterval(iv); } catch (e) {} try { if (io) io.disconnect(); } catch (e) {} }, { once: true });
        sync();
        // Bound (the suite waits for it before it clicks).
        block.setAttribute("data-wv-bound", "true");
    }

    /** Settings -> Feeds, ONE band (DEC-48 Q6, page state SE4, under half a screen: DEC-29).
     *  The switches are prefs; the rest is the plugin's: who "you" are (the This Is Me record,
     *  Q9), the way to the lists (Researchers; the Keyword Alerts and Watched Papers window,
     *  which also holds the Citation alerts), the one-time move of the typed names to
     *  Researchers and its Undo. The Alerts File is in the right-click of Feeds (SE1). */
    function bindFeeds(doc) {
        const P = (Zotero.Weavero && (Zotero.Weavero as { plugin?: unknown }).plugin) as FdPrefsPlugin | undefined;
        if (!P || typeof P._wvFdSettingsGet !== "function") return;
        const status = doc.getElementById("wv-fd-move-status") as HTMLElement | null;
        const say = (t: string) => { if (status) status.textContent = t; };
        const errText = (e: unknown): string => (e instanceof Error ? e.message : typeof e === "string" ? e : JSON.stringify(e));
        const el = (id: string) => doc.getElementById(id) as HTMLElement | null;
        // Who "you" are: what counts NOW (feeds.ts _wvFdBand, lib wvFdYou) -- the typed Your
        // names before the move, This Is Me after it (master's review of 3b, point 2). With
        // Researchers off: the ★ records that still count, and Turn Researchers On (Q4 and its
        // refinement of 11 Dec 15:26: nobody followed, no note). Manage in Researchers only
        // with Researchers on. Drawn again when Researchers is switched, here or elsewhere.
        const you = el("wv-fd-you"), offLine = el("wv-fd-people-off"), onRow = el("wv-fd-people-on-row"), manage = el("wv-fd-manage");
        let bandSeq = 0;
        const showBand = (): Promise<void> => {
            const my = ++bandSeq;
            if (typeof P._wvFdBand !== "function") return Promise.resolve();
            return P._wvFdBand().then((b) => {
                if (my !== bandSeq) return;
                const y = b.you;
                if (you) {
                    you.textContent = y.kind === "self" ? wvStr("weavero-pref-feeds-you", { name: wvHanShown(y.name) }, null)
                        : y.kind === "self-later" ? wvStr("weavero-pref-feeds-you-later", { name: wvHanShown(y.name) }, null)
                        : y.kind === "typed" ? wvStr("weavero-pref-feeds-you-typed", { names: y.names.join("; ") }, null)
                        : wvStr(b.peopleOn ? "weavero-pref-feeds-you-none" : "weavero-pref-feeds-you-none-off", null, null);
                }
                if (offLine) {
                    offLine.textContent = b.offFollowed ? wvStr("weavero-pref-feeds-people-off", { count: b.offFollowed }, null) : "";
                    wvSetBoolAttr(offLine, "hidden", !b.offFollowed);
                }
                if (onRow) wvSetBoolAttr(onRow, "hidden", !(b.offFollowed || (!b.peopleOn && y.kind === "none")));
                if (manage) wvSetBoolAttr(manage, "hidden", !b.peopleOn);
                if (you) you.setAttribute("data-wv-bound", "true");
            }, (e: unknown) => { if (you) you.textContent = wvStr("weavero-pref-feeds-failed", { error: errText(e) }, null); });
        };
        showBand().catch(() => {});
        const onB = el("wv-fd-people-on") as (HTMLButtonElement & { _wvBound?: boolean }) | null;
        if (onB && !onB._wvBound) {
            onB._wvBound = true;
            onB.addEventListener("click", () => {
                try { Zotero.Prefs.set("weavero.enablePeople", true); } catch (e) { dbg("feeds: turn Researchers on err: " + errText(e)); }
                showBand().catch(() => {});
            });
        }
        try {
            const peopleObs = Zotero.Prefs.registerObserver("weavero.enablePeople", () => { showBand().catch(() => {}); });
            const unloadAt = paneUnloadTarget(doc) || (doc.defaultView || (typeof window !== "undefined" ? window : null));
            if (unloadAt) unloadAt.addEventListener("unload", () => { try { Zotero.Prefs.unregisterObserver(peopleObs); } catch (e) {} }, { once: true });
        }
        catch (e) {}
        // The move of the typed names: what it would do, with the names by group behind Show
        // Names (closed at first, so the band stays under half a screen; the Review lists who
        // joins, Q2; each group folded to its first FD_FOLD, then "and N more"), or what it did,
        // with Undo. Apply hands the plan shown back to the move, which refuses another one (a
        // record ★ or made in Researchers since): the plan applied is the plan shown.
        const moveBlock = el("wv-fd-move-block");
        const moveLine = el("wv-fd-move"), listBox = el("wv-fd-move-list");
        const namesB = el("wv-fd-move-names") as (HTMLButtonElement & { _wvBound?: boolean }) | null;
        const applyB = el("wv-fd-move-apply") as HTMLButtonElement | null, undoB = el("wv-fd-move-undo") as HTMLButtonElement | null;
        let namesOpen = false;
        const showNames = () => {
            if (!namesB || !listBox) return;
            const namesId = namesOpen ? "weavero-pref-feeds-move-names-hide" : "weavero-pref-feeds-move-names-show";
            // Its words now, and its l10n id kept with them (prefs-l10n.spec.js: a button of the pane carries one).
            namesB.setAttribute("data-l10n-id", namesId);
            namesB.textContent = wvStr(namesId, null, null);
            namesB.setAttribute("aria-expanded", namesOpen ? "true" : "false");
            wvSetBoolAttr(listBox, "hidden", !namesOpen);
        };
        if (namesB && !namesB._wvBound) {
            namesB._wvBound = true;
            namesB.addEventListener("click", () => { namesOpen = !namesOpen; showNames(); });
        }
        const FD_FOLD = 10;
        const HTML_NS = "http://www.w3.org/1999/xhtml";
        const group = (key: string, names: string[], l10n: string): HTMLElement => {
            const p = doc.createElementNS(HTML_NS, "p") as HTMLElement;
            p.className = "wv-desc";
            p.id = "wv-fd-move-g-" + key;
            const fill = (all: boolean) => {
                const shown = all ? names : names.slice(0, FD_FOLD);
                const more = names.length - shown.length;
                p.textContent = wvStr(l10n, { names: shown.join("; ") }, null);
                if (more <= 0) return;
                p.append(" ");
                const a = doc.createElementNS(HTML_NS, "a") as HTMLAnchorElement;
                a.id = p.id + "-more";
                a.className = "wv-fd-more";
                a.setAttribute("href", "#");
                a.textContent = wvStr("weavero-pref-feeds-move-more", { count: more }, null);
                a.addEventListener("click", (ev) => { ev.preventDefault(); fill(true); });
                p.append(a);
            };
            fill(false);
            return p;
        };
        let moveSeq = 0, shownSig = "";
        const showMove = async () => {
            const my = ++moveSeq;
            if (!moveBlock || !moveLine || !listBox || !applyB || !undoB) return;
            const p = await P._wvFdMovePlan();
            const s = await P._wvFdSettingsGet();
            if (my !== moveSeq) return;
            const mv = s.move || null;
            const canUndo = !!mv && wvFdMoveCanUndo(mv);
            const groups: Array<[string, string[], string]> = p.due
                ? [
                    ["follow", [...p.follow.map((x) => x.name), ...p.already.map((x) => x.name)], "weavero-pref-feeds-move-list-follow"],
                    ["create", p.create, "weavero-pref-feeds-move-list-create"],
                    ["ask", p.ask.map((a) => a.name), "weavero-pref-feeds-move-ask"],
                    ["forms", p.forms, "weavero-pref-feeds-move-list-forms"],
                    ["noself", p.noSelf, "weavero-pref-feeds-move-list-noself"],
                    ["joins", p.joinNames.map(wvHanShown), "weavero-pref-feeds-move-list-joins"],
                ]
                // After the move: the "Which one?" names still open -- answered on the candidates'
                // cards in Researchers, To check -- and those no record has any more (they count as
                // typed names; master's point B5).
                : [["ask", p.askOpen, "weavero-pref-feeds-move-ask-open"], ["asklost", p.askLost, "weavero-pref-feeds-move-ask-lost"]];
            let line = "";
            if (p.due && p.blocked) line = wvStr("weavero-pref-feeds-move-blocked", { why: p.blocked }, null);
            else if (p.due) line = wvStr("weavero-pref-feeds-move-due", { follow: p.follow.length + p.already.length, create: p.create.length, ask: p.ask.length, forms: p.forms.length }, null);
            else if (canUndo) {
                let date = mv.at;
                try { date = new Date(mv.at).toLocaleDateString(); } catch (e) {}
                // Nothing of its own left (its only names answered None of Them): the counts would all read 0.
                line = mv.starred.length + mv.created.length + mv.forms.length
                    ? wvStr("weavero-pref-feeds-move-done", { date, starred: mv.starred.length, created: mv.created.length, forms: mv.forms.length }, null)
                    : wvStr("weavero-pref-feeds-move-done-reviewed", { date }, null);
            }
            shownSig = p.due && !p.blocked ? p.sig : "";
            moveLine.textContent = line;
            listBox.replaceChildren(...groups.filter((g) => g[1].length).map((g) => group(g[0], g[1], g[2])));
            if (namesB) wvSetBoolAttr(namesB, "hidden", !listBox.childElementCount);
            showNames();
            wvSetBoolAttr(applyB, "hidden", !(p.due && !p.blocked));
            wvSetBoolAttr(undoB, "hidden", !(canUndo && !p.due));
            wvSetBoolAttr(moveBlock, "hidden", !line && !listBox.childElementCount);
        };
        const moveBtn = (b: HTMLButtonElement | null, run: () => Promise<unknown>, done: string) => {
            if (!b || (b as { _wvBound?: boolean })._wvBound) return;
            (b as { _wvBound?: boolean })._wvBound = true;
            b.addEventListener("click", () => {
                b.disabled = true;
                run().then(() => { say(wvStr(done, null, null)); }, (e: unknown) => {
                    // Researchers changed since the Review was shown: nothing was moved; the new
                    // Review is drawn below, to be checked before moving.
                    if (e && (e as { wvFdPlanChanged?: boolean }).wvFdPlanChanged) say(wvStr("weavero-pref-feeds-move-changed", null, null));
                    else {
                        const r = wvFdRefusalOf(e);
                        dbg("feeds move err: " + errText(e));
                        say(r ? wvStr("weavero-pref-feeds-refused", r, null) : wvStr("weavero-pref-feeds-failed", { error: errText(e) }, null));
                    }
                })
                    .then(() => Promise.all([showMove(), showBand()])).catch(() => {}).then(() => { b.disabled = false; }).catch(() => {});
            });
        };
        moveBtn(applyB, () => P._wvFdMoveApply(shownSig), "weavero-pref-feeds-moved");
        moveBtn(undoB, () => P._wvFdMoveUndo(), "weavero-pref-feeds-undone");
        showMove().catch((e: unknown) => { dbg("feeds move plan err: " + errText(e)); if (moveBlock) wvSetBoolAttr(moveBlock, "hidden", true); })
            .then(() => { if (moveBlock) moveBlock.setAttribute("data-wv-bound", "true"); }).catch(() => {});
        // The way to the lists.
        const btn = (id: string, run: () => unknown) => {
            const b = doc.getElementById(id) as (HTMLElement & { _wvBound?: boolean }) | null;
            if (!b || b._wvBound) return;
            b._wvBound = true;
            b.addEventListener("click", () => {
                Promise.resolve().then(run).catch((e: unknown) => say(wvStr("weavero-pref-feeds-failed", { error: errText(e) }, null)));
            });
        };
        // Researchers in the main window (the followed researchers and This Is Me live there);
        // the small window for the keyword alerts and the watched papers.
        btn("wv-fd-manage", () => {
            const mw = Zotero.getMainWindow();
            if (!mw) return;
            P._wvPeopleTabOpen(mw, {});
            try { mw.focus(); } catch (e) {}
        });
        btn("wv-fd-alerts-open", () => { P._wvFdAlertsOpen(window); });
    }

    /** Settings -> Backups (modules/backups.ts): where the backups are, the
     *  last one, a failure, a waiting restore; Back Up Now, Restore… (a list
     *  of the backups, then what restoring the one picked would change, per
     *  store), Export…, Import… (the file's own preview), Open Folder. A restore
     *  or an import is confirmed once (restart now / at the next start /
     *  cancel) and then waits for the next start. Every button goes through
     *  the plugin; nothing here touches a file. */
    /** Settings -> Merging Duplicates -> Not duplicates (modules/nondup.ts): the count
     *  of marked pairs, Import from Zoplicate… and Export… (Zoplicate's file format). */
    function bindNonDup(doc: Document) {
        interface NdPlugin {
            _wvNdStats(): Promise<{ pairs: number; waiting: number }>;
            _wvNdExportDoc(): Promise<unknown>;
            _wvNdImportDoc(d: unknown): Promise<{ added: number; already: number; waiting: number; libsMissing: number; unsaved: string }>;
        }
        interface NdPicker {
            init(w: unknown, title: string, mode: number): void;
            appendFilter(name: string, pat: string): void;
            show(): Promise<number>;
            defaultString: string; file: { path?: string } | string; modeSave: number; modeOpen: number; returnOK: number; returnReplace: number;
        }
        const block = doc.getElementById("wv-nd-block") as (HTMLElement & { _wvBound?: boolean }) | null;
        if (!block || block._wvBound) return;
        const P = (): NdPlugin | null => {
            const W = (Zotero as unknown as { Weavero?: { plugin?: unknown } }).Weavero;
            const p = W && W.plugin as Partial<NdPlugin> | undefined;
            return p && typeof p._wvNdStats === "function" ? p as NdPlugin : null;
        };
        if (!P()) { block.hidden = true; return; }
        block._wvBound = true;
        const win = doc.defaultView;
        const count = doc.getElementById("wv-nd-count");
        const status = doc.getElementById("wv-nd-status");
        const str = (id: string, args?: Record<string, unknown>) => wvStr(id, args || null, null);
        const say = (t: string) => { if (status) status.textContent = t || ""; };
        const errText = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : "?");
        const refresh = async () => {
            const p = P();
            if (!p || !count) return;
            const s = await p._wvNdStats();
            const waiting = s.waiting ? " " + str("weavero-pref-nondup-waiting", { count: s.waiting }) : "";
            count.textContent = str("weavero-pref-nondup-count", { count: s.pairs }) + waiting;
        };
        const pick = async (mode: "open" | "save"): Promise<string | null> => {
            const CU = ChromeUtils as unknown as { importESModule(u: string): { FilePicker: new () => NdPicker } };
            const { FilePicker } = CU.importESModule("chrome://zotero/content/modules/filePicker.mjs");
            const fp = new FilePicker();
            fp.init(win, str(mode === "save" ? "weavero-pref-nondup-export" : "weavero-pref-nondup-import"), mode === "save" ? fp.modeSave : fp.modeOpen);
            fp.appendFilter("JSON", "*.json");
            if (mode === "save") fp.defaultString = "zoplicate-nonduplicates.json";
            const rv = await fp.show();
            if (rv !== fp.returnOK && rv !== fp.returnReplace) return null;
            const f = fp.file;
            return typeof f === "string" ? f : (f && f.path) || null;
        };
        const run = (id: string, fn: () => Promise<void>) => {
            const b = doc.getElementById(id);
            if (!b) return;
            b.addEventListener("click", () => {
                fn().catch((e: unknown) => { dbg("nondup " + id + " err: " + errText(e)); say(errText(e)); });
            });
        };
        run("wv-nd-export", async () => {
            const p = P();
            if (!p) return;
            const path = await pick("save");
            if (!path) return;
            const docOut = await p._wvNdExportDoc();
            await IOUtils.writeUTF8(path, JSON.stringify(docOut, null, 2));
            say(str("weavero-pref-backups-exported", { path }));
        });
        run("wv-nd-import", async () => {
            const p = P();
            if (!p) return;
            const path = await pick("open");
            if (!path) return;
            let parsed: unknown = null;
            try { parsed = JSON.parse(await IOUtils.readUTF8(path)); }
            catch (e) { say(str("weavero-pref-nondup-import-failed")); return; }
            let r: { added: number; already: number; waiting: number; libsMissing: number; unsaved: string };
            try { r = await p._wvNdImportDoc(parsed); }
            catch (e) { say(str("weavero-pref-nondup-import-failed")); return; }
            say(r.unsaved || str("weavero-pref-nondup-imported", { added: r.added, already: r.already, waiting: r.waiting, missing: r.libsMissing }));
            await refresh();
        });
        refresh().catch((e: unknown) => dbg("nondup count err: " + errText(e)));
    }

    /** Settings -> Updates (modules/updates.ts, the beta channel, MJT 2026-12-09): the box writes its pref
     *  only after the sign-up question (ticking) or at once (unticking); the status line, Check Now, the
     *  Install button of an offer, and the feedback link, shown on a beta or with betas on. */
    function bindUpdates(doc: Document) {
        const block = doc.getElementById("wv-upd-block") as (Element & { _wvBound?: boolean }) | null;
        if (!block || block._wvBound) return;
        const P = (): WvUpdPrefsHost | null => wvLivePlugin() as WvUpdPrefsHost | null;
        const p0 = P();
        if (!p0 || typeof p0._wvUpdStatus !== "function") return;
        block._wvBound = true;
        const $ = (id: string) => doc.getElementById(id) as HTMLElement & { checked?: boolean };
        const win = doc.defaultView;
        const box = $("wv-upd-beta"), check = $("wv-upd-check"), status = $("wv-upd-status"), note = $("wv-upd-note");
        const install = $("wv-upd-install"), fb = $("wv-upd-fb"), report = $("wv-upd-report");
        const str = (id: string, args?: Record<string, unknown>) => wvStr(id, args || null, null);
        const show = (el: Element | null, on: boolean) => { if (el) el.classList.toggle("wv-upd-hide", !on); };
        let installing: string | null = null;
        const render = () => {
            const p = P();
            if (!p) return;
            const st = p._wvUpdStatus();
            const c = st.choice;
            const test = st.kind === "test";
            box.checked = !!st.beta && !test;
            wvSetBoolAttr(box, "disabled", test);
            show(fb, !test && (st.kind === "beta" || st.beta));
            try { report.setAttribute("href", p._wvUpdIssueUrl()); } catch (e) {}
            let line: string;
            let offer: WvUpdEntryLike | null = null;
            const date = () => (typeof p._wvBkDateText === "function" ? p._wvBkDateText(st.lastCheck) : new Date(st.lastCheck).toLocaleString());
            if (st.checking) line = str("weavero-pref-updates-checking");
            else if (installing) line = str("weavero-pref-updates-installing", { version: installing });
            // Its install failed: said, and the button back to try again.
            else if (c && c.entry && st.installFailed === c.entry.version) {
                offer = c.entry;
                line = str("weavero-pref-updates-install-failed", { version: c.entry.version });
            }
            else if (test) {
                line = str("weavero-pref-updates-test-build", { version: st.installed });
                if (c && c.entry) offer = c.entry;
            }
            else if (st.lastResult === "failed") line = str("weavero-pref-updates-failed");
            else if (c && c.entry && (c.action === "offer" || c.action === "install")) {
                offer = c.entry;
                line = c.action === "install"
                    ? str("weavero-pref-updates-installing", { version: c.entry.version })
                    : str(c.reason === "beta" ? "weavero-pref-updates-beta-available" : "weavero-pref-updates-release-available", { version: c.entry.version });
                if (c.action === "install") offer = null;
            }
            else if (!st.beta && st.kind === "beta") line = str("weavero-pref-updates-off-on-beta", { version: st.installed });
            else if (!st.lastCheck) line = str("weavero-pref-updates-never", { version: st.installed });
            else if (st.beta && st.kind === "beta") line = str("weavero-pref-updates-latest-beta", { version: st.installed });
            else line = str("weavero-pref-updates-uptodate", { version: st.installed, date: date() });
            status.textContent = line;
            note.textContent = test && offer ? str("weavero-pref-updates-test-release", { version: offer.version }) : "";
            show(note, !!(test && offer));
            // The button keeps its own "Install" (data-l10n-id, as Check Now): the version is in the line above,
            // and a label set here would race Fluent's pass over the pane (prefs-l10n.spec.js).
            show(install, !!offer && !installing);
        };
        const run = async (fn: () => Promise<unknown>) => {
            try { await fn(); }
            catch (e) { dbg("updates err: " + wvPrErrText(e)); }
            render();
            // An install under way: the line again at its end, should it fail (one that works ends this instance).
            const end = P()?._wvUpdInstallEnd;
            if (end === undefined || await end) return;
            installing = null;
            render();
        };
        box.addEventListener("command", () => {
            const on = !!box.checked;
            // The pref moves only once answered: the box shows the pref, never the click.
            box.checked = !on;
            const p = P();
            if (!p) return;
            status.textContent = on ? str("weavero-pref-updates-checking") : status.textContent;
            void run(async () => { await p._wvUpdSetBeta(on, win); });
        });
        check.addEventListener("click", () => {
            const p = P();
            if (!p) return;
            status.textContent = str("weavero-pref-updates-checking");
            void run(async () => { await p._wvUpdCheck({ manual: true }); });
        });
        install.addEventListener("click", () => {
            const p = P();
            if (!p) return;
            const c = p._wvUpdStatus().choice;
            installing = c && c.entry ? c.entry.version : null;
            render();   // said at once, the button gone: no second click while Zotero prepares the install
            void run(async () => { await p._wvUpdInstallOffered(); });
        });
        render();
        block.setAttribute("data-wv-bound", "true");
    }

    function bindBackups(doc) {
        const block: any = doc.getElementById("wv-bk-block");
        if (!block || block._wvBound) return;
        const P = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
        const p0: any = P();
        if (!p0 || typeof p0._wvBkStatus !== "function") return;
        block._wvBound = true;
        const XHTML = "http://www.w3.org/1999/xhtml";
        const $ = (id) => doc.getElementById(id) as any;
        const win: any = doc.defaultView;
        const where = $("wv-bk-where"), last = $("wv-bk-last"), error = $("wv-bk-error"), restored = $("wv-bk-restored");
        const status = $("wv-bk-status"), pending = $("wv-bk-pending"), pendingText = $("wv-bk-pending-text");
        const panel = $("wv-bk-panel"), head = $("wv-bk-panel-head"), list = $("wv-bk-list"), preview = $("wv-bk-preview");
        const optData = $("wv-bk-opt-data"), optSettings = $("wv-bk-opt-settings"), go = $("wv-bk-go");
        const str = (id, args?) => wvStr(id, args || null, null);
        const say = (t) => { status.textContent = t || ""; };
        // The panel: "restore" (a backup of the list) or "import" (a file's source).
        let mode: string | null = null, importSrc: any = null, cached: any = null, seq = 0;
        // The last list could not be made, or stops the restore: made again when the window has the focus back.
        // `told`: what was said of that, taken back only while it still stands there.
        let again = false, told = "";
        const refresh = async () => {
            const p: any = P();
            if (!p) return null;
            const st = await p._wvBkStatus();
            where.textContent = str("weavero-pref-backups-where", { path: st.dir });
            last.textContent = st.last
                ? str("weavero-pref-backups-last", { date: p._wvBkDateText(st.last.created), reason: p._wvBkReasonText(st.last), count: st.count, size: p._wvBkSizeText(st.size) })
                : str("weavero-pref-backups-none");
            const err = st.lastError && (!st.last || st.lastError.at > st.last.created) ? st.lastError : null;
            error.hidden = !err;
            if (err) error.textContent = str("weavero-pref-backups-last-error", { date: p._wvBkDateText(err.at), error: p._wvBkProblemText(err.kind) });
            const lr = st.lastRestore;
            restored.hidden = !lr;
            if (lr) {
                restored.textContent = lr.ok
                    ? str("weavero-pref-backups-restored", { date: p._wvBkDateText(lr.at), from: nameDate(p, lr.name), pre: nameDate(p, lr.pre), kind: lr.kind })
                    : p._wvBkNotDoneText(lr, nameDate(p, lr.name), "(" + String(lr.problem || "") + ")").join(" ");
            }
            pending.hidden = !st.pending;
            if (st.pending) pendingText.textContent = str("weavero-pref-backups-pending", { date: nameDate(p, st.pending.name), kind: st.pending.kind });
            return st;
        };
        const opts = () => ({ data: !!optData.checked, settings: !!optSettings.checked });
        const showPreview = async (atFocus = false) => {
            const my = ++seq;
            const p: any = P();
            preview.textContent = "";
            go.disabled = true;
            again = false;
            if (!p) return;
            let src: any = null;
            if (mode === "import") src = importSrc;
            else {
                const name = list.value;
                if (!name) return;
                if (cached && cached.name === name) src = cached;
                else {
                    say(str("weavero-pref-backups-checking"));
                    src = await p._wvBkSourceOf(name);
                    if (my !== seq) return;
                    if (!src.ok) { say(p._wvBkProblemText(src.problem)); await fillList(); return; }
                    cached = src;
                    say("");
                }
            }
            const o = opts();
            let r;
            try { r = await p._wvBkPreview(src, o); }
            catch (e) {
                const x = e as { kind?: string; error?: string; message?: string }, why = x.error || x.message || "";
                dbg("backups preview err: " + why);
                if (my !== seq) return;
                again = true;
                // At the window's focus nobody asked: another step's word stays.
                if (atFocus && status.textContent && status.textContent !== told) return;
                say(told = x.kind === "locked" ? str("weavero-pref-backups-held") : x.kind && x.kind !== "error" ? p._wvBkProblemText(x.kind) : str("weavero-pref-backups-failed", { error: why }));
                return;
            }
            if (my !== seq) return;
            if (told && status.textContent === told) say("");
            told = "";
            again = r.blocked;
            wvBkDrawLines(preview, r.lines);
            go.disabled = !(o.data || o.settings) || r.blocked;
        };
        const fillList = async () => {
            const p: any = P();
            const st = await refresh();
            if (!p || !st) return false;
            list.textContent = "";
            for (const e of st.list) {
                const o = doc.createElementNS(XHTML, "option");
                o.value = e.name;
                o.textContent = p._wvBkRowText(e);
                list.appendChild(o);
            }
            if (!st.list.length) {
                head.textContent = str("weavero-pref-backups-no-backups");
                list.hidden = true;
                preview.textContent = "";
                go.disabled = true;
                return false;
            }
            head.textContent = str("weavero-pref-backups-pick");
            list.hidden = false;
            list.selectedIndex = 0;
            return true;
        };
        const close = () => { seq++; again = false; told = ""; mode = null; importSrc = null; cached = null; panel.hidden = true; preview.textContent = ""; };
        const run = (id, fn) => {
            const b: any = $(id);
            if (!b) return;
            b.addEventListener("click", () => {
                Promise.resolve().then(fn).catch((e) => { dbg("backups " + id + " err: " + e); say(str("weavero-pref-backups-failed", { error: String(e && e.message || e) })); });
            });
        };
        run("wv-bk-now", async () => {
            const p: any = P();
            if (!p) return;
            say(str("weavero-pref-backups-working"));
            const r = await p._wvBackupNow("manual", { quiet: true });
            say(r.ok ? str("weavero-pref-backups-backed-up", { date: p._wvBkDateText(Date.now()) }) : p._wvBkProblemText(r.kind));
            await refresh();
            if (mode === "restore") { await fillList(); await showPreview(); }
        });
        // The open panel takes the focus, so Escape (below) reaches it on every platform:
        // a click leaves no focus on a button on macOS.
        const focusPanel = () => { try { (list.hidden ? $("wv-bk-cancel") : list).focus(); } catch (e) {} };
        let opener: string | null = null;
        run("wv-bk-restore", async () => {
            mode = "restore"; importSrc = null; cached = null; opener = "wv-bk-restore";
            setL10n(go, "weavero-pref-backups-go-restore", {});
            panel.hidden = false;
            say("");
            const listed = await fillList();
            if (mode === "restore") focusPanel();
            if (listed) await showPreview();
        });
        run("wv-bk-import", async () => {
            const p: any = P();
            if (!p) return;
            const path = await p._wvBkPick(win, "open");
            if (!path) return;
            const r = await p._wvBkImportRead(path);
            if (!r.ok) { say(p._wvBkProblemText(r.problem)); return; }
            say("");
            mode = "import"; importSrc = r.source; cached = null; opener = "wv-bk-import";
            list.hidden = true;
            head.textContent = str("weavero-pref-backups-from-file", { file: r.source.file, date: p._wvBkDateText(r.source.created), version: r.source.weaveroVersion });
            setL10n(go, "weavero-pref-backups-go-import", {});
            panel.hidden = false;
            focusPanel();
            await showPreview();
        });
        run("wv-bk-export", async () => {
            const p: any = P();
            if (!p) return;
            const path = await p._wvBkPick(win, "save");
            if (!path) return;
            const r = await p._wvBkExport(path);
            say(r.ok ? str("weavero-pref-backups-exported", { path }) : p._wvBkProblemText(r.kind));
        });
        run("wv-bk-open", async () => { const p: any = P(); if (p) await p._wvBkOpenFolder(); });
        run("wv-bk-cancel", async () => { close(); say(""); });
        // The settings an imported file does not bring, named in the question too.
        const notTaken = (p, src, o) => {
            const t: string = o.settings ? p._wvBkRefusedText(p._wvBkRefused(src)) : "";
            return t ? "\n\n" + t : "";
        };
        run("wv-bk-go", async () => {
            const p: any = P();
            if (!p || !mode) return;
            const o = opts();
            const what = o.data && o.settings ? "both" : o.data ? "data" : "settings";
            let answer = 2;
            if (mode === "import") {
                answer = p._wvBkAsk(win, { title: str("weavero-backups-ask-import-title"), body: str("weavero-backups-ask-import", { file: importSrc.file, what }) + notTaken(p, importSrc, o) });
                if (answer === 2) return;
                const st = await p._wvBkStageImport(importSrc, o);
                if (!st.ok) { say(p._wvBkProblemText(st.problem)); return; }
            }
            else {
                const name = list.value;
                if (!name) return;
                answer = p._wvBkAsk(win, { title: str("weavero-backups-ask-title"), body: str("weavero-backups-ask-restore", { date: nameDate(p, name), what }) + notTaken(p, cached, o) });
                if (answer === 2) return;
                const st = await p._wvBkStageRestore(name, o);
                if (!st.ok) { say(p._wvBkProblemText(st.problem)); await fillList(); return; }
            }
            close();
            await refresh();
            say(str("weavero-pref-backups-staged"));
            if (answer === 0) p._wvBkRestartNow();
        });
        run("wv-bk-pending-restart", async () => { const p: any = P(); if (p) p._wvBkRestartNow(); });
        run("wv-bk-pending-cancel", async () => { const p: any = P(); if (!p) return;
            const b = $("wv-bk-pending-cancel"); let gone: boolean | "starting" | { restored: string } = false;
            b.disabled = true;   // it may wait for the end of a start that is restoring
            try { gone = await p._wvBkCancelPending(); await refresh(); } finally { b.disabled = false; }
            say(typeof gone === "object" ? str("weavero-backups-restored", { date: nameDate(p, gone.restored) }) : gone === "starting" ? str("weavero-pref-backups-cancel-starting") : gone ? "" : str("weavero-pref-backups-cancel-failed"));
        });
        wvBkEscapeCloses(block, panel, () => { close(); say(""); }, () => (opener ? $(opener) : null), dbg);
        list.addEventListener("change", () => { showPreview().catch((e) => dbg("backups preview err: " + e)); });
        win.addEventListener("focus", () => { if (again && !panel.hidden) showPreview(true).catch((e) => dbg("backups preview err: " + e)); });
        for (const cb of [optData, optSettings]) cb.addEventListener("command", () => { showPreview().catch((e) => dbg("backups preview err: " + e)); });
        // Opened while a start is restoring: drawn again at its end, its restore no longer to come.
        for (const over of [refresh(), p0._wvBkBootRestoring?.work.then(refresh)]) over?.catch((e) => dbg("backups status err: " + e)).then(() => block.setAttribute("data-wv-bound", "true"));
    }

    /** Settings -> Backups -> Reset All Settings to Default… and Restore Settings
     *  from a Saved Copy… (modules/prefs-reset.ts, MJT 2026-12-03). Each button
     *  goes through the plugin, which asks (Zotero's confirm dialog), saves the
     *  current settings to the backups folder, then resets or restores; the line
     *  under the buttons says what it did. The controls this script binds by hand
     *  are read again after (resyncAll); Zotero's `preference=` ones follow by
     *  themselves. */
    function bindPrefsReset(doc) {
        const block = doc.getElementById("wv-pr-block");
        if (!block || block._wvBound) return;
        const p0 = wvLivePlugin();
        if (!p0 || typeof p0._wvPrResetAsk !== "function") {
            block.style.setProperty("display", "none", "important");
            return;
        }
        block._wvBound = true;
        const status = doc.getElementById("wv-pr-status");
        const btns = [doc.getElementById("wv-pr-reset"), doc.getElementById("wv-pr-restore")];
        const run = (btn, ask: string) => {
            if (!btn) return;
            btn.addEventListener("click", async () => {
                const p = wvLivePlugin();
                if (!p) return;
                for (const b of btns) if (b) b.disabled = true;
                try {
                    const rep = await p[ask](doc.defaultView);
                    const t = p._wvPrStatusText(rep);
                    if (t != null) status.textContent = t;
                }
                catch (e) {
                    dbg("prefs reset " + ask + " err: " + wvPrErrText(e));
                    status.textContent = wvStr("weavero-pref-backups-failed", { error: wvPrErrText(e) }, null);
                }
                finally {
                    for (const b of btns) if (b) b.disabled = false;
                    resyncAll();
                }
            });
        };
        run(btns[0], "_wvPrResetAsk");
        run(btns[1], "_wvPrRestoreAsk");
        // Bound (the suite waits for it before it clicks).
        block.setAttribute("data-wv-bound", "true");
    }

    /** Settings -> Extras -> Collections: the collections funnel's default, the libraries
     *  it leaves out (a line the plugin words, coll-funnel.ts _wvCfDefaultLibsText) and their
     *  Reset. Redrawn while the pane is open whenever the default changes (the funnel's Use as
     *  Default, a box above). */
    function bindCollFunnelLibs(doc) {
        const line: any = doc.getElementById("wv-cf-def-libs");
        const btn: any = doc.getElementById("wv-cf-def-libs-reset");
        if (!line || line._wvBound) return;
        line._wvBound = true;
        const P = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
        const draw = () => {
            try {
                const p: any = P();
                if (!p || typeof p._wvCfDefaultLibs !== "function") return;
                const d = p._wvCfDefaultLibs();
                line.textContent = wvStr("weavero-pref-collfunnel-libs", { mode: d.mode, names: d.names }, null);
            }
            catch (e) { dbg("funnel libs draw err: " + e); }
        };
        draw();
        let obs: any = null;
        try { obs = Zotero.Prefs.registerObserver("weavero.collFunnelDefault", draw); } catch (e) {}
        const unloadAt = paneUnloadTarget(doc) || (doc.defaultView || (typeof window !== "undefined" ? window : null));
        if (unloadAt && obs) unloadAt.addEventListener("unload", () => { try { Zotero.Prefs.unregisterObserver(obs); } catch (e) {} }, { once: true });
        if (btn && !btn._wvBound) {
            btn._wvBound = true;
            btn.addEventListener("click", () => {
                try { const p: any = P(); if (p && typeof p._wvCfDefaultResetLibs === "function") p._wvCfDefaultResetLibs(); } catch (e) { dbg("funnel libs reset err: " + e); }
                draw();
            });
        }
    }

    /** The boxes of the prefs table's `choice` rows (the Feeds tab): Zotero's own binding
     *  shows the pref, whose default branch holds the choice or the layout's default, and
     *  writes it; a tick or an untick is also the user's choice, stored apart
     *  (prefs-table.ts _wvPrefChoiceSet) so a restart in any layout keeps it. On `command`,
     *  not Zotero's `synctopreference`: either order with Zotero's own write ends the same,
     *  and `command` is there on every Zotero. */
    function bindPrefChoices(doc) {
        // The live plugin at the click (lib/live.ts), never the one of the pane's load.
        const P = (): WvPrefChoiceHost | null => wvLivePlugin();
        const p = P();
        if (!p || typeof p._wvPrefsTable !== "function") return;
        const table = p._wvPrefsTable();
        for (const key of Object.keys(table)) {
            if (!table[key] || !table[key].choice) continue;
            const cb: WvChoiceBox | null = doc.querySelector('checkbox[preference="extensions.zotero.weavero.' + key + '"]');
            if (!cb || cb._wvChoiceBound) continue;
            cb._wvChoiceBound = true;
            cb.addEventListener("command", () => {
                try { const q = P(); if (q && typeof q._wvPrefChoiceSet === "function") q._wvPrefChoiceSet(key, !!cb.checked); }
                catch (e) { dbg("pref choice err: " + ((e as Error | null)?.message ?? "?")); }
            });
            // Bound (the suite waits for it before it clicks).
            cb.setAttribute("data-wv-choice-bound", "true");
        }
    }

    function bindAll(doc) {
        try { bindMode(doc.getElementById("wv-mode")); } catch (e) { dbg("bindMode err: " + e); }
        try { bindSplit(doc.getElementById("wv-ctrlsplit")); } catch (e) { dbg("bindSplit err: " + e); }
        try { bindCharRadio(doc.getElementById("wv-wintitle-name"), "weavero.windowTitleNameMode", ["off", "prefix", "replace"], "off"); } catch (e) { dbg("bindWinTitleName err: " + e); }
        try { bindCharRadio(doc.getElementById("wv-bm-colscroll"), "weavero.bookmarkCollectionScroll", ["top", "native"], "top"); } catch (e) { dbg("bindBmColScroll err: " + e); }
        try {
            const rg = doc.getElementById("wv-conn-design");
            bindCharRadio(rg, "weavero.itemPaneConnections", ["one", "four"], Services.prefs.getDefaultBranch(PREFIX).getStringPref("itemPaneConnections", "one"));
            // Pressed by hand: known as a choice (connections-switch.ts wvConnChoose).
            rg?.addEventListener("command", () => Zotero.Prefs.set("weavero.itemPaneConnections.chosen", rg.value));
        } catch (e) { Zotero.logError(e as Error); }
        // Researchers: how each place of the tab writes a name (people3).
        for (const place of ["list", "title", "links", "tree"]) {
            try { bindCharRadio(doc.getElementById("wv-pp-names-" + place), "weavero.people.names." + place, ["last", "first"], "last"); } catch (e) { dbg("bindPeopleNames err: " + e); }
        }
        // Outline text size: Zotero Outline / Zotero Item Pane (radio, both
        // follow View -> Font Size -- labels show their current size) or
        // Fixed + a px size. One pref: "zotero" | "itemPane" | "<px>".
        try { bindOutlineTextSize(doc); } catch (e) { dbg("bindOutlineTextSize err: " + e); }
        try { bindOutlineKeys(doc); } catch (e) { dbg("bindOutlineKeys err: " + e); }
        try { bindIntInput(doc.getElementById("wv-coll-sticky-max"), "weavero.collectionsStickyMax", 1, 10, 7, doc.getElementById("wv-coll-sticky-unit")); } catch (e) { dbg("bindCollStickyMax err: " + e); }
        try { bindCollFunnelLibs(doc); } catch (e) { dbg("bindCollFunnelLibs err: " + e); }
        try { bindPrefChoices(doc); } catch (e) { dbg("bindPrefChoices err: " + ((e as Error | null)?.message ?? "?")); }
        try { bindCharRadio(doc.getElementById("wv-title-lines"), "weavero.titleLinesMode", ["off", "fixed", "adaptive"], "off"); } catch (e) { dbg("bindTitleLines err: " + e); }
        try { bindIntInput(doc.getElementById("wv-title-lines-count"), "weavero.titleLinesCount", 2, 10, 2, doc.getElementById("wv-title-lines-unit")); } catch (e) { dbg("bindTitleLinesCount err: " + e); }
        try { bindTitleLinesLead(doc); } catch (e) { dbg("bindTitleLinesLead err: " + e); }
        // Native windows first: it re-gates rows bindMasterDisable reads.
        try { bindNativeWindows(doc); } catch (e) { dbg("bindNativeWindows err: " + e); }
        try { bindMasterDisable(doc); } catch (e) { dbg("bindMasterDisable err: " + e); }
        try { bindPlatformOnly(doc); } catch (e) { dbg("bindPlatformOnly err: " + e); }
        try { bindSectionNav(doc); } catch (e) { dbg("bindSectionNav err: " + e); }
        try { bindCollapse(doc); } catch (e) { dbg("bindCollapse err: " + e); }
        try { bindG5Aggregate(doc); } catch (e) { dbg("bindG5Aggregate err: " + wvPrErrText(e)); }
        try { bindInfoPopups(doc); } catch (e) { dbg("bindInfoPopups err: " + wvPrErrText(e)); }
        try { bindNetSources(doc); } catch (e) { dbg("bindNetSources err: " + wvPrErrText(e)); }
        try { bindGuideLinks(doc); } catch (e) { dbg("bindGuideLinks err: " + wvPrErrText(e)); }
        try { bindReaderIconPreview(doc); } catch (e) { dbg("bindReaderIconPreview err: " + e); }
        try { bindSearchExpand(doc); } catch (e) { dbg("bindSearchExpand err: " + e); }
        try { bindSearchHeaders(doc); } catch (e) { dbg("bindSearchHeaders err: " + e); }
        try { bindLabelClickGuard(doc); } catch (e) { dbg("bindLabelClickGuard err: " + e); }
        try { bindSdtBuild(doc); } catch (e) { dbg("bindSdtBuild err: " + e); }
        try { bindSdtClean(doc); } catch (e) { dbg("bindSdtClean err: " + e); }
        try { bindFeeds(doc); } catch (e) { dbg("bindFeeds err: " + e); }
        try { for (const s of WV_KEY_SERVICE_IDS) bindServiceKey(doc, s); } catch (e) { dbg("bindServiceKey err"); }
        try { bindCrossrefMail(doc); } catch (e) { dbg("bindCrossrefMail err"); }
        try { bindIntInput(doc.getElementById("wv-bk-keep"), "weavero.backup.keepDaily", 1, 60, 7, doc.getElementById("wv-bk-keep-unit")); } catch (e) { dbg("bindBkKeep err: " + e); }
        try { bindBackups(doc); } catch (e) { dbg("bindBackups err: " + e); }
        try { bindUpdates(doc); } catch (e) { dbg("bindUpdates err: " + wvPrErrText(e)); }
        try { bindNonDup(doc); } catch (e) { dbg("bindNonDup err: " + (e instanceof Error ? e.message : "?")); }
        try { bindPrefsReset(doc); } catch (e) { dbg("bindPrefsReset err: " + wvPrErrText(e)); }
    }

    /** Zotero runs pane scripts BEFORE appending the pane fragment, so our
     *  elements don't exist yet on first run. Poll for the `#wv-mode` marker
     *  (~3 s), then bind. Zotero also loads this script once with no window
     *  (during setDefaultPrefs) — skip that. */
    function start(retries) {
        let rg: any = null;
        try { rg = document.getElementById("wv-mode"); } catch (e) {}
        if (rg) { bindAll(document); dbg("bound (retry " + (60 - retries) + ")"); return; }
        if (retries > 0) setTimeout(() => start(retries - 1), 50);
        else dbg("gave up — #wv-mode never appeared");
    }
    if (typeof document !== "undefined") {
        start(60);
    }
