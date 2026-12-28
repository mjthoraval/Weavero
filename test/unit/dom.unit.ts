// Node-tier unit tests for src/lib/dom.ts — plain Node, no Zotero.
//
// winOf() exists because Firefox 153 (the platform behind Zotero 11) RENAMED
// `ownerGlobal` to `documentGlobal` and moved it from EventTarget to Node
// (Bug 2033243). Weavero had 16 bare `X.ownerGlobal` uses, every one of which
// would evaluate to undefined there and throw at the next property access.
//
// The point of these tests is that the helper must work on BOTH platforms at
// once — Zotero 9/10 (old name) and 11 (new name) — so it can land, and be
// verified, long before the runtime actually moves. That is exactly what a
// plain-Node test can assert without a Zotero of either vintage.
import { expect } from "chai";
import { winOf, wvActiveOption, wvBoolAttrOn, wvKeyInField, wvPopupHost, wvWithin } from "../../src/lib/dom";

describe("lib/dom — winOf()", () => {
    const win = { name: "the window" };

    it("prefers documentGlobal — the Firefox 153 spelling", () => {
        expect(winOf({ documentGlobal: win })).to.equal(win);
    });

    it("falls back to ownerGlobal — Zotero 9/10 (Firefox 115/140)", () => {
        expect(winOf({ ownerGlobal: win })).to.equal(win);
    });

    // During the migration a node may legitimately expose both. The new name
    // must win, so behaviour does not change again when the old one is dropped.
    it("uses documentGlobal when BOTH are present", () => {
        const other = { name: "stale" };
        expect(winOf({ documentGlobal: win, ownerGlobal: other })).to.equal(win);
    });

    it("accepts a Document directly, via defaultView", () => {
        expect(winOf({ defaultView: win })).to.equal(win);
    });

    it("falls back to ownerDocument.defaultView for a plain element", () => {
        expect(winOf({ ownerDocument: { defaultView: win } })).to.equal(win);
    });

    // Every caller sits in Zotero's UI paths, so this must degrade rather than
    // throw: a Weavero failure must never break the app.
    it("returns null instead of throwing for nodes with no window", () => {
        expect(winOf(null)).to.equal(null);
        expect(winOf(undefined)).to.equal(null);
        expect(winOf({})).to.equal(null);
        expect(winOf({ ownerDocument: null })).to.equal(null);
        expect(winOf({ ownerDocument: {} })).to.equal(null);
    });

    it("never throws on a hostile node", () => {
        const hostile = {
            get documentGlobal() { throw new Error("boom"); },
        };
        expect(() => winOf(hostile)).to.not.throw();
        expect(winOf(hostile)).to.equal(null);
    });
});

describe("lib/dom — helpers on plain objects", () => {
    it("wvBoolAttrOn: the literal \"true\" on Firefox 140, presence on Firefox 153", () => {
        const G = globalThis as unknown as { Zotero?: unknown };
        const had = G.Zotero;
        const el = (v: string | null) => ({ hasAttribute: () => v !== null, getAttribute: () => v });
        const read = () => [null, "", "false", "true"].map((v) => wvBoolAttrOn(el(v), "disabled"));
        try {
            G.Zotero = { platformMajorVersion: 140 };
            expect(read()).to.deep.equal([false, false, false, true]);
            G.Zotero = { platformMajorVersion: 153 };
            expect(read()).to.deep.equal([false, true, true, true]);
        }
        finally { if (had === undefined) delete G.Zotero; else G.Zotero = had; }
    });
    it("wvPopupHost: mainPopupSet, else the window's popupset, else the root", () => {
        const doc = (main: unknown, set: unknown) => ({ getElementById: () => main, querySelector: () => set, documentElement: "root" });
        expect(wvPopupHost(doc("main", "set"))).to.equal("main");
        expect(wvPopupHost(doc(null, "set"))).to.equal("set");
        expect(wvPopupHost(doc(null, null))).to.equal("root");
    });
    it("wvActiveOption: names the list and the option; none takes the option's name away", () => {
        const el = (id = ""): any => {
            const a = new Map<string, string>();
            return { id, a, setAttribute: (k: string, v: string) => { a.set(k, v); }, removeAttribute: (k: string) => { a.delete(k); } };
        };
        const field = el(), list = el(), option = el(), named = el("mine");
        wvActiveOption(field, list, option);
        expect(list.id).to.not.equal("");
        expect(option.id).to.not.equal("");
        expect(field.a.get("aria-controls")).to.equal(list.id);
        expect(field.a.get("aria-activedescendant")).to.equal(option.id);
        wvActiveOption(field, list, named);
        expect(field.a.get("aria-activedescendant")).to.equal("mine");
        wvActiveOption(field, list, null);
        expect(field.a.has("aria-activedescendant")).to.equal(false);
    });
});

describe("lib/dom — wvWithin()", () => {
    const box: any = { nodeType: 1 };
    const inner: any = { nodeType: 1, parentNode: box };
    it("the element itself, and one inside it", () => {
        expect(wvWithin(box, box)).to.equal(true);
        expect(wvWithin(box, inner)).to.equal(true);
        expect(wvWithin(inner, box)).to.equal(false);
    });
    it("inside a shadow root: goes on to its host", () => {
        expect(wvWithin(box, { nodeType: 1, parentNode: { nodeType: 11, host: inner } })).to.equal(true);
    });
    it("an element seen through another wrapper: contains() knows it, === does not", () => {
        const waived: any = { nodeType: 1, contains: (n: any) => n === inner };
        expect(wvWithin(waived, inner)).to.equal(true);
    });
    it("contains() stops at a scrollbar: the parents still lead to the element (#55)", () => {
        const popup: any = { nodeType: 1, contains: () => false };
        expect(wvWithin(popup, { nodeType: 1, parentNode: { nodeType: 1, parentNode: popup } })).to.equal(true);
    });
    it("nothing given", () => {
        expect(wvWithin(null, box)).to.equal(false);
        expect(wvWithin(box, null)).to.equal(false);
    });
});

describe("lib/dom — wvKeyInField()", () => {
    const ev = (target: any, path?: any[] | null) => ({ target, composedPath: () => { if (path === null) throw new Error("dead"); return path || [target]; } }) as unknown as Event;
    it("a field, an editable text; nothing else", () => {
        for (const localName of ["input", "textarea", "select", "TEXTAREA"]) expect(wvKeyInField(ev({ localName })), localName).to.equal(true);
        expect(wvKeyInField(ev({ localName: "div", isContentEditable: true }))).to.equal(true);
        for (const t of [{ localName: "div", isContentEditable: false }, { localName: "button" }, {}, null]) expect(wvKeyInField(ev(t))).to.equal(false);
    });
    it("a field in a shadow root, whose host is the event's target", () => {
        expect(wvKeyInField(ev({ localName: "wv-box" }, [{ localName: "input" }, {}, { localName: "wv-box" }]))).to.equal(true);
        expect(wvKeyInField(ev({ localName: "wv-box" }, [{ localName: "span" }, {}, { localName: "wv-box" }]))).to.equal(false);
    });
    it("no path to read (after the dispatch, or a page gone): the target", () => {
        expect(wvKeyInField(ev({ localName: "input" }, []))).to.equal(true);
        expect(wvKeyInField(ev({ localName: "input" }, null))).to.equal(true);
    });
});
