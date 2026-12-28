// The user's service keys at rest (lib/key-vault.ts, keystore141): a key typed is never lost, an encrypted text is never
// taken for a key, the store is asked once. The store is a stand-in: ok, refuses, locked, gives another text back, slow.
import { expect } from "chai";
import { WvKeyVault, WvKvNames } from "../../src/lib/key-vault";
import { WV_KEY_SERVICES, WV_KEY_SERVICE_IDS } from "../../src/lib/key-services";
import { wvBkPrefExcluded } from "../../src/lib/backup";

const KEY = "test-key-1234", NEW = "test-key-5678";
const N: Record<"a" | "b", WvKvNames> = { a: { clear: "k.a", sealed: "k.a.sealed" }, b: { clear: "k.b", sealed: "k.b.sealed" } };
type Mode = "ok" | "refuses" | "locked" | "other" | "slow" | "plain";
const flip = (s: string) => [...s].reverse().join("");

function rig(prefs: Record<string, string> = {}, mode: Mode = "ok", yes = false) {
    const r = {
        prefs, mode, yes, asked: 0, calls: [] as string[], said: [] as string[], writes: [] as string[],
        /** This computer's own secret: another one cannot open the text. */
        pc: "pc1", stuck: "", free: () => {}, wake: () => {},
        v: null as unknown as WvKeyVault<"a" | "b">,
    };
    let held = new Promise<void>((ok) => { r.free = ok; });
    const gate = async () => { if (r.mode === "slow") { await held; held = Promise.resolve(); } };
    r.v = new WvKeyVault<"a" | "b">({
        get: (n) => r.prefs[n] || "",
        set: (n, v) => { r.writes.push(n + (v ? "=" : "-")); if (n !== r.stuck) r.prefs[n] = v; },
        encrypt: async (t) => {
            r.calls.push("encrypt"); await gate();
            if (r.mode === "refuses" || r.mode === "locked") throw new Error("no store for " + t);
            if (r.mode === "plain") return t;
            return "oskv1:" + r.pc + ":" + flip(t);
        },
        decrypt: async (t) => {
            r.calls.push("decrypt"); await gate();
            if (r.mode === "refuses" || r.mode === "locked") throw new Error("locked");
            if (!t.startsWith("oskv1:")) return t;
            const [, pc, x] = t.split(":");
            if (pc !== r.pc) throw Object.assign(new Error("bad"), { lost: true });
            return r.mode === "other" ? "something-else" : flip(x);
        },
        askClear: () => { r.asked++; return r.yes; },
        changed: (s) => { r.said.push(s); },
        sleep: () => new Promise<void>((ok) => { r.wake = ok; }),
    }, N);
    return r;
}
const sealedOf = (t: string, pc = "pc1") => "oskv1:" + pc + ":" + flip(t);
const tick = () => new Promise((ok) => setTimeout(ok, 0));

describe("the service keys at rest: a key kept as text is moved", () => {
    it("usable at once, sealed, the text emptied after the sealed one is written", async () => {
        const r = rig({ "k.a": KEY });
        expect(r.v.text("a")).to.equal(KEY);
        await r.v.open("a");
        expect(r.prefs).to.deep.equal({ "k.a": "", "k.a.sealed": sealedOf(KEY) });
        expect(r.writes).to.deep.equal(["k.a.sealed=", "k.a-"]);
        expect(r.v.text("a")).to.equal(KEY);
        expect(r.v.state("a")).to.equal("open");
    });
    it("once: a later start writes nothing", async () => {
        const r = rig({ "k.a": KEY });
        await r.v.open("a");
        const next = rig({ ...r.prefs });
        await next.v.open("a");
        expect(next.writes).to.deep.equal([]);
        expect(next.v.text("a")).to.equal(KEY);
    });
    for (const mode of ["refuses", "locked", "other"] as Mode[]) it("the store " + mode + ": the text stays and works, one try, no question; the next start tries again", async () => {
        const r = rig({ "k.a": KEY }, mode);
        await r.v.open("a");
        const calls = r.calls.length;
        await r.v.open("a"); await r.v.ready("a");
        expect(r.calls.length, "not asked again").to.equal(calls);
        expect(r.prefs["k.a"]).to.equal(KEY);
        expect(r.prefs["k.a.sealed"] || "").to.equal("");
        expect(r.v.text("a")).to.equal(KEY);
        expect(r.v.state("a")).to.equal("clear");
        expect(r.asked).to.equal(0);
        const next = rig({ ...r.prefs });
        await next.v.open("a");
        expect(next.prefs["k.a"]).to.equal("");
        expect(next.v.text("a")).to.equal(KEY);
    });
    it("the sealed text cannot be written: the text stays", async () => {
        const r = rig({ "k.a": KEY, "k.a.sealed": "" });
        r.stuck = "k.a.sealed";
        await r.v.open("a");
        expect(r.prefs).to.deep.equal({ "k.a": KEY, "k.a.sealed": "" });
        expect(r.v.text("a")).to.equal(KEY);
    });
    it("the text wins over a sealed one: an older Weavero wrote it last", async () => {
        const r = rig({ "k.a": NEW, "k.a.sealed": sealedOf(KEY) });
        expect(r.v.text("a")).to.equal(NEW);
        await r.v.open("a");
        expect(r.prefs).to.deep.equal({ "k.a": "", "k.a.sealed": sealedOf(NEW) });
    });
    it("another key put there meanwhile is not emptied", async () => {
        const r = rig({ "k.a": KEY }, "slow");
        const p = r.v.open("a");
        r.prefs["k.a"] = NEW; r.free(); await p;
        expect(r.prefs["k.a"]).to.equal(NEW);
        expect(r.v.text("a")).to.equal(NEW);
    });
});

