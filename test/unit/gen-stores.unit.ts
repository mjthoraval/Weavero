// Generated inputs (gen.ts): what is stored and read back, moved from one list to another, or put in a file. Whatever the
// data, nothing is lost on the way and its order is kept. The disk is a table in memory. Invented data only.
import { expect } from "chai";
import { wvStoreRead, wvStoreWrite } from "../../src/lib/store";
import { wvRefKeep, wvRefKept, wvRefKeptCited, wvRefKeptSame } from "../../src/lib/ref-kept";
import type { WvRefEntry } from "../../src/lib/ref-list";
import { wvSessionAppendRecords, wvSessionUndoAppend, type WvSessionRecord, type WvSessionTabRecord } from "../../src/lib/session-move";
import { wvBmForDocument, wvBmForLibrary, wvBmSplitFolder, type WvBmNode } from "../../src/lib/bm-transfer";
import { wvBmTreeFilter, type WvBmNode as Row } from "../../src/lib/bm-tree-filter";
import { wvPdfOutline, type WvPdfOutlineNode } from "../../src/lib/pdf-outline-map";
import { romanValue, toRoman } from "../../src/lib/outline-numbers";
import { wvTrOrderParts, wvTrRoman } from "../../src/lib/rel-graph";
import { type Draw, holds } from "./gen";

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Any value a JSON file holds, at most three levels deep. */
function json(d: Draw, deep = 3): unknown {
    const kind = d.below(deep ? 8 : 5);
    if (kind === 1) return d.text("a\"\\\n\u2028\u00e9\u{1F600} {}[],:", 6);
    if (kind === 2) return d.of([0, 1, -1.5, 1e21, 4962]);
    if (kind === 3) return d.yes();
    if (kind === 4) return d.of(["", "__proto_", "null"]);
    if (kind === 5) return d.list(() => json(d, deep - 1), 4);
    if (kind > 5) return Object.fromEntries(d.list((i) => [d.text("ab", 2) + i, json(d, deep - 1)], 4));
    return null;
}

