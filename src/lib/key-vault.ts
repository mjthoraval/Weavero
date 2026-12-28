// The user's own service keys at rest (keystore141, MJT 2026-12-24): encrypted with the system's key store, as Zotero
// keeps its own sync key (Zotero's xpcom/osKeyStore.js and sync/syncLocal.js, read in 10.0.10, 10.0.11 and 11.0).
// Pure: the store, the prefs, Zotero's question and the clock are given (modules/service-keys.ts gives Zotero's).
//
// Two prefs a service, both outside Weavero's own branch (lib/openalex.ts WV_OA_KEY_PREF says why):
//   - `clear`: the key as text, where every build before this one keeps it. It WINS over the other one, as Zotero's old
//     entry does: it is what an older Weavero wrote last, or what the user agreed to keep unencrypted;
//   - `sealed`: what the store gave for it.
// A key is never lost: `clear` is emptied only once `sealed` is written, read back and opened again to the same text;
// a sealed text that does not open stays until another key is stored.
//
// Nothing here logs, and no error leaves with its words: a caller learns a state, never a text of the store.

/** One service's row: a later service is one more row of WV_KEY_SERVICES (lib/key-services.ts), nothing else. */
export interface WvKvNames { clear: string; sealed: string }

export interface WvKvDeps {
    get(name: string): string;
    set(name: string, value: string): void;
    /** Rejects when the store cannot be used. */
    encrypt(text: string): Promise<string>;
    /** Rejects when it cannot open `sealed`: `{ lost: true }` when the store works and this text is not one of its. */
    decrypt(sealed: string): Promise<string>;
    /** The store refused a key just typed: keep it as text? */
    askClear(): boolean;
    /** Something to show again for this service. */
    changed(service: string): void;
    sleep(ms: number): Promise<unknown>;
}

/** "none"; "open": the key is known; "closed": sealed, not opened yet; "lost": sealed, and this computer's store cannot
 *  open it; "shut": the store does not answer; "clear": kept as text, the store refused it; "moving": kept as text, not
 *  sealed yet; "storing": typed, being stored; "session": typed, and in memory only. */
export type WvKvState = "none" | "open" | "closed" | "lost" | "shut" | "clear" | "moving" | "storing" | "session";

/** How long a request waits for the store (a desktop may be asking for its password): then it goes without a key. */
const WV_KV_WAIT_MS = 15000;

interface Slot {
    /** Typed, and in no pref yet. */
    typed: string | null;
    /** The user chose not to keep it as text. */
    refused: boolean;
    /** The key opened from the sealed text `of`. */
    mem: { of: string; text: string } | null;
    /** The stored text the store failed on, and how: not asked again before the next start, or the user asks. */
    failed: { on: string; how: "lost" | "shut" } | null;
    opening: Promise<void> | null;
    storing: Promise<void>;
    /** Moves with each key typed: what began before it writes nothing. */
    turn: number;
    /** A request already waited its time for this opening. */
    late: boolean;
}

export class WvKeyVault<S extends string> {
    private slots = new Map<S, Slot>();
    constructor(private d: WvKvDeps, private names: Record<S, WvKvNames>) {}

    private slot(s: S): Slot {
        let x = this.slots.get(s);
        if (!x) this.slots.set(s, x = { typed: null, refused: false, mem: null, failed: null, opening: null, storing: Promise.resolve(), turn: 0, late: false });
        return x;
    }
    private get(name: string): string { try { const v: unknown = this.d.get(name); return typeof v === "string" ? v : ""; } catch (e) { return ""; } }
    /** True once `name` reads `value`. */
    private set(name: string, value: string): boolean { try { this.d.set(name, value); } catch (e) {} return this.get(name) === value; }   // ignored: the read back tells the caller
    private say(s: S) { try { this.d.changed(s); } catch (e) {} }   // ignored: only the display, told there when it fails

    /** The key as it is known now, "" for none, or for one not opened (yet): never a sealed text. */
    text(s: S): string {
        const x = this.slot(s), n = this.names[s];
        if (x.typed !== null) return x.typed;
        const clear = this.get(n.clear);
        if (clear) return clear;
        return x.mem && x.mem.of === this.get(n.sealed) ? x.mem.text : "";
    }

    state(s: S): WvKvState {
        const x = this.slot(s), n = this.names[s];
        if (x.typed !== null) return x.refused ? "session" : "storing";
        const clear = this.get(n.clear);
        if (clear) return x.failed && x.failed.on === clear ? "clear" : "moving";
        const sealed = this.get(n.sealed);
        if (!sealed) return "none";
        if (x.mem && x.mem.of === sealed) return "open";
        return x.failed && x.failed.on === sealed ? x.failed.how : "closed";
    }

    /** Has the user a key, as far as is known: one not opened yet counts, one that does not open does not. */
    has(s: S): boolean { return !["none", "lost", "shut"].includes(this.state(s)); }