describe("the service keys at rest: opening", () => {
    it("before it is open: no text, but a key; a request waits for it", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY) }, "slow");
        expect(r.v.text("a")).to.equal("");
        expect(r.v.has("a")).to.equal(true);
        let done = false;
        const p = r.v.ready("a").then(() => { done = true; });
        await tick();
        expect(done).to.equal(false);
        r.free(); await p;
        expect(r.v.text("a")).to.equal(KEY);
    });
    it("a request waits its time once, then the requests go without a key, and later ones have it", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY) }, "slow");
        const p = r.v.ready("a");
        await tick(); r.wake(); await p;
        expect(r.v.text("a"), "none, never the sealed text").to.equal("");
        await r.v.ready("a");
        r.free(); await r.v.settled();
        expect(r.v.text("a")).to.equal(KEY);
    });
    it("asked once for several requests", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY) });
        await Promise.all([r.v.ready("a"), r.v.ready("a"), r.v.open("a")]);
        expect(r.calls).to.deep.equal(["decrypt"]);
    });
    it("another computer: no key, the sealed text stays; back on the first one it opens", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY) });
        r.pc = "pc2";
        await r.v.ready("a");
        expect(r.v.state("a")).to.equal("lost");
        expect([r.v.text("a"), r.v.has("a"), r.asked]).to.deep.equal(["", false, 0]);
        expect(r.prefs["k.a.sealed"]).to.equal(sealedOf(KEY));
        const back = rig({ ...r.prefs });
        await back.v.open("a");
        expect(back.v.text("a")).to.equal(KEY);
    });
    it("a locked store: no key, one try; opened when the user asks", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY) }, "locked");
        await r.v.ready("a"); await r.v.ready("a"); await r.v.open("a");
        expect(r.calls).to.deep.equal(["decrypt"]);
        expect(r.v.state("a")).to.equal("shut");
        r.mode = "ok";
        await r.v.open("a", true);
        expect(r.v.text("a")).to.equal(KEY);
    });
    it("a text the store never made is not a key", async () => {
        const r = rig({ "k.a.sealed": "typed-by-hand" });
        await r.v.open("a");
        expect(r.v.text("a")).to.equal("");
        expect(r.v.state("a")).to.equal("lost");
    });
    it("no key: the store is not touched", async () => {
        const r = rig();
        await r.v.open("a"); await r.v.ready("a");
        expect(r.calls).to.deep.equal([]);
        expect(r.v.state("a")).to.equal("none");
    });
});