describe("generated: a store's file (lib/store)", () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const G: any = globalThis, saved: Record<string, any> = {}, files = new Map<string, string>();
    let slow: number[] = [];   // how many turns each write takes, in the order they start: a later one can be done first
    before(() => {
        for (const k of ["IOUtils", "PathUtils", "Zotero", "Components"]) saved[k] = G[k];
        const get = async (p: string) => { if (!files.has(p)) throw new Error("not found"); return files.get(p); };
        G.Components = { utils: { isDeadWrapper: () => false } };
        G.PathUtils = { parent: (p: string) => p.replace(/\/[^/]*$/, ""), filename: (p: string) => p.replace(/^.*\//, "") };
        G.Zotero = { debug() {}, logError() {}, File: { getContentsAsync: get } };
        G.IOUtils = {
            makeDirectory: async () => {}, exists: async (p: string) => files.has(p), readUTF8: get,
            writeUTF8: async (p: string, s: string) => { for (let n = slow.shift() ?? 1; n > 0; n--) await null; files.set(p, s); },
            copy: async (a: string, b: string) => { files.set(b, files.get(a) as string); },
            move: async (a: string, b: string) => { files.set(b, files.get(a) as string); files.delete(a); },
            remove: async (p: string) => { files.delete(p); },
        };
    });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    holds("read back, a store holds what was written last, also while other writes were under way", (d) => d.list(() => ({ doc: { v: json(d) }, wait: d.yes(3), other: d.yes(2), turns: d.of([1, 1, 40]) }), 5, 1), async (writes) => {
        files.clear();
        slow = writes.map((w) => w.turns);
        let last: unknown, beside: unknown;
        for (const { doc, wait, other } of writes) {
            const p = wvStoreWrite(other ? "/d/b.json" : "/d/a.json", copy(doc));
            if (other) beside = doc; else last = doc;
            if (wait) await p;
        }
        const a = await wvStoreRead("/d/a.json"), b = await wvStoreRead("/d/b.json");
        expect(a).to.deep.equal(last === undefined ? { status: "missing", doc: null } : { status: "ok", doc: last });
        expect(b).to.deep.equal(beside === undefined ? { status: "missing", doc: null } : { status: "ok", doc: beside });
    }, 200);
    holds("a document changed after it was given to be written is written as it was given, or as it is: never a mix", (d) => ({ a: d.int(1, 5), b: d.int(6, 9), wait: d.yes() }), async ({ a, b, wait }) => {
        files.clear();
        slow = [];
        const doc = { one: a, two: a }, p = wvStoreWrite("/d/a.json", doc);
        if (wait) await null;
        doc.one = b; doc.two = b;
        await p;
        const got = JSON.parse(files.get("/d/a.json")!) as typeof doc;
        expect(got.one).to.equal(got.two);
    }, 50);
});

describe("generated: a reference list kept beside its texts (lib/ref-kept)", () => {
    const boxes = (d: Draw) => d.list(() => [d.int(0, 9), d.int(0, 300) / 2, d.int(0, 700), d.int(0, 600), d.int(0, 800)], 3);
    holds("kept, written to a file and read back: the same list, and how many places cite each", (d) => ({
        title: d.text("ab \u00e9", 5),
        entries: d.list(() => ({
            text: d.text("ab \u00e9\u201c", 6), rects: boxes(d), ...(d.yes() ? { label: `[${d.int(1, 99)}]` } : {}), ...(d.yes(3) ? { url: "https://example.org/" + d.text("ab", 3) } : {}),
            ...(d.yes(3) ? { notes: d.list(() => ({ label: String(d.int(1, 9)), text: d.text("xy", 3), rects: boxes(d) }), 2) } : {}),
            ...(d.yes() ? { cites: d.list(() => ({ page: d.int(0, 5), label: "1", rects: boxes(d), pre: "a ", cite: "[1]", post: " b" }), 3) } : {}),
        }) as unknown as WvRefEntry, 6, 1),
    }), ({ title, entries }) => {
        const texts = entries.map((e) => e.text), kept = wvRefKept(texts, copy(wvRefKeep(entries, title)), title);
        const bare = entries.map((e) => { const o = copy(e) as Partial<WvRefEntry>; delete o.cites; return o; });
        expect(kept).to.deep.equal(bare);
        expect(kept!.map(wvRefKeptCited)).to.deep.equal(entries.map((e) => (e.cites || []).length));
        expect(wvRefKeptSame(kept!, entries)).to.equal(true);
        // Any doubt gives no list: another paper's title, a text more, a text less.
        expect(wvRefKept(texts, copy(wvRefKeep(entries, title)), title + "!")).to.equal(null);
        expect(wvRefKept([...texts, "x"], copy(wvRefKeep(entries, title)), title)).to.equal(null);
    });
});

describe("generated: tabs moved to another session (lib/session-move)", () => {
    const tab = (d: Draw): WvSessionTabRecord => ({ type: d.of(["reader", "note"]), libraryID: d.int(1, 2), itemKey: d.of(["AAAA2222", "BBBB3333", "CCCC4444", "DDDD5555"]), title: d.text("ab", 2), ...(d.yes(3) ? { groupId: "g1" } : {}), ...(d.yes(2) ? { pinned: true } : {}), ...(d.yes(2) ? { selected: true } : {}) });
    const session = (d: Draw) => ({ id: "s", ...(d.yes(9) ? { windows: d.list(() => ({ kind: "main", tabs: d.list(() => tab(d), 4) }), 2) } : {}) }) as WvSessionRecord;
    const key = (t: WvSessionTabRecord) => t.libraryID + ":" + t.itemKey;
    const all = (s: WvSessionRecord) => (s.windows || []).flatMap((w) => w.tabs || []);

    holds("each document is in the session afterwards, once if it was not there, after the tabs that were", (d) => ({ sess: session(d), recs: d.list(() => tab(d), 5) }), ({ sess, recs }) => {
        const s = copy(sess), had = all(sess), res = wvSessionAppendRecords(s, copy(recs));
        expect(res.added.length + res.skipped.length, "each moved, or said to be there already").to.equal(recs.length);
        for (const k of new Set([...had, ...recs].map(key))) expect(all(s).filter((t) => key(t) === k).length, k).to.equal(Math.max(1, had.filter((t) => key(t) === k).length));
        for (const [i, w] of (sess.windows || []).entries()) expect(s.windows![i].tabs!.slice(0, w.tabs!.length), "the tabs that were there").to.deep.equal(w.tabs);
        for (const t of res.added) expect([t.groupId, t.pinned, t.selected]).to.deep.equal([undefined, undefined, false]);
    });
    holds("taken back, the session is as it was", (d) => ({ sess: session(d), recs: d.list(() => tab(d), 5) }), ({ sess, recs }) => {
        const s = copy(sess);
        wvSessionUndoAppend(s, wvSessionAppendRecords(s, copy(recs)));
        expect(s).to.deep.equal({ ...sess, windows: sess.windows || [] });
    });
});

describe("generated: bookmarks in folders (lib/bm-transfer, lib/bm-tree-filter)", () => {
    type Bm = WvBmNode & { id: string; name?: string; label?: string };
    /** A folder with folders in it; each bookmark has a name of its own. */
    const tree = (d: Draw, kinds: readonly string[]) => {
        let n = 0;
        const list = (deep: number): Bm[] => d.list(() => {
            const id = "n" + n++, type = d.of(deep ? [...kinds, "folder"] : kinds), said = d.text("ab", 2);
            return type === "folder" ? { id, type, name: said, children: list(deep - 1) } : { id, type, label: said };
        }, 4);
        return { id: "top", type: "folder", name: "top", children: list(2) } as Bm;
    };
    const leaves = (n: Bm | null): Bm[] => (!n ? [] : n.type === "folder" ? ((n.children || []) as Bm[]).flatMap(leaves) : [n]);

    holds("a folder divided in two: every bookmark in the half that is its own, once, in its order", (d) => tree(d, ["item", "page"]), (t) => {
        const was = copy(t), kind = (n: WvBmNode) => (n.type === "page" ? "local" : "global") as "local" | "global";
        const got = wvBmSplitFolder(t as WvBmNode, kind, (f) => ({ ...f, id: (f as Bm).id + "'" }) as WvBmNode);
        for (const half of ["local", "global"] as const) expect(leaves(got[half] as Bm | null).map((n) => n.id), half).to.deep.equal(leaves(was).filter((n) => kind(n) === half).map((n) => n.id));
    });
    holds("moved from a document to the library and back, a place is the document's own again", (d) => tree(d, ["page", "position", "text"]), (t) => {
        const was = copy(t), doc = { libraryID: 1, itemKey: "AAAA2222" };
        wvBmForLibrary(t, doc);
        for (const n of leaves(t)) expect([n.srcLibraryID, n.srcItemKey]).to.deep.equal([1, "AAAA2222"]);
        wvBmForDocument(t, doc);
        expect(t).to.deep.equal(was);
    });
    holds("searched: a bookmark is shown exactly when its name or a folder's it is in has the words, and never without its folder", (d) => ({ t: tree(d, ["item", "page"]), q: d.text("ab", 2), chip: d.yes(3) }), ({ t, q, chip }) => {
        const want: string[] = [];
        const walk = (n: Bm, above: boolean): void => {
            if (n.type === "folder") for (const c of (n.children || []) as Bm[]) walk(c, above || (!!q && n !== t && (n.name || "").includes(q)));
            else if ((above || (n.label || "").includes(q)) && (!chip || n.type === "page")) want.push(n.id);
        };
        walk(t, false);
        const { visible, dimmed } = wvBmTreeFilter(t.children as Row[], q, chip ? (n) => n.type === "page" : null);
        expect(leaves(t).map((n) => n.id).filter((id) => visible.has(id))).to.deep.equal(want);
        const inside = (n: Bm): void => { for (const c of (n.children || []) as Bm[]) { if (visible.has(c.id) && n !== t) expect(visible.has(n.id), "a row without its folder").to.equal(true); inside(c); } };
        inside(t);
        for (const id of dimmed) expect(visible.has(id), "dimmed but not shown").to.equal(true);
    });
});

describe("generated: outlines and page numbers (lib/pdf-outline-map, lib/outline-numbers, lib/rel-graph)", () => {
    holds("an outline put in a PDF: every entry once, in its order, under one that stands before it, its place on a page of the file", (d) => ({
        pages: d.list(() => ({ view: d.of([[0, 0, 612, 792], [612, 792, 0, 0], [-10, 20, 300, 500]]), rotate: d.of([0, 90, 180, 270, -90, 450]) }), 4, 1),
        entries: d.list((i) => ({
            title: d.of(["", "\n", "t", "a\u0000b", "\ud83d"]) + (d.yes(8) ? "#" + i : ""), indentLevel: d.of([0, 1, 2, 5, -1, null]),
            position: d.yes(8) ? { pageIndex: d.int(-1, 5), rects: d.list(() => [d.int(-50, 700), d.int(-50, 900), d.int(-50, 700), d.int(-50, 900)], 2), anchor: d.of([undefined, "point", "top", "bottom"]) } : null,
        }), 10),
    }), ({ pages, entries }) => {
        const { items, count, fixes } = wvPdfOutline(entries, pages);
        const flat: Array<{ n: WvPdfOutlineNode; deep: number }> = [];
        const walk = (l: WvPdfOutlineNode[], deep: number): void => { for (const n of l) { flat.push({ n, deep }); walk(n.items, deep + 1); } };
        walk(items, 0);
        expect([flat.length, count]).to.deep.equal([entries.length, entries.length]);
        flat.forEach(({ n, deep }, i) => {
            const e = entries[i], id = /#\d+$/.exec(e.title);
            if (id) expect(n.title.endsWith(id[0]), "in its order").to.equal(true);
            expect(n.title.trim(), "a title").to.not.equal("");
            expect(/[\u0000-\u001f]/.test(n.title) || !n.title.isWellFormed(), "one line of whole characters").to.equal(false);
            expect(deep).to.be.at.most(Math.max(0, e.indentLevel || 0));
            if (i && (e.indentLevel || 0) > Math.max(0, entries[i - 1].indentLevel || 0)) expect(deep, "deeper than the one before it").to.equal(flat[i - 1].deep + 1);
            if (deep !== Math.max(0, e.indentLevel || 0)) expect(fixes.some((f) => f.index === i && f.kind === "level"), "a change of level is said").to.equal(true);
            expect(!!n.dest, "a place when it had one").to.equal(!!e.position);
            if (!n.dest) return;
            const [x1, y1, x2, y2] = pages[n.dest.pageIndex].view;
            expect(n.dest.left).to.be.within(Math.min(x1, x2), Math.max(x1, x2));
            expect(n.dest.top).to.be.within(Math.min(y1, y2), Math.max(y1, y2));
        });
    });
    holds("a page number in Roman numerals is read as the number it was written for, by both readers", (d) => d.int(1, 3999), (n) => {
        expect([romanValue(toRoman(n)), wvTrRoman(toRoman(n).toLowerCase())]).to.deep.equal([n, n]);
    }, 600);
    holds("the parts of a book: each once, by volume, front matter first, the pages going up, whatever order they came in", (d) => {
        const parts = d.list((i) => {
            const roman = d.yes(2), page = d.int(1, 60), vol = d.of([0, 1, 2]);
            return { id: "p" + i, volume: vol ? d.of([String(vol), "Vol. " + vol, toRoman(vol)]) : "", pages: (roman ? toRoman(page).toLowerCase() : String(page)) + d.of(["", "-", "\u2013"]) , key: [vol || 9, roman ? 0 : 1, page] };
        }, 9);
        return { parts, mixed: d.shuffled(parts) };
    }, ({ parts, mixed }) => {
        const got = wvTrOrderParts(mixed), less = (a: number[], b: number[]) => { const i = a.findIndex((v, k) => v !== b[k]); return i < 0 || a[i] < b[i]; };
        expect(got.map((p) => p.id).sort()).to.deep.equal(parts.map((p) => p.id).sort());
        got.slice(1).forEach((p, i) => expect(less(got[i].key, p.key), `${got[i].volume}/${got[i].pages} before ${p.volume}/${p.pages}`).to.equal(true));
        expect(wvTrOrderParts(parts).map((p) => p.id)).to.deep.equal(got.map((p) => p.id));
    });
});
