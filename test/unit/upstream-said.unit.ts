// Every main-window wiring entry says whether Zotero does the same itself: `nativeOff` in the table (it stands down where
// Zotero has windows of its own), a line of test/upstream-twins.json `twins` (test/upstream-twins.spec.js looks for both
// parts on the running Zotero), or `noTwin` there: what was read in Zotero, and that it has none. The entries from before
// 2026-12-26 that have not said yet are in `notSaid`, which only gets shorter; a new entry never goes there.
// The reader windows' table is not asked: a Zotero with its own windows has no reader windows.
import { expect } from "chai";
import twins from "../upstream-twins.json";

/** `notSaid` may not be longer. Lower it with the list, never raise it. */
const AT_MOST = 0;

interface Entry { id: string; nativeOff?: boolean }
interface Said { twins: Array<{ weavero: string | null }>; noTwin: Record<string, string>; notSaid: string[] }

function wrong(wires: Entry[], said: Said): string[] {
    const bad: string[] = [], ids = wires.map((e) => e.id);
    for (const { id, nativeOff } of wires) {
        const says = [nativeOff && "nativeOff", said.twins.some((t) => t.weavero === id) && "twins", id in said.noTwin && "noTwin"].filter(Boolean);
        const listed = said.notSaid.includes(id);
        if (!says.length && !listed) bad.push(id + ": does Zotero do this itself? nativeOff, or a line in test/upstream-twins.json (twins, or noTwin with what was read)");
        if (says.length && listed) bad.push(id + ": says " + says.join(" and ") + ": take it off notSaid");
        if (says.includes("noTwin") && says.length > 1) bad.push(id + ": noTwin and " + says[0]);
    }
    for (const id of [...Object.keys(said.noTwin), ...said.notSaid]) if (!ids.includes(id)) bad.push(id + ": no such wiring entry");
    for (const [id, why] of Object.entries(said.noTwin)) if (!/\b1\d\.\d/.test(why) || why.length < 40) bad.push(id + ": noTwin names the Zotero version and what was read");
    if (new Set(said.notSaid).size !== said.notSaid.length) bad.push("notSaid: an entry twice");
    return bad;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;

describe("upstream twins: every wiring entry says whether Zotero does it itself", () => {
    const had = { Zotero: "Zotero" in G, Services: "Services" in G };
    let wires: Entry[] = [];
    const said = twins as Said;
    before(async () => {
        if (!had.Zotero) G.Zotero = { debug() {} };
        if (!had.Services) G.Services = {};
        wires = (await import("../../src/modules/window-wiring")).WV_MAIN_WIRES;
    });
    after(() => {
        if (!had.Zotero) delete G.Zotero;
        if (!had.Services) delete G.Services;
    });

    it("a new entry that says nothing is refused, and one that says it twice", () => {
        const none: Said = { twins: [], noTwin: {}, notSaid: [] };
        const why = "read in 11.0: tabs.js and zoteroPane.js have nothing for it";
        expect(wrong([{ id: "a" }], none)).to.have.length(1);
        expect(wrong([{ id: "a", nativeOff: true }], none)).to.deep.equal([]);
        expect(wrong([{ id: "a" }], { ...none, twins: [{ weavero: "a" }] })).to.deep.equal([]);
        expect(wrong([{ id: "a" }], { ...none, noTwin: { a: why } })).to.deep.equal([]);
        expect(wrong([{ id: "a" }], { ...none, noTwin: { a: "none" } }), "no reason").to.have.length(1);
        expect(wrong([{ id: "a", nativeOff: true }], { ...none, noTwin: { a: why } }), "both").to.have.length(1);
        expect(wrong([{ id: "a", nativeOff: true }], { ...none, notSaid: ["a"] }), "said and listed").to.have.length(1);
        expect(wrong([], { ...none, notSaid: ["a"] }), "gone from the table").to.have.length(1);
    });

    it("the table: each entry says it, or is still on the list", () => { expect(wrong(wires, said)).to.deep.equal([]); });

    it("the list only gets shorter", () => {
        expect(said.notSaid.length, "a new entry says it from the start; when entries leave the list, lower AT_MOST").to.equal(AT_MOST);
    });
});
