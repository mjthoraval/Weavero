// Node-tier unit tests for src/lib/session-bm.ts: the session bookmark (a
// bookmark that opens another tab session; plan work/session-bookmark-plan-
// 2026-12-06.md, MJT's Q1-Q3 of 2026-12-06). The in-Zotero guard is
// test/session-bookmark.spec.js. The picker's session list is lib/session-move.ts
// wvSessionTargets({ current: "first", auto: "last" }), tested in
// session-move.unit.ts.
import { expect } from "chai";
import {
    WV_SESSION_BM_TYPE, wvSessBmMake, wvSessBmState, wvSessBmIsRenamed, wvSessBmLabel,
    wvSessBmDefaultName, wvSessBmFor, wvSessBmRekeyAuto, wvSessBmSig, wvSessBmBadgeUri,
    type WvSessBmStore,
} from "../../src/lib/session-bm";
import { WV_SESSION_AUTO_ID } from "../../src/lib/session-move";

const SESSIONS = [
    { id: "a", name: "Thesis" },
    { id: "b", name: "Reading list" },
    { id: "c", name: "" },
    { id: WV_SESSION_AUTO_ID, name: "Session 2026-12-06 08:00" },
];
const store = (over?: Partial<WvSessBmStore>): WvSessBmStore =>
    Object.assign({ enabled: true, loaded: true, readOnly: false, activeId: "a", sessions: SESSIONS }, over || {});
const bmOf = (sessionId: string, extra?: object) =>
    Object.assign({ id: "wv-x", type: "session", sessionId, label: "Thesis", originalLabel: "Thesis", created: "2026-12-06T08:00:00.000Z" }, extra || {});

describe("lib/session-bm -- wvSessBmMake()", () => {
    it("a session record: its id, the session's id and name as label and original label", () => {
        const r = wvSessBmMake({ id: "b", name: "Reading list" }, "wv-12345678", "2026-12-06T08:00:00.000Z", "Session");
        expect(r).to.deep.equal({ id: "wv-12345678", type: "session", sessionId: "b", label: "Reading list",
            originalLabel: "Reading list", created: "2026-12-06T08:00:00.000Z" });
        expect(WV_SESSION_BM_TYPE).to.equal("session");
    });
    it("an unnamed session takes the fallback name (\"Session\", as the session menus)", () => {
        const r = wvSessBmMake({ id: "c", name: "" }, "wv-1", "t", "Session");
        expect(r.label).to.equal("Session");
        expect(r.originalLabel).to.equal("Session");
        const r2 = wvSessBmMake({ id: "c" }, "wv-1", "t", "Session");
        expect(r2.label).to.equal("Session");
    });
});

describe("lib/session-bm -- wvSessBmState()", () => {
    it("the active session's bookmark is current, another session's is other", () => {
        expect(wvSessBmState(bmOf("a"), store())).to.equal("current");
        expect(wvSessBmState(bmOf("b"), store())).to.equal("other");
        expect(wvSessBmState(bmOf(WV_SESSION_AUTO_ID), store())).to.equal("other");
    });
    it("a deleted session leaves a missing bookmark (an orphan, Q5)", () => {
        expect(wvSessBmState(bmOf("gone"), store())).to.equal("missing");
        expect(wvSessBmState(bmOf(""), store())).to.equal("missing");
        expect(wvSessBmState({ type: "session" }, store())).to.equal("missing");
    });
    it("sessions turned off: off, before anything else (rows dimmed, no switch)", () => {
        expect(wvSessBmState(bmOf("a"), store({ enabled: false }))).to.equal("off");
        expect(wvSessBmState(bmOf("gone"), store({ enabled: false }))).to.equal("off");
    });
    it("the store not loaded yet, or unreadable: cannot tell -- never an orphan (flip-flop rule)", () => {
        expect(wvSessBmState(bmOf("gone"), store({ loaded: false, sessions: [] }))).to.equal("unknown");
        expect(wvSessBmState(bmOf("a"), store({ loaded: false, sessions: [] }))).to.equal("unknown");
        expect(wvSessBmState(bmOf("gone"), store({ readOnly: true, sessions: [] }))).to.equal("unknown");
    });
    it("no active session: every existing session is other", () => {
        expect(wvSessBmState(bmOf("a"), store({ activeId: null }))).to.equal("other");
    });
});