    /** Open the sealed key, or seal the one kept as text: one try a session, one more when the user asks (`again`). */
    open(s: S, again = false): Promise<void> {
        const x = this.slot(s), st = this.state(s);
        if (x.opening !== null) return x.opening;
        const due = st === "closed" || st === "moving" || (again && (st === "lost" || st === "shut" || st === "clear"));
        if (!due) return Promise.resolve();
        const p = this.run(s, x).catch(() => {}).then(() => { x.opening = null; x.late = false; this.say(s); });   // ignored: `state` tells that it is not open
        x.opening = p;
        return p;
    }

    private async run(s: S, x: Slot): Promise<void> {
        const n = this.names[s], turn = x.turn;
        const clear = this.get(n.clear);
        if (clear) {
            const still = () => x.turn === turn && this.get(n.clear) === clear;
            const r = await this.seal(n, clear, still);
            if (!still()) return;
            if (!r) { x.failed = { on: clear, how: "shut" }; return; }
            x.failed = null;
            x.mem = { of: r, text: clear };
            this.set(n.clear, "");
            return;
        }
        const sealed = this.get(n.sealed);
        let text = "", how: "lost" | "shut" = "lost";
        try { text = await this.d.decrypt(sealed); }
        catch (e) { how = e && typeof e === "object" && (e as { lost?: unknown }).lost === true ? "lost" : "shut"; }
        if (x.turn !== turn || this.get(n.sealed) !== sealed) return;
        // Given back as it was: not a sealed text at all. Never taken for a key.
        if (typeof text === "string" && text && text !== sealed) { x.mem = { of: sealed, text }; x.failed = null; }
        else x.failed = { on: sealed, how };
    }

    /** `text` sealed, opened again, the same, then written and read back: the sealed text; "" when anything of it failed
     *  or `still` says no (nothing changed then). */
    private async seal(n: WvKvNames, text: string, still: () => boolean): Promise<string> {
        let sealed = "";
        try {
            sealed = await this.d.encrypt(text);
            if (typeof sealed !== "string" || !sealed || sealed === text) return "";
            if (await this.d.decrypt(sealed) !== text) return "";
        }
        catch (e) { return ""; }
        if (!still()) return "";
        const was = this.get(n.sealed);
        if (this.set(n.sealed, sealed)) return sealed;
        this.set(n.sealed, was);
        return "";
    }

    /** Before a request with the key: waits for a sealed key to be open, `ms` at most, then the request goes without one.
     *  A key kept as text is there at once, and is sealed meanwhile. */
    async ready(s: S, ms = WV_KV_WAIT_MS): Promise<void> {
        const p = this.open(s), x = this.slot(s);
        if (this.state(s) !== "closed" || x.late) return;
        let over = false;
        await Promise.race([p.then(() => { over = true; }), this.d.sleep(ms)]);
        if (!over && x.opening !== null) x.late = true;
    }

    /** A key typed by the user ("" removes it): used from now on, then stored. The store refuses: `askClear`; no: it is
     *  used until Zotero closes, and what was stored before stays. "" for a typed key not stored yet, over a stored one
     *  that was never opened, so never shown: only the typed one goes. */
    put(s: S, raw: string): Promise<void> {
        const x = this.slot(s), n = this.names[s], text = String(raw || "").trim(), turn = ++x.turn;
        x.failed = null;
        x.refused = false;
        if (!text) {
            const sealed = this.get(n.sealed), hidden = x.typed !== null && !!sealed && !this.get(n.clear) && !(x.mem && x.mem.of === sealed);
            x.typed = null;
            if (hidden) { this.say(s); return this.open(s); }
            x.mem = null;
            this.set(n.clear, "");
            this.set(n.sealed, "");
            this.say(s);
            return Promise.resolve();
        }
        x.typed = text;
        this.say(s);
        const still = () => x.turn === turn;
        const p = x.storing.then(async () => {
            if (!still()) return;
            const sealed = await this.seal(n, text, still);
            if (!still()) return;
            if (sealed && this.set(n.clear, "")) { x.mem = { of: sealed, text }; x.typed = null; }
            else {
                let yes = false;
                try { yes = this.d.askClear() === true; } catch (e) {}   // ignored: no answer is a no
                // The question is a dialog: another key may have been typed meanwhile.
                if (!still()) return;
                if (yes && this.set(n.clear, text)) { x.failed = { on: text, how: "shut" }; x.typed = null; this.set(n.sealed, ""); }
                else x.refused = true;
            }
            this.say(s);
        }).catch(() => {});   // ignored: each step above has its own, and `state` tells what became of the key
        x.storing = p;
        return p;
    }

    /** When no key is being stored or sealed any more (Zotero closing waits for it). */
    async settled(): Promise<void> { await Promise.all([...this.slots.values()].flatMap((x) => [x.storing, x.opening])); }
}