describe("the service keys at rest: a key typed", () => {
    it("used at once, sealed, never written as text", async () => {
        const r = rig({}, "slow");
        const p = r.v.put("a", "  " + KEY + " ");
        expect(r.v.text("a")).to.equal(KEY);
        r.free(); await p;
        expect(r.prefs).to.deep.equal({ "k.a": "", "k.a.sealed": sealedOf(KEY) });
        expect(r.writes).to.not.include("k.a=");
        expect(r.v.state("a")).to.equal("open");
        expect(r.asked).to.equal(0);
    });
    it("over one that does not open: that one goes only once the new one is stored", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY, "pc0") }, "slow");
        const p = r.v.put("a", NEW);
        expect(r.prefs["k.a.sealed"]).to.equal(sealedOf(KEY, "pc0"));
        r.free(); await p;
        expect(r.prefs["k.a.sealed"]).to.equal(sealedOf(NEW));
    });
    it("the store refuses, the user agrees: kept as text, asked once; sealed at the next start", async () => {
        const r = rig({}, "refuses", true);
        await r.v.put("a", KEY);
        await r.v.ready("a");
        expect(r.asked).to.equal(1);
        expect(r.prefs["k.a"]).to.equal(KEY);
        expect(r.v.state("a")).to.equal("clear");
        const next = rig({ ...r.prefs });
        await next.v.open("a");
        expect(next.prefs).to.deep.equal({ "k.a": "", "k.a.sealed": sealedOf(KEY) });
    });
    for (const mode of ["refuses", "other"] as Mode[]) it("the store " + mode + ", the user does not agree: used until Zotero closes, what was stored stays", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY) }, mode, false);
        await r.v.put("a", NEW);
        expect(r.v.text("a")).to.equal(NEW);
        expect(r.v.state("a")).to.equal("session");
        expect(r.asked).to.equal(1);
        expect(r.prefs["k.a"] || "").to.equal("");
        expect(r.prefs["k.a.sealed"]).to.equal(sealedOf(KEY));
    });
    it("two typed in a row: the last one stays", async () => {
        const r = rig({}, "slow");
        const p = r.v.put("a", KEY), q = r.v.put("a", NEW);
        r.free(); await Promise.all([p, q]);
        expect(r.v.text("a")).to.equal(NEW);
        expect(r.prefs["k.a.sealed"]).to.equal(sealedOf(NEW));
    });
    it("typed while the old one opens: the old one does not come back", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY) }, "slow");
        const p = r.v.open("a"), q = r.v.put("a", NEW);
        r.free(); await Promise.all([p, q]);
        expect(r.v.text("a")).to.equal(NEW);
    });
    it("emptied: gone from both, and nothing under way brings it back", async () => {
        const r = rig({ "k.a": KEY, "k.a.sealed": sealedOf(NEW) }, "slow");
        const p = r.v.open("a");
        await r.v.put("a", "");
        r.free(); await p;
        expect(r.prefs).to.deep.equal({ "k.a": "", "k.a.sealed": "" });
        expect(r.v.state("a")).to.equal("none");
    });
    it("one that does not open, removed: gone, also while the store is being asked again", async () => {
        const lost = rig({ "k.a.sealed": sealedOf(KEY, "pc2") });
        await lost.v.open("a");
        expect(lost.v.state("a")).to.equal("lost");
        await lost.v.put("a", "");
        expect([lost.prefs["k.a.sealed"], lost.v.state("a")]).to.deep.equal(["", "none"]);
        const shut = rig({ "k.a.sealed": sealedOf(KEY) }, "locked");
        await shut.v.open("a");
        expect(shut.v.state("a")).to.equal("shut");
        shut.mode = "slow";
        const again = shut.v.open("a", true);
        await tick();
        await shut.v.put("a", "");
        shut.free();
        await again;
        expect([shut.prefs["k.a.sealed"], shut.v.text("a"), shut.v.state("a")]).to.deep.equal(["", "", "none"]);
    });
    it("typed and not stored, over one never opened, then emptied: only the typed one goes; over one that was shown, both", async () => {
        const was = sealedOf(KEY), r = rig({ "k.a.sealed": was }, "locked");
        await r.v.open("a");
        await r.v.put("a", NEW);
        expect(r.v.state("a")).to.equal("session");
        await r.v.put("a", "");
        expect([r.prefs["k.a.sealed"], r.v.text("a"), r.v.state("a")], "said again").to.deep.equal([was, "", "shut"]);
        await r.v.put("a", "");
        expect([r.prefs["k.a.sealed"], r.v.state("a")], "that one, removed").to.deep.equal(["", "none"]);
        const seen = rig({ "k.a.sealed": was });
        await seen.v.open("a");
        seen.mode = "refuses";
        await seen.v.put("a", NEW);
        await seen.v.put("a", "");
        expect([seen.prefs["k.a.sealed"], seen.v.state("a")]).to.deep.equal(["", "none"]);
    });
    it("emptied, or another one typed, while it is being stored: it is not stored", async () => {
        for (const then of ["", NEW]) {
            const r = rig({}, "slow");
            const p = r.v.put("a", KEY);
            await tick();
            expect(r.calls).to.deep.equal(["encrypt"]);
            const q = r.v.put("a", then);
            r.free(); await p;
            expect(r.v.text("a")).to.equal(then);
            await q;
            expect(r.prefs["k.a.sealed"]).to.equal(then && sealedOf(then));
            expect(r.v.text("a")).to.equal(then);
        }
    });
    it("one service's key is not the other's; closing waits for a key being stored", async () => {
        const r = rig({}, "slow");
        void r.v.put("a", KEY);
        expect(r.v.text("b")).to.equal("");
        let over = false;
        const p = r.v.settled().then(() => { over = true; });
        await tick();
        expect(over).to.equal(false);
        r.free(); await p;
        expect(r.prefs["k.a.sealed"]).to.equal(sealedOf(KEY));
    });
});