describe("lib/session-bm -- names", () => {
    it("the row shows the session's live name while the bookmark keeps its default name", () => {
        expect(wvSessBmLabel(bmOf("b", { label: "Old name", originalLabel: "Old name" }), store())).to.equal("Reading list");
        expect(wvSessBmDefaultName(bmOf("b"), store())).to.equal("Reading list");
    });
    it("a bookmark the user renamed keeps its own name; the default stays the session's", () => {
        const bm = bmOf("b", { label: "My list", originalLabel: "Reading list", renamed: true });
        expect(wvSessBmIsRenamed(bm)).to.equal(true);
        expect(wvSessBmLabel(bm, store())).to.equal("My list");
        expect(wvSessBmDefaultName(bm, store())).to.equal("Reading list");
    });
    it("renamed without the flag (label differs from the original): renamed, as every bookmark kind", () => {
        expect(wvSessBmIsRenamed({ type: "session", label: "X", originalLabel: "Y" })).to.equal(true);
        expect(wvSessBmIsRenamed({ type: "session", label: "X", originalLabel: "X" })).to.equal(false);
        expect(wvSessBmIsRenamed({ type: "session", label: "X", originalLabel: "Y", renamed: false })).to.equal(false);
    });
    it("cannot tell (not loaded), a deleted or an unnamed session: the stored label, no live name", () => {
        const bm = bmOf("b", { label: "Stored", originalLabel: "Stored" });
        expect(wvSessBmLabel(bm, store({ loaded: false, sessions: [] }))).to.equal("Stored");
        expect(wvSessBmDefaultName(bm, store({ loaded: false, sessions: [] }))).to.equal(null);
        expect(wvSessBmLabel(bmOf("gone", { label: "Stored" }), store())).to.equal("Stored");
        expect(wvSessBmLabel(bmOf("c", { label: "Session" }), store())).to.equal("Session");
        expect(wvSessBmDefaultName(bmOf("c"), store())).to.equal(null);
    });
    it("a record with no label falls back to its original label, then to an empty string", () => {
        expect(wvSessBmLabel({ type: "session", sessionId: "gone", originalLabel: "Was" }, store())).to.equal("Was");
        expect(wvSessBmLabel({ type: "session", sessionId: "gone" }, store())).to.equal("");
    });
    it("no live name without a bookmark, or from a store that cannot tell, whatever list it holds", () => {
        expect([wvSessBmDefaultName(null, store()), wvSessBmDefaultName(bmOf("b"), store({ loaded: false })), wvSessBmDefaultName(bmOf("b"), store({ readOnly: true }))]).to.deep.equal([null, null, null]);
    });
});

describe("lib/session-bm -- wvSessBmFor()", () => {
    it("the bookmarks of one session, in list order, other kinds left out", () => {
        const flat = [bmOf("a", { id: "1" }), { id: "2", type: "collection" }, bmOf("b", { id: "3" }), bmOf("a", { id: "4" }), null];
        expect(wvSessBmFor(flat, "a").map((b) => b.id)).to.deep.equal(["1", "4"]);
        expect(wvSessBmFor(flat, "zz")).to.deep.equal([]);
        expect(wvSessBmFor(null, "a")).to.deep.equal([]);
    });
});