describe("the table of the services with a key", () => {
    it("every pref is outside Weavero's branch, so in no backup, export or import of its settings", () => {
        const names = WV_KEY_SERVICE_IDS.flatMap((s) => [WV_KEY_SERVICES[s].clear, WV_KEY_SERVICES[s].sealed]);
        expect(new Set(names).size).to.equal(names.length);
        for (const n of names) expect(n.startsWith("weavero."), n).to.equal(false);
        for (const s of WV_KEY_SERVICE_IDS) expect(wvBkPrefExcluded(WV_KEY_SERVICES[s].first.replace(/^weavero\./, "")), s).to.equal(true);
    });
    it("typed and not stored while the old one opens, then emptied: the stored one stays", async () => {
        const was = sealedOf(KEY), r = rig({ "k.a.sealed": was }, "slow");
        const p = r.v.open("a");
        await tick();
        r.mode = "refuses"; await r.v.put("a", NEW);
        r.mode = "ok"; r.free(); await p;
        await r.v.put("a", "");
        expect([r.prefs["k.a.sealed"], r.v.text("a")]).to.deep.equal([was, KEY]);
    });
    it("a store that gives the text back as it was: not taken for sealed", async () => {
        const r = rig({ "k.a": KEY }, "plain");
        await r.v.open("a");
        expect([r.prefs["k.a"], r.prefs["k.a.sealed"] || "", r.v.state("a")]).to.deep.equal([KEY, "", "clear"]);
    });
    it("another key typed while one is stored, or during the question: no question for the old one, and it is not kept", async () => {
        const a = rig({}, "slow"), p = a.v.put("a", KEY);
        await tick();
        const q = a.v.put("a", NEW);
        a.free(); await Promise.all([p, q]);
        expect(a.asked).to.equal(0);
        const r = rig({}, "refuses");
        let n = 0, next: Promise<void> = Promise.resolve();
        Object.defineProperty(r, "yes", { get: () => { if (n++) return false; next = r.v.put("a", NEW); return true; } });
        await r.v.put("a", KEY); await next;
        expect([r.v.text("a"), r.prefs["k.a"] || "", r.v.state("a")]).to.deep.equal([NEW, "", "session"]);
    });
    it("a key kept as text: a request does not wait; the display is told; asked again with no key, the store is not touched", async () => {
        const r = rig({ "k.a": KEY }, "slow");
        let done = false;
        void r.v.ready("a").then(() => { done = true; });
        await tick();
        expect(done).to.equal(true);
        r.free(); await r.v.settled();
        expect(r.said).to.deep.equal(["a"]);
        const none = rig();
        await none.v.open("a", true);
        expect(none.calls).to.deep.equal([]);
    });
    it("a pref changed by another hand: what was known of the old text is not said of the new one", async () => {
        const r = rig({ "k.a.sealed": sealedOf(KEY) });
        await r.v.open("a");
        r.prefs["k.a.sealed"] = sealedOf(NEW);
        expect([r.v.text("a"), r.v.state("a")]).to.deep.equal(["", "closed"]);
        const lost = rig({ "k.a.sealed": sealedOf(KEY, "pc2") });
        await lost.v.open("a");
        lost.prefs["k.a.sealed"] = sealedOf(NEW);
        expect(lost.v.state("a")).to.equal("closed");
        const clear = rig({ "k.a": KEY }, "locked");
        await clear.v.open("a");
        clear.prefs["k.a"] = NEW;
        expect(clear.v.state("a")).to.equal("moving");
    });
});