describe("lib/session-bm -- wvSessBmRekeyAuto()", () => {
    it("the auto slot gets a fresh id (and the active id follows): a later auto slot is never this bookmark's target", () => {
        const doc = { activeSessionId: WV_SESSION_AUTO_ID, sessions: [{ id: "a", name: "A" }, { id: WV_SESSION_AUTO_ID, name: "Auto" }] };
        expect(wvSessBmRekeyAuto(doc, "wvts-new")).to.equal(true);
        expect(doc.sessions.map((s) => s.id)).to.deep.equal(["a", "wvts-new"]);
        expect(doc.activeSessionId).to.equal("wvts-new");
        expect(doc.sessions[1].name).to.equal("Auto");
    });
    it("the mark of a switch to the auto slot that is not over goes with it; another session's stays", () => {
        const doc = { activeSessionId: WV_SESSION_AUTO_ID, switchingTo: WV_SESSION_AUTO_ID, sessions: [{ id: WV_SESSION_AUTO_ID, name: "Auto" }] };
        wvSessBmRekeyAuto(doc, "wvts-new");
        expect([doc.activeSessionId, doc.switchingTo]).to.deep.equal(["wvts-new", "wvts-new"]);
        const other = { activeSessionId: null, switchingTo: "a", sessions: [{ id: WV_SESSION_AUTO_ID, name: "Auto" }, { id: "a", name: "A" }] };
        wvSessBmRekeyAuto(other, "wvts-new");
        expect(other.switchingTo).to.equal("a");
    });
    it("another session active: only the slot changes; no slot: nothing changes", () => {
        const doc = { activeSessionId: "a", sessions: [{ id: WV_SESSION_AUTO_ID, name: "Auto" }, { id: "a", name: "A" }] };
        expect(wvSessBmRekeyAuto(doc, "wvts-2")).to.equal(true);
        expect(doc.activeSessionId).to.equal("a");
        expect(doc.sessions[0].id).to.equal("wvts-2");
        const none = { activeSessionId: "a", sessions: [{ id: "a", name: "A" }] };
        expect(wvSessBmRekeyAuto(none, "wvts-3")).to.equal(false);
        expect(none.sessions[0].id).to.equal("a");
    });
    it("refuses an empty id or an id already taken", () => {
        const doc = { activeSessionId: null, sessions: [{ id: "a", name: "A" }, { id: WV_SESSION_AUTO_ID, name: "Auto" }] };
        expect(wvSessBmRekeyAuto(doc, "")).to.equal(false);
        expect(wvSessBmRekeyAuto(doc, "a")).to.equal(false);
        expect(doc.sessions[1].id).to.equal(WV_SESSION_AUTO_ID);
    });
});

describe("lib/session-bm -- wvSessBmSig()", () => {
    it("changes with the active session, a rename, a delete, the gate and the load; not with anything else", () => {
        const s0 = wvSessBmSig(store());
        expect(wvSessBmSig(store())).to.equal(s0);
        expect(wvSessBmSig(store({ activeId: "b" }))).to.not.equal(s0);
        expect(wvSessBmSig(store({ sessions: [{ id: "a", name: "Thesis 2" }, ...SESSIONS.slice(1)] }))).to.not.equal(s0);
        expect(wvSessBmSig(store({ sessions: SESSIONS.slice(1) }))).to.not.equal(s0);
        expect(wvSessBmSig(store({ enabled: false }))).to.not.equal(s0);
        expect(wvSessBmSig(store({ loaded: false }))).to.not.equal(s0);
    });
});

describe("lib/session-bm -- wvSessBmBadgeUri()", () => {
    it("an SVG image of the List All Tabs badge: 16 x 16, the amber square, the letter in white", () => {
        const uri = wvSessBmBadgeUri("S", "rgb(214,158,46)");
        expect(uri.startsWith("data:image/svg+xml,")).to.equal(true);
        const svg = decodeURIComponent(uri.slice("data:image/svg+xml,".length));
        expect(svg).to.match(/viewBox="0 0 16 16"/);
        expect(svg).to.match(/width="16" height="16"/);
        expect(svg).to.contain("fill=\"rgb(214,158,46)\"");
        expect(svg).to.match(/<text[^>]*>S<\/text>/);
        expect(svg).to.contain("italic");
    });
    it("the letter is escaped (a localized letter is data, never markup)", () => {
        const svg = decodeURIComponent(wvSessBmBadgeUri("<&", "#000").slice("data:image/svg+xml,".length));
        expect(svg).to.contain("&lt;&amp;");
        expect(svg).to.not.contain("<&");
    });
});
