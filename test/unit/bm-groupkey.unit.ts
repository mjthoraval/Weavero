// Node-tier unit tests for src/lib/bm-groupkey.ts: bookmarks of group libraries
// keyed by group ID (DEC-1, item 36b of 2026-12-15), and the one-time move of
// the bookmarks made before. Data safety first: round trip, the move run twice,
// an older Weavero reading the new data, a group missing on this computer (its
// bookmarks kept), a damaged file. The in-Zotero guard is test/bm-groupid.spec.js.
// Group IDs here are made up (9000xx); none is a real group.
import { expect } from "chai";
import {
    wvBmGkDecode, wvBmGkEncode, wvBmGkStamp, wvBmGkChanges, wvBmGkIds, WV_BM_GROUP_KEYS,
    type WvBmGkResolver,
} from "../../src/lib/bm-groupkey";

const GA = 900001, GB = 900002, GC = 900003;

/** A computer: its user library, its feeds, its groups (group ID -> local number). */
function machine(groups: Record<number, number>, feeds: number[] = []): WvBmGkResolver {
    const byLib = new Map<number, number>();
    for (const g of Object.keys(groups)) byLib.set(groups[Number(g)], Number(g));
    return {
        groupOf: (lib) => (lib === 1 || feeds.includes(lib) ? null : (byLib.has(lib) ? byLib.get(lib) as number : null)),
        libraryOf: (gid) => (gid in groups ? groups[gid] : null),
    };
}

/** Computer A: groups A, B as libraries 5, 6; a feed as 7. Computer B: the same groups as 9, 5 (crossed); no C. */
const A = machine({ [GA]: 5, [GB]: 6 }, [7]);
const B = machine({ [GA]: 9, [GB]: 5 });
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** A bookmarks.json as 1.4.0-dev.24 wrote it on computer A (no group IDs). */
function legacyA() {
    return {
        version: 2,
        bookmarks: [
            { id: "wv-u1", type: "item", libraryID: 1, itemKey: "UUUUUUUU", label: "Mine", created: "t" },
            { id: "wv-g1", type: "collection", libraryID: 5, collectionKey: "CCCCCCCC", label: "Group A coll", created: "t" },
            { id: "wv-f1", type: "folder", name: "F", expanded: true, created: "t", children: [
                { id: "wv-g2", type: "item", libraryID: 6, itemKey: "IIIIIIII", label: "Group B item", created: "t" },
                { id: "wv-g3", type: "library", libraryID: 5, label: "Group A", created: "t" },
                { id: "wv-t1", type: "treerow", rowID: "U5", libraryID: 5, label: "Unfiled", originalLabel: "Unfiled", created: "t" },
                { id: "wv-s1", type: "treerow", rowID: "S12", libraryID: 5, label: "A search", originalLabel: "A search", created: "t" },
            ] },
            { id: "wv-feed", type: "library", libraryID: 7, label: "A feed", created: "t" },
            { id: "wv-sess", type: "session", sessionId: "a", label: "S", originalLabel: "S", created: "t" },
        ],
        readerBookmarks: {
            "5:PDFAAAAA": { local: [{ id: "wv-p1", type: "page", label: "p. 3", position: { pageIndex: 2 } }],
                global: [{ id: "wv-r1", type: "item", libraryID: 6, itemKey: "IIIIIIII", label: "x" },
                    { id: "wv-x1", type: "text", label: "q", srcLibraryID: 6, srcItemKey: "PDFBBBBB" }] },
            "1:PDFUUUUU": { local: [{ id: "wv-p2", type: "page", label: "p. 1" }], global: [] },
        },
        readerBmSort: { "5:PDFAAAAA": { local: "page:asc" }, "1:PDFUUUUU": { global: "label:desc" } },
    };
}

describe("lib/bm-groupkey -- the one-time move (decode on the computer that wrote the file)", () => {
    it("a group record receives its group ID; its number stays; My Library, a feed and a session stay as they were", () => {
        const doc = clone(legacyA());
        const st = wvBmGkDecode(doc, A);
        const b = doc.bookmarks as any[];
        expect(b[0]).to.deep.equal(legacyA().bookmarks[0]);
        expect(b[1]).to.include({ libraryID: 5, groupID: GA });
        expect(b[2].children[0]).to.include({ libraryID: 6, groupID: GB });
        expect(b[2].children[1]).to.include({ libraryID: 5, groupID: GA });
        expect(b[2].children[2]).to.include({ rowID: "U5", libraryID: 5, groupID: GA });
        expect(b[3]).to.deep.equal(legacyA().bookmarks[3]);
        expect(b[4]).to.deep.equal(legacyA().bookmarks[4]);
        expect(st.stamped).to.be.greaterThan(0);
        expect(st.relinked).to.equal(0);
        expect(st.absent).to.equal(0);
        expect(wvBmGkChanges(st)).to.equal(true);
        expect(doc).to.have.property("groupKeys", WV_BM_GROUP_KEYS);
    });

    it("reader entries: the entry, its records and the cross-document source get group IDs; the map keys stay", () => {
        const doc = clone(legacyA());
        wvBmGkDecode(doc, A);
        const rb = doc.readerBookmarks as any;
        expect(Object.keys(rb).sort()).to.deep.equal(["1:PDFUUUUU", "5:PDFAAAAA"]);
        expect(rb["5:PDFAAAAA"].groupID).to.equal(GA);
        expect(rb["1:PDFUUUUU"]).to.not.have.property("groupID");
        expect(rb["5:PDFAAAAA"].global[0]).to.include({ libraryID: 6, groupID: GB });
        expect(rb["5:PDFAAAAA"].global[1]).to.include({ srcLibraryID: 6, srcGroupID: GB });
        expect((doc.readerBmSort as any)["5:PDFAAAAA"]).to.deep.equal({ local: "page:asc", groupID: GA });
    });

    it("nothing is dropped: the same record ids before and after, through decode and encode", () => {
        const before = wvBmGkIds(legacyA());
        const doc = clone(legacyA());
        wvBmGkDecode(doc, A);
        expect(wvBmGkIds(doc)).to.deep.equal(before);
        expect(wvBmGkIds(wvBmGkEncode(doc, A))).to.deep.equal(before);
    });
});

describe("lib/bm-groupkey -- round trip and the move run twice", () => {
    it("decode then encode on the same computer: the legacy file plus the group IDs, nothing else", () => {
        const doc = clone(legacyA());
        wvBmGkDecode(doc, A);
        const disk = clone(wvBmGkEncode(doc, A));
        // Strip what the move adds: the rest is the legacy file, byte for byte.
        const strip = (x: any): any => {
            if (Array.isArray(x)) return x.map(strip);
            if (x && typeof x === "object") {
                const o: any = {};
                for (const k of Object.keys(x)) if (!["groupID", "srcGroupID", "groupKeys"].includes(k)) o[k] = strip(x[k]);
                return o;
            }
            return x;
        };
        expect(strip(disk)).to.deep.equal(legacyA());
    });

    it("the move run twice: the second run counts nothing and writes the same file", () => {
        const doc1 = clone(legacyA());
        wvBmGkDecode(doc1, A);
        const disk1 = JSON.stringify(wvBmGkEncode(doc1, A));
        const doc2 = JSON.parse(disk1);
        const st2 = wvBmGkDecode(doc2, A);
        expect(st2).to.deep.equal({ stamped: 0, relinked: 0, absent: 0, merged: 0 });
        expect(wvBmGkChanges(st2)).to.equal(false);
        expect(JSON.stringify(wvBmGkEncode(doc2, A))).to.equal(disk1);
    });

    it("encode never changes the memory it is given", () => {
        const doc = clone(legacyA());
        wvBmGkDecode(doc, B);
        const snap = JSON.stringify(doc);
        wvBmGkEncode(doc, B);
        expect(JSON.stringify(doc)).to.equal(snap);
    });

    it("an empty or minimal document passes through", () => {
        const doc: any = { version: 2, bookmarks: [] };
        expect(wvBmGkChanges(wvBmGkDecode(doc, A))).to.equal(false);
        expect(wvBmGkEncode(doc, A)).to.deep.equal({ version: 2, bookmarks: [], groupKeys: 1 });
    });
    it("the counts: an entry moved to this computer's key is one, an array entry is none", () => {
        const page = { id: "p", type: "page", label: "p. 1" };
        const moved: any = { version: 2, bookmarks: [], readerBookmarks: { "5:PDFAAAAA": { groupID: GA, local: [page], global: [] } } };
        expect(wvBmGkDecode(moved, B)).to.deep.equal({ stamped: 0, relinked: 1, absent: 0, merged: 0 });
        const old: any = { version: 2, bookmarks: [], readerBookmarks: { "6:ARRAY": [page] } };
        expect(wvBmGkDecode(old, A)).to.deep.equal({ stamped: 0, relinked: 0, absent: 0, merged: 0 });
    });
});

describe("lib/bm-groupkey -- the file read on another computer (the point of DEC-1)", () => {
    function onB() {
        const docA = clone(legacyA());
        wvBmGkDecode(docA, A);
        const disk = clone(wvBmGkEncode(docA, A));
        const doc: any = clone(disk);
        const st = wvBmGkDecode(doc, B);
        return { disk, doc, st };
    }

    it("each group record points at the SAME group on B, under B's number", () => {
        const { doc, st } = onB();
        expect(doc.bookmarks[1]).to.include({ libraryID: 9, groupID: GA });
        expect(doc.bookmarks[2].children[0]).to.include({ libraryID: 5, groupID: GB });
        expect(doc.bookmarks[2].children[1]).to.include({ libraryID: 9, groupID: GA });
        expect(st.relinked).to.be.greaterThan(0);
        expect(st.stamped).to.equal(0);
    });

    it("a library tree row follows its library (U5 on A is U9 on B); a saved search's row is left alone", () => {
        const { doc } = onB();
        expect(doc.bookmarks[2].children[2]).to.include({ rowID: "U9", libraryID: 9 });
        expect(doc.bookmarks[2].children[3]).to.include({ rowID: "S12", libraryID: 9 });
    });

    it("reader entries move to B's key; records and sources inside follow", () => {
        const { doc } = onB();
        expect(Object.keys(doc.readerBookmarks).sort()).to.deep.equal(["1:PDFUUUUU", "9:PDFAAAAA"]);
        const e = doc.readerBookmarks["9:PDFAAAAA"];
        expect(e.global[0]).to.include({ libraryID: 5, groupID: GB });
        expect(e.global[1]).to.include({ srcLibraryID: 5, srcGroupID: GB });
        expect(Object.keys(doc.readerBmSort).sort()).to.deep.equal(["1:PDFUUUUU", "9:PDFAAAAA"]);
    });

    it("written on B, then read on A again: A's numbers come back", () => {
        const { doc } = onB();
        const back: any = clone(wvBmGkEncode(doc, B));
        wvBmGkDecode(back, A);
        expect(back.bookmarks[1]).to.include({ libraryID: 5, groupID: GA });
        expect(back.bookmarks[2].children[2]).to.include({ rowID: "U5" });
        expect(Object.keys(back.readerBookmarks).sort()).to.deep.equal(["1:PDFUUUUU", "5:PDFAAAAA"]);
    });

    it("the group ID wins over the number: a number that is ANOTHER group here is not followed", () => {
        // On A, 6 is group B; the record says group A: it belongs to A's number 5.
        const doc: any = { version: 2, bookmarks: [{ id: "x", type: "collection", libraryID: 6, groupID: GA, collectionKey: "K", label: "l" }] };
        wvBmGkDecode(doc, A);
        expect(doc.bookmarks[0]).to.include({ libraryID: 5, groupID: GA });
    });
    it("a saved search's row does not stop the records after it", () => {
        const doc: any = { version: 2, bookmarks: [
            { id: "s", type: "treerow", rowID: "S12", libraryID: 5, groupID: GA, label: "A search" },
            { id: "i", type: "item", libraryID: 5, groupID: GA, itemKey: "IIIIIIII", label: "x" },
        ] };
        wvBmGkDecode(doc, B);
        expect(doc.bookmarks[0]).to.include({ rowID: "S12", libraryID: 9 });
        expect(doc.bookmarks[1].libraryID).to.equal(9);
    });
});

describe("lib/bm-groupkey -- a group missing on this computer: kept, never dropped", () => {
    function withC() {
        const doc: any = {
            version: 2, groupKeys: 1,
            bookmarks: [
                { id: "c1", type: "collection", libraryID: 5, groupID: GC, collectionKey: "KKKKKKKK", label: "C coll" },
                { id: "c2", type: "treerow", rowID: "T5", libraryID: 5, groupID: GC, label: "Trash" },
            ],
            readerBookmarks: { "5:PDFCCCCC": { groupID: GC, local: [{ id: "c3", type: "page", label: "p" }], global: [] } },
            readerBmSort: { "5:PDFCCCCC": { groupID: GC, local: "page:asc" } },
        };
        return doc;
    }

    it("on B (no group C; 5 is group B there): the records point nowhere, never at group B", () => {
        const doc = withC();
        const st = wvBmGkDecode(doc, B);
        expect(doc.bookmarks[0].libraryID).to.equal(-GC);
        expect(doc.bookmarks[0].libraryID).to.not.equal(B.libraryOf(GB));
        expect(doc.bookmarks[1].rowID).to.equal("T-" + GC);
        expect(Object.keys(doc.readerBookmarks)).to.deep.equal(["-" + GC + ":PDFCCCCC"]);
        expect(st.absent).to.be.greaterThan(0);
        expect(wvBmGkChanges(st)).to.equal(false);
    });

    it("written back on B: the file is the same as before (nothing lost, nothing rewritten)", () => {
        const doc = withC();
        wvBmGkDecode(doc, B);
        expect(clone(wvBmGkEncode(doc, B))).to.deep.equal(withC());
        expect(wvBmGkIds(wvBmGkEncode(doc, B))).to.deep.equal(wvBmGkIds(withC()));
    });

    it("a new bookmark added on B beside them is written normally", () => {
        const doc = withC();
        wvBmGkDecode(doc, B);
        doc.bookmarks.push({ id: "n1", type: "library", libraryID: 9, label: "A" });
        const out: any = wvBmGkEncode(doc, B);
        expect(out.bookmarks[2]).to.include({ libraryID: 9, groupID: GA });
        expect(out.bookmarks[0]).to.include({ libraryID: 5, groupID: GC });
    });

    it("the group comes back (joined again): its bookmarks find it under its new number", () => {
        const doc = withC();
        wvBmGkDecode(doc, B);
        const disk = clone(wvBmGkEncode(doc, B));
        const B2 = machine({ [GA]: 9, [GB]: 5, [GC]: 11 });
        const doc2: any = clone(disk);
        wvBmGkDecode(doc2, B2);
        expect(doc2.bookmarks[0]).to.include({ libraryID: 11, groupID: GC });
        expect(doc2.bookmarks[1]).to.include({ rowID: "T11" });
        expect(Object.keys(doc2.readerBookmarks)).to.deep.equal(["11:PDFCCCCC"]);
    });

    it("a legacy record whose number names no library here cannot be moved and stays as it was", () => {
        const rec = { id: "z", type: "collection", libraryID: 42, collectionKey: "K", label: "l" };
        const doc: any = { version: 2, bookmarks: [clone(rec)] };
        const st = wvBmGkDecode(doc, A);
        expect(doc.bookmarks[0]).to.deep.equal(rec);
        expect(st.stamped).to.equal(0);
        expect((wvBmGkEncode(doc, A) as any).bookmarks[0]).to.deep.equal(rec);
    });
    it("written back on B: the same file for records in a folder, in another document's list and beside odd nodes", () => {
        const rec = (id: string) => ({ id, type: "item", libraryID: 5, groupID: GC, itemKey: "KKKKKKKK", label: id });
        const file = (): any => ({
            version: 2, groupKeys: 1,
            bookmarks: [{ id: "f", type: "folder", name: "F", children: [rec("c1")] }, null, 7],
            readerBookmarks: { "1:PDFUUUUU": { local: [], global: [rec("c2")] } },
        });
        const doc = file();
        wvBmGkDecode(doc, B);
        expect(doc.bookmarks[0].children[0].libraryID).to.equal(-GC);
        expect(clone(wvBmGkEncode(doc, B))).to.deep.equal(file());
    });
});

describe("lib/bm-groupkey -- a group that arrives while Zotero runs (safe140, review140 1.1)", () => {
    // Read before the group was here (5 names nothing), then the group arrives as library 5, its number in the file.
    const before = machine({ [GB]: 6 }), after = machine({ [GB]: 6, [GC]: 5 });
    const pdf = (id: string) => ({ id, type: "page", label: id });
    function waiting() {
        const doc: any = {
            version: 2, groupKeys: 1,
            bookmarks: [{ id: "c1", type: "treerow", rowID: "T5", libraryID: 5, groupID: GC, label: "Trash" }],
            readerBookmarks: { "5:PDFCCCCC": { groupID: GC, local: [pdf("old")], global: [pdf("oldg")] } },
            readerBmSort: { "5:PDFCCCCC": { groupID: GC, local: "page:asc" } },
        };
        wvBmGkDecode(doc, before);
        return doc;
    }
    const ids = (nodes: any[]) => nodes.map((n) => n.id);

    it("its PDF opened makes an entry of its own: written, the file has the bookmarks of both", () => {
        const doc = waiting();
        doc.readerBookmarks["5:PDFCCCCC"] = { local: [], global: [] };   // bookmarks.ts _bmReaderDoc, on a mere read
        let out: any = wvBmGkEncode(doc, after);
        expect(wvBmGkIds(out)).to.deep.equal(wvBmGkIds(doc));
        doc.readerBookmarks["5:PDFCCCCC"].local.push(pdf("new"));
        const held = clone(doc);
        out = wvBmGkEncode(doc, after);
        expect(Object.keys(out.readerBookmarks)).to.deep.equal(["5:PDFCCCCC"]);
        expect(ids(out.readerBookmarks["5:PDFCCCCC"].local)).to.deep.equal(["old", "new"]);
        expect(ids(out.readerBookmarks["5:PDFCCCCC"].global)).to.deep.equal(["oldg"]);
        expect(out.readerBookmarks["5:PDFCCCCC"].groupID).to.equal(GC);
        expect(doc).to.deep.equal(held);
    });

    it("the sort chosen since goes over the one that waited, side by side", () => {
        const doc = waiting();
        doc.readerBmSort["5:PDFCCCCC"] = { global: "label:desc" };
        const out: any = wvBmGkEncode(doc, after);
        expect(out.readerBmSort).to.deep.equal({ "5:PDFCCCCC": { groupID: GC, local: "page:asc", global: "label:desc" } });
        doc.readerBmSort["5:PDFCCCCC"].local = "label:asc";
        expect((wvBmGkEncode(doc, after) as any).readerBmSort["5:PDFCCCCC"].local).to.equal("label:asc");
    });

    it("read again when it arrives: the sort chosen since goes over the one that waited, whichever comes first", () => {
        for (const live of [{ local: "label:asc" }, { local: "label:asc", global: "label:desc" }]) {
            for (const first of ["waiting", "live"]) {
                const doc = waiting(), mine = { "5:PDFCCCCC": clone(live) };
                doc.readerBmSort = first === "live" ? Object.assign({}, mine, doc.readerBmSort) : Object.assign({}, doc.readerBmSort, mine);
                wvBmGkDecode(doc, after);
                expect(doc.readerBmSort, first).to.deep.equal({ "5:PDFCCCCC": { groupID: GC, ...live } });
            }
        }
        const other = waiting();
        other.readerBmSort = { "5:PDFCCCCC": { global: "label:desc" }, ...other.readerBmSort };
        wvBmGkDecode(other, after);
        expect(other.readerBmSort["5:PDFCCCCC"], "one for each section: both").to.deep.equal({ groupID: GC, local: "page:asc", global: "label:desc" });
    });

    it("the number now another group's: both kept, whichever comes first, and read back as they were", () => {
        const other = machine({ [GA]: 5, [GB]: 6 });
        for (const first of ["waiting", "live"]) {
            const doc = waiting();
            const live = { "5:PDFCCCCC": { local: [pdf("a")], global: [] } };
            doc.readerBookmarks = first === "live" ? Object.assign({}, live, doc.readerBookmarks) : Object.assign({}, doc.readerBookmarks, live);
            const out: any = clone(wvBmGkEncode(doc, other));
            expect(wvBmGkIds(out), first).to.deep.equal(wvBmGkIds(doc));
            expect(out.readerBookmarks["5:PDFCCCCC"].groupID, first + ": the number is the live one's").to.equal(GA);
            wvBmGkDecode(out, other);
            expect(ids(out.readerBookmarks["5:PDFCCCCC"].local), first).to.deep.equal(["a"]);
            expect(ids(out.readerBookmarks["-" + GC + ":PDFCCCCC"].local), first).to.deep.equal(["old"]);
        }
    });

    it("read again when it arrives: its bookmarks point at it at once; a group still absent keeps the number of its file", () => {
        const doc = waiting();
        const gone = { id: "d1", type: "library", libraryID: 8, groupID: GA, label: "A" };
        doc.bookmarks.push(clone(gone));
        doc.readerBookmarks["8:PDFAAAAA"] = { groupID: GA, local: [pdf("a")], global: [] };
        wvBmGkDecode(doc, before);
        doc.readerBookmarks["5:PDFCCCCC"] = { local: [pdf("new")], global: [] };
        const st = wvBmGkDecode(doc, after);
        expect(wvBmGkChanges(st)).to.equal(true);
        expect(doc.bookmarks[0]).to.include({ libraryID: 5, rowID: "T5" });
        expect(ids(doc.readerBookmarks["5:PDFCCCCC"].local)).to.deep.equal(["old", "new"]);
        expect(Object.keys(doc.readerBookmarks)).to.have.length(2);
        const out: any = clone(wvBmGkEncode(doc, after));
        expect(out.bookmarks[1]).to.deep.equal(gone);
        expect(out.readerBookmarks["8:PDFAAAAA"]).to.deep.equal({ groupID: GA, local: [pdf("a")], global: [] });
    });
});

describe("lib/bm-groupkey -- an older Weavero reading the new data", () => {
    /** 1.4.0-dev.24's `_bmNormalize` (bookmarks.ts), as it is: what an older Weavero keeps on load. */
    function oldNormalize(doc: any) {
        if (!doc || typeof doc !== "object" || !Array.isArray(doc.bookmarks)) return { version: 2, bookmarks: [] };
        const fix = (nodes: any[]): any[] => {
            if (!Array.isArray(nodes)) return [];
            for (const n of nodes) {
                if (n && n.type === "folder") {
                    if (!Array.isArray(n.children)) n.children = [];
                    if (typeof n.expanded !== "boolean") n.expanded = true;
                    fix(n.children);
                }
            }
            return nodes;
        };
        const readerBookmarks = (doc.readerBookmarks && typeof doc.readerBookmarks === "object") ? doc.readerBookmarks : {};
        const readerBmSort = (doc.readerBmSort && typeof doc.readerBmSort === "object") ? doc.readerBmSort : {};
        return { version: doc.version || 2, bookmarks: fix(doc.bookmarks), readerBookmarks, readerBmSort };
    }

    it("on the same computer it reads every record with the same numbers and keys as before the move", () => {
        const doc = clone(legacyA());
        wvBmGkDecode(doc, A);
        const newDisk = clone(wvBmGkEncode(doc, A));
        const oldView = oldNormalize(clone(newDisk));
        const oldBefore = oldNormalize(legacyA());
        expect(oldView.version).to.equal(2);
        expect(Object.keys(oldView.readerBookmarks).sort()).to.deep.equal(Object.keys(oldBefore.readerBookmarks).sort());
        const libs = (d: any) => wvBmGkIds(d).length;
        expect(libs(oldView)).to.equal(libs(oldBefore));
        // Every number field the older code reads is unchanged.
        expect((oldView.bookmarks as any[])[1].libraryID).to.equal(5);
        expect((oldView.bookmarks as any[])[2].children[2].rowID).to.equal("U5");
    });

    it("what the older Weavero writes back (group IDs kept in records, the marker dropped, a record of its own added) moves again cleanly", () => {
        const doc = clone(legacyA());
        wvBmGkDecode(doc, A);
        const oldView: any = oldNormalize(clone(wvBmGkEncode(doc, A)));
        // The older Weavero adds a group bookmark of its own (no group ID) and writes its document.
        oldView.bookmarks.push({ id: "wv-old", type: "collection", libraryID: 6, collectionKey: "OOOOOOOO", label: "old", created: "t" });
        expect(oldView).to.not.have.property("groupKeys");
        const again: any = clone(oldView);
        const st = wvBmGkDecode(again, A);
        expect(st.stamped).to.equal(1);
        expect(again.bookmarks[5]).to.include({ libraryID: 6, groupID: GB });
        expect(again.bookmarks[1]).to.include({ libraryID: 5, groupID: GA });
    });

    it("an older Weavero adding a reader bookmark under its own key beside one moved from elsewhere: one entry, both kept", () => {
        // A file from computer A read on B: group A's document is "9:PDFAAAAA" on B. The
        // older Weavero on B wrote the file back keyed by A's numbers? No -- by B's:
        // it looked up "9:..." and found nothing (the file still said "5:..."), and added "9:...".
        const doc: any = {
            version: 2, bookmarks: [],
            readerBookmarks: {
                "5:PDFAAAAA": { groupID: GA, local: [{ id: "a1", type: "page", label: "p. 1" }], global: [] },
                "9:PDFAAAAA": { local: [{ id: "b1", type: "page", label: "p. 2" }, { id: "a1", type: "page", label: "p. 1" }], global: [] },
            },
        };
        const st = wvBmGkDecode(doc, B);
        expect(Object.keys(doc.readerBookmarks)).to.deep.equal(["9:PDFAAAAA"]);
        expect(doc.readerBookmarks["9:PDFAAAAA"].local.map((n: any) => n.id)).to.deep.equal(["a1", "b1"]);
        expect(st.merged).to.equal(1);
        expect(wvBmGkChanges(st)).to.equal(true);
    });
});

describe("lib/bm-groupkey -- a group left while Zotero runs (rev-filters 5, 2026-12-23)", () => {
    /** Bookmarks made in this session: local numbers only, as bookmarks.ts makes them. */
    const made = (): any => ({
        version: 2,
        bookmarks: [
            { id: "n1", type: "item", libraryID: 6, itemKey: "IIIIIIII", label: "x" },
            { id: "n2", type: "folder", name: "F", expanded: true, children: [{ id: "n3", type: "treerow", rowID: "U6", libraryID: 6, label: "Unfiled" }] },
            { id: "n4", type: "item", libraryID: 1, itemKey: "UUUUUUUU", label: "mine" },
        ],
        readerBookmarks: { "6:PDFBBBBB": { local: [{ id: "n5", type: "page", label: "p" }],
            global: [{ id: "n6", type: "text", label: "q", srcLibraryID: 6, srcItemKey: "PDFBBBBB" }] } },
        readerBmSort: { "6:PDFBBBBB": { local: "page:asc" } },
    });
    /** One write as `_bmPersist` does it: the memory stamped, then the copy for the disk. */
    const write = (doc: any, R: WvBmGkResolver): any => { wvBmGkStamp(doc, R); return clone(wvBmGkEncode(doc, R)); };
    const LEFT = machine({ [GA]: 5 }, [7]);
    const REUSED = machine({ [GA]: 5, [GC]: 6 }, [7]);

    for (const [what, R] of [["left", LEFT], ["left, and its number given to another group", REUSED]] as Array<[string, WvBmGkResolver]>) {
        it("a bookmark made this session keeps its group's ID on the next write: " + what, () => {
            const doc = made();
            const first = write(doc, A);
            expect(first.bookmarks[0]).to.include({ libraryID: 6, groupID: GB });
            const next = write(doc, R);
            expect(next).to.deep.equal(first);
            // Joined again under a new number, at the next start: found.
            const back = clone(next);
            wvBmGkDecode(back, machine({ [GA]: 5, [GC]: 6, [GB]: 12 }));
            expect(back.bookmarks[0]).to.include({ libraryID: 12, groupID: GB });
            expect(back.bookmarks[1].children[0]).to.include({ rowID: "U12", groupID: GB });
            expect(back.readerBookmarks["12:PDFBBBBB"].global[0]).to.include({ srcLibraryID: 12, srcGroupID: GB });
        });
    }

    it("a bookmark read from the file keeps its group's ID when the number is given to another group", () => {
        const doc: any = clone(legacyA());
        wvBmGkDecode(doc, A);
        expect((write(doc, REUSED)).bookmarks[2].children[0]).to.include({ libraryID: 6, groupID: GB });
    });

    it("the new group's own bookmark, made after, has the new group's ID", () => {
        const doc = made();
        write(doc, A);
        doc.bookmarks.push({ id: "n7", type: "item", libraryID: 6, itemKey: "NNNNNNNN", label: "new" });
        const out = write(doc, REUSED);
        expect(out.bookmarks[3]).to.include({ libraryID: 6, groupID: GC });
        expect(out.bookmarks[0]).to.include({ groupID: GB });
    });

    it("the stamp adds the group IDs only: My Library, a feed and a folder untouched, run twice the same", () => {
        const doc = made();
        wvBmGkStamp(doc, A);
        expect(doc.bookmarks[2]).to.deep.equal(made().bookmarks[2]);
        expect(doc.bookmarks[1]).to.not.have.property("groupID");
        expect(doc).to.not.have.property("groupKeys");
        const once = clone(doc);
        wvBmGkStamp(doc, A);
        expect(doc).to.deep.equal(once);
    });

    it("a record of an absent group, pointed at a library of this computer since, takes that library's group", () => {
        const doc: any = { version: 2, bookmarks: [{ id: "x", type: "item", libraryID: 5, groupID: GC, itemKey: "K", label: "l" }] };
        wvBmGkDecode(doc, A);
        expect(doc.bookmarks[0].libraryID).to.equal(-GC);
        doc.bookmarks[0].libraryID = 6;
        expect(write(doc, A).bookmarks[0]).to.include({ libraryID: 6, groupID: GB });
    });
});

// The same move, to a library that is no group's.
describe("lib/bm-groupkey -- a record of an absent group, pointed at My Library or a feed since", () => {
    const withC = machine({ [GA]: 5, [GB]: 6, [GC]: 8 }, [7]);
    for (const lib of [1, 7]) {
        it("library " + lib + ": it stays there at the next start, and when the group arrives", () => {
            const doc: any = { version: 2, bookmarks: [{ id: "x", type: "item", libraryID: 5, groupID: GC, itemKey: "K", label: "l" }] };
            wvBmGkDecode(doc, A);
            doc.bookmarks[0].libraryID = lib;
            expect((clone(wvBmGkEncode(doc, A)) as any).bookmarks[0], "written without the stamp").to.deep.equal({ id: "x", type: "item", libraryID: lib, itemKey: "K", label: "l" });
            wvBmGkStamp(doc, A);
            const out: any = clone(wvBmGkEncode(doc, A));
            wvBmGkDecode(out, A);
            expect(out.bookmarks[0].libraryID).to.equal(lib);
            wvBmGkDecode(doc, withC);
            expect(doc.bookmarks[0].libraryID, "in memory, the group here now").to.equal(lib);
        });
    }
});

// In Zotero a freed number is given again only after a restart (Zotero.ID), whose load is the first decode below; the
// writes under a reused number without a load between are safeguards.
describe("lib/bm-groupkey -- a group left, its number given to another group, then back (rev-filters 5 with safe140)", () => {
    const item = (id: string, lib: number): any => ({ id, type: "item", libraryID: lib, itemKey: "IIIIIIII", label: id });
    const page = (id: string) => ({ id, type: "page", label: id });
    /** One write as `_bmPersist` does it: the memory stamped, then the copy for the disk. */
    const write = (doc: any, R: WvBmGkResolver): any => { wvBmGkStamp(doc, R); return clone(wvBmGkEncode(doc, R)); };
    const START = machine({ [GB]: 6 }), LEFT = machine({}), REUSED = machine({ [GC]: 6 });
    const BACK = machine({ [GC]: 6, [GB]: 7 });

    /** GB's bookmarks made as library 6; GB left; GC arrives as library 6 and gets its own, on the same item keys. */
    function story() {
        const doc: any = {
            version: 2,
            bookmarks: [item("b1", 6), { id: "b2", type: "treerow", rowID: "T6", libraryID: 6, label: "Trash" }],
            readerBookmarks: { "6:PDFXXXXX": { local: [page("b3")], global: [{ id: "b4", type: "text", label: "q", srcLibraryID: 6, srcItemKey: "K" }] } },
            readerBmSort: { "6:PDFXXXXX": { local: "page:asc" } },
        };
        write(doc, START);
        write(doc, LEFT);
        wvBmGkDecode(doc, REUSED);   // bookmarks.ts _bmGroupArrived, for GC
        expect(doc.readerBookmarks).to.not.have.property("6:PDFXXXXX");
        doc.bookmarks.push(item("c1", 6));
        doc.readerBookmarks["6:PDFXXXXX"] = { local: [page("c3")], global: [] };
        doc.readerBmSort["6:PDFXXXXX"] = { local: "label:asc" };
        return doc;
    }
    const ALL = ["doc/b3", "doc/b4", "doc/c3", "lib/b1", "lib/b2", "lib/c1"];

    it("while it is away: both groups' bookmarks in the file, each with its own group", () => {
        const doc = story();
        const out = write(doc, REUSED);
        expect(wvBmGkIds(out)).to.deep.equal(ALL);
        expect(out.bookmarks.map((r: any) => r.groupID)).to.deep.equal([GB, GB, GC]);
        expect(out.readerBookmarks["6:PDFXXXXX"].groupID).to.equal(GC);
        expect(out.readerBookmarks["-" + GB + ":PDFXXXXX"].groupID).to.equal(GB);
    });

    it("back: each group has its own, nothing lost, in memory and in the file", () => {
        const doc = story();
        write(doc, REUSED);
        wvBmGkDecode(doc, BACK);
        for (const d of [doc, write(doc, BACK)]) {
            expect(wvBmGkIds(d)).to.deep.equal(ALL);
            expect(d.bookmarks[0]).to.include({ libraryID: 7, groupID: GB });
            expect(d.bookmarks[1]).to.include({ libraryID: 7, groupID: GB, rowID: "T7" });
            expect(d.bookmarks[2]).to.include({ libraryID: 6, groupID: GC });
            expect(Object.keys(d.readerBookmarks).sort()).to.deep.equal(["6:PDFXXXXX", "7:PDFXXXXX"]);
            expect(wvBmGkIds({ readerBookmarks: { x: d.readerBookmarks["7:PDFXXXXX"] } })).to.deep.equal(["doc/b3", "doc/b4"]);
            expect(d.readerBookmarks["7:PDFXXXXX"].global[0]).to.include({ srcLibraryID: 7, srcGroupID: GB });
            expect(d.readerBmSort["7:PDFXXXXX"]).to.include({ local: "page:asc", groupID: GB });
            expect(d.readerBmSort["6:PDFXXXXX"]).to.include({ local: "label:asc", groupID: GC });
        }
    });

    it("back, then left a second time and its number given again: its bookmarks keep its ID", () => {
        const doc = story();
        wvBmGkDecode(doc, BACK);
        const again = machine({ [GC]: 6, [GA]: 7 });
        const out = write(doc, again);
        expect(out.bookmarks.map((r: any) => r.groupID)).to.deep.equal([GB, GB, GC]);
        expect(out.readerBookmarks["7:PDFXXXXX"].groupID).to.equal(GB);
        expect(out.readerBookmarks["7:PDFXXXXX"].global[0].srcGroupID).to.equal(GB);
        expect(wvBmGkIds(out)).to.deep.equal(ALL);
        expect(JSON.stringify(doc), "no hint of its first absence stays").to.not.match(/wv(Lib|SrcLib|Key)Hint/);
    });

    it("a record pointed by hand at another group's library, that library then left too: the group it was given stays", () => {
        const doc: any = { version: 2, bookmarks: [{ id: "x", type: "item", libraryID: 5, groupID: GC, itemKey: "K", label: "l" }] };
        wvBmGkDecode(doc, START);
        doc.bookmarks[0].libraryID = 6;
        write(doc, START);
        expect(write(doc, machine({ [GA]: 6 })).bookmarks[0]).to.include({ libraryID: 6, groupID: GB });
    });
});

describe("lib/bm-groupkey -- a damaged file", () => {
    it("bad group IDs are not trusted: the record keys from its own number, or stays as it was", () => {
        const doc: any = {
            version: 2, bookmarks: [
                { id: "d1", type: "collection", libraryID: 5, groupID: "abc", collectionKey: "K", label: "l" },
                { id: "d2", type: "collection", libraryID: 42, groupID: -3, collectionKey: "K", label: "l" },
                { id: "d3", type: "collection", libraryID: 42, groupID: 1.5, collectionKey: "K", label: "l" },
                { id: "d4", type: "item", libraryID: "5", itemKey: "K", label: "l" },
                { id: "d5", type: "item", itemKey: "K", label: "no library" },
            ],
        };
        wvBmGkDecode(doc, A);
        expect(doc.bookmarks[0]).to.include({ libraryID: 5, groupID: GA });
        expect(doc.bookmarks[1]).to.include({ libraryID: 42, groupID: -3 });
        expect(doc.bookmarks[2]).to.include({ libraryID: 42, groupID: 1.5 });
        expect(doc.bookmarks[3]).to.deep.equal({ id: "d4", type: "item", libraryID: "5", itemKey: "K", label: "l" });
        expect(doc.bookmarks[4]).to.deep.equal({ id: "d5", type: "item", itemKey: "K", label: "no library" });
        const out: any = wvBmGkEncode(doc, A);
        expect(out.bookmarks[1]).to.include({ libraryID: 42, groupID: -3 });
        expect(out.bookmarks[3]).to.deep.equal(doc.bookmarks[3]);
    });

    it("nodes that are not objects, folders without children, odd keys and legacy array entries: kept as they are", () => {
        const doc: any = {
            version: 2,
            bookmarks: [null, 7, "x", { id: "f", type: "folder", name: "F" }, { id: "f2", type: "folder", children: [null, { id: "i", type: "item", libraryID: 6, itemKey: "K" }] }],
            readerBookmarks: {
                "nocolon": { local: [], global: [] },
                "abc:KEY": { local: [], global: [] },
                "5:": { local: [], global: [] },
                "6:ARRAY": [{ id: "a", type: "item", libraryID: 5, itemKey: "K" }],
                "5:NULLV": null,
            },
            readerBmSort: { "x": "not an object", "5:S": { local: "label:asc" } },
        };
        const st = wvBmGkDecode(doc, A);
        expect(doc.bookmarks.slice(0, 4)).to.deep.equal([null, 7, "x", { id: "f", type: "folder", name: "F" }]);
        expect(doc.bookmarks[4].children[1]).to.include({ libraryID: 6, groupID: GB });
        expect(Object.keys(doc.readerBookmarks).sort()).to.deep.equal(["5:", "5:NULLV", "6:ARRAY", "abc:KEY", "nocolon"]);
        expect(doc.readerBookmarks["6:ARRAY"][0]).to.include({ libraryID: 5, groupID: GA });
        expect(doc.readerBmSort.x).to.equal("not an object");
        expect(st.stamped).to.be.greaterThan(0);
        const out: any = wvBmGkEncode(doc, A);
        expect(Object.keys(out.readerBookmarks).sort()).to.deep.equal(Object.keys(doc.readerBookmarks).sort());
        expect(out.bookmarks.slice(0, 3)).to.deep.equal([null, 7, "x"]);
    });

    it("an entry moved onto the key of an old list, or of a null, in either order: nothing is lost", () => {
        const page = (id: string) => ({ id, type: "page", label: id });
        const keyed = { groupID: GA, local: [page("a1")], global: [] };
        const list = [page("b1"), { id: "b2", type: "item", libraryID: 9, itemKey: "K" }, { id: "b3", type: "text", label: "q", srcLibraryID: 9, srcItemKey: "PDFBBBBB" }];
        for (const first of ["keyed", "list"]) {
            const e: Array<[string, unknown]> = [["5:PDFAAAAA", clone(keyed)], ["9:PDFAAAAA", clone(list)]];
            const doc: any = { version: 2, bookmarks: [], readerBookmarks: Object.fromEntries(first === "keyed" ? e : e.reverse()) };
            const st = wvBmGkDecode(doc, B);
            expect(st.merged, first).to.equal(1);
            expect(Object.keys(doc.readerBookmarks), first).to.deep.equal(["9:PDFAAAAA"]);
            const v = doc.readerBookmarks["9:PDFAAAAA"];
            expect([v.groupID, v.local.map((n: any) => n.id).sort(), v.global.map((n: any) => n.id)], first).to.deep.equal([GA, ["a1", "b1"], ["b2", "b3"]]);
            expect((clone(wvBmGkEncode(doc, B)) as any).readerBookmarks["9:PDFAAAAA"].groupID, first).to.equal(GA);
            const n: Array<[string, unknown]> = [["5:PDFAAAAA", clone(keyed)], ["9:PDFAAAAA", null]];
            const odd: any = { version: 2, bookmarks: [], readerBookmarks: Object.fromEntries(first === "keyed" ? n : n.reverse()) };
            wvBmGkDecode(odd, B);
            expect(wvBmGkIds(odd), first + ", a null").to.deep.equal(["doc/a1"]);
            expect(Object.keys(odd.readerBookmarks), first + ", a null").to.deep.equal(["9:PDFAAAAA"]);
        }
    });

    it("the same folder in two entries of one document: the bookmarks of both, whichever comes first", () => {
        const page = (id: string) => ({ id, type: "page", label: id });
        const folder = (id: string, children: unknown[]) => ({ id, type: "folder", name: id, expanded: true, children });
        const moved = { groupID: GA, local: [folder("F", [page("x"), page("both"), folder("G", [page("x2")])])], global: [folder("H", [page("x3")])] };
        const own = { local: [folder("F", [page("both"), page("y"), folder("G", [page("y2")])]), page("z")], global: [folder("H", [page("y3")])] };
        const all = ["F", "G", "H", "both", "x", "x2", "x3", "y", "y2", "y3", "z"].map((id) => "doc/" + id);
        for (const first of ["moved", "own"]) {
            const e: Array<[string, unknown]> = [["5:PDFAAAAA", clone(moved)], ["9:PDFAAAAA", clone(own)]];
            const doc: any = { version: 2, bookmarks: [], readerBookmarks: Object.fromEntries(first === "moved" ? e : e.reverse()) };
            wvBmGkDecode(doc, B);
            expect(Object.keys(doc.readerBookmarks), first).to.deep.equal(["9:PDFAAAAA"]);
            expect(wvBmGkIds(doc), first).to.deep.equal(all);
        }
        // The same at a write: one waiting for its group, one made since (encodeMap).
        const doc: any = { version: 2, bookmarks: [], readerBookmarks: {
            ["-" + GA + ":PDFAAAAA"]: { ...clone(moved), wvKeyHint: 9 }, "9:PDFAAAAA": clone(own) } };
        const held = clone(doc);
        expect(wvBmGkIds(wvBmGkEncode(doc, B)), "written").to.deep.equal(all);
        expect(doc, "the memory is as it was").to.deep.equal(held);
    });

    it("a bookmark or a folder at another place in each of two entries of one document: there once, and nothing lost", () => {
        const page = (id: string) => ({ id, type: "page", label: id });
        const folder = (id: string, children: unknown[]) => ({ id, type: "folder", name: id, expanded: true, children });
        const moved = { groupID: GA, local: [folder("F", [page("p"), page("x")]), page("q"), folder("G", [])], global: [page("s")] };
        const own = { local: [page("p"), folder("F", [page("q"), folder("G", [page("y")])]), page("s"), page("z")], global: [folder("H", [page("x"), page("w")])] };
        const all = ["F", "G", "H", "p", "q", "s", "w", "x", "y", "z"].map((id) => "doc/" + id);
        for (const first of ["moved", "own"]) {
            const e: Array<[string, unknown]> = [["5:PDFAAAAA", clone(moved)], ["9:PDFAAAAA", clone(own)]];
            const doc: any = { version: 2, bookmarks: [], readerBookmarks: Object.fromEntries(first === "moved" ? e : e.reverse()) };
            wvBmGkDecode(doc, B);
            expect(wvBmGkIds(doc), first).to.deep.equal(all);
        }
        const doc: any = { version: 2, bookmarks: [], readerBookmarks: {
            ["-" + GA + ":PDFAAAAA"]: { ...clone(moved), wvKeyHint: 9 }, "9:PDFAAAAA": clone(own) } };
        const held = clone(doc);
        expect(wvBmGkIds(wvBmGkEncode(doc, B)), "written").to.deep.equal(all);
        expect(doc, "the memory is as it was").to.deep.equal(held);
    });

    it("two entries of one document, one with a very deep folder chain: joined without an overflow, nothing lost", () => {
        let node: any = { id: "leaf", type: "page", label: "leaf" };
        for (let i = 0; i < 200; i++) node = { id: "f" + i, type: "folder", name: "f", children: [node] };
        for (const first of ["5:PDFAAAAA", "9:PDFAAAAA"]) {
            const other = first === "5:PDFAAAAA" ? "9:PDFAAAAA" : "5:PDFAAAAA";
            const doc: any = { version: 2, bookmarks: [], readerBookmarks: {
                [first]: { groupID: GA, local: [clone(node)], global: [] }, [other]: { groupID: GA, local: [{ id: "n", type: "page", label: "n" }], global: [] } } };
            wvBmGkDecode(doc, B);
            const v = doc.readerBookmarks["9:PDFAAAAA"];
            let n = v.local.find((x: any) => x.type === "folder");
            while (n.children) n = n.children[0];
            expect([n.id, v.local.length], first).to.deep.equal(["leaf", 2]);
        }
    });

    it("not a document at all: nothing happens, nothing throws", () => {
        for (const d of [null, undefined, 3, "x", [], { bookmarks: "no" }]) {
            expect(() => wvBmGkDecode(d, A)).to.not.throw();
            expect(() => wvBmGkEncode(d, A)).to.not.throw();
        }
    });

    it("a resolver that throws (Zotero's caches not ready) never loses a record", () => {
        const bad: WvBmGkResolver = { groupOf: () => { throw new Error("cache"); }, libraryOf: () => { throw new Error("cache"); } };
        const doc = clone(legacyA());
        expect(() => wvBmGkDecode(doc, bad)).to.not.throw();
        expect(wvBmGkIds(doc)).to.deep.equal(wvBmGkIds(legacyA()));
        expect(() => wvBmGkEncode(doc, bad)).to.not.throw();
        expect(wvBmGkIds(wvBmGkEncode(doc, bad))).to.deep.equal(wvBmGkIds(legacyA()));
    });

    it("a very deep folder chain does not overflow", () => {
        let node: any = { id: "leaf", type: "item", libraryID: 5, itemKey: "K" };
        for (let i = 0; i < 200; i++) node = { id: "f" + i, type: "folder", children: [node] };
        const doc: any = { version: 2, bookmarks: [node] };
        expect(() => wvBmGkDecode(doc, A)).to.not.throw();
        expect(() => wvBmGkEncode(doc, A)).to.not.throw();
    });
    it("odd reader entries: their values too are written as they are, the records inside keyed", () => {
        const rec = (id: string) => ({ id, type: "item", libraryID: 5, itemKey: "K" });
        const doc: any = { version: 2, bookmarks: [], readerBookmarks: {
            "nocolon": { local: [rec("n")], global: [] }, "5:": { local: [], global: [] }, "6:ARRAY": [rec("a")], "5:NULLV": null,
        } };
        wvBmGkDecode(doc, A);
        expect(clone(wvBmGkEncode(doc, A)).readerBookmarks).to.deep.equal({
            "nocolon": { local: [{ ...rec("n"), groupID: GA }], global: [] }, "5:": { local: [], global: [] },
            "6:ARRAY": [{ ...rec("a"), groupID: GA }], "5:NULLV": null,
        });
    });
    it("the stamp: odd nodes and entries are passed over, the others get their group ID", () => {
        for (const d of [null, undefined, 3, "x", []]) expect(() => wvBmGkStamp(d, A)).to.not.throw();
        const doc: any = {
            version: 2, bookmarks: [null, 7, { id: "i", type: "item", libraryID: 6, itemKey: "K" }],
            readerBookmarks: { "nocolon": { local: [], global: [] }, "5:NULLV": null,
                "6:ARRAY": [{ id: "a", type: "item", libraryID: 5, itemKey: "K" }], "5:PDFAAAAA": { local: [], global: [] } },
        };
        expect(() => wvBmGkStamp(doc, A)).to.not.throw();
        expect(doc.bookmarks[2].groupID).to.equal(GB);
        expect(doc.readerBookmarks["6:ARRAY"][0].groupID).to.equal(GA);
        expect(doc.readerBookmarks["5:PDFAAAAA"].groupID).to.equal(GA);
    });
    it("the ids: folders, both sections and array entries included, odd nodes passed over", () => {
        const doc = {
            bookmarks: [null, { id: "a", type: "item" }, { id: "f", type: "folder", children: [{ id: "b", type: "item" }] }, { id: 7, type: "item" }],
            readerBookmarks: { "5:X": { local: [{ id: "c" }], global: [{ id: "d" }] }, "6:Y": [{ id: "e" }] },
        };
        expect(wvBmGkIds(doc)).to.deep.equal(["doc/c", "doc/d", "doc/e", "lib/7", "lib/a", "lib/b", "lib/f"]);
        expect(wvBmGkIds({ bookmarks: [{ id: "a" }] })).to.deep.equal(["lib/a"]);
        expect(wvBmGkIds(null)).to.deep.equal([]);
    });
    it("folders deeper than 64 are left as they are", () => {
        let node: any = { id: "leaf", type: "item", libraryID: 5, itemKey: "K" };
        for (let i = 0; i < 200; i++) node = { id: "f" + i, type: "folder", children: [node] };
        const doc: any = { version: 2, bookmarks: [node] };
        const leaf = (d: any) => { let n = d.bookmarks[0]; while (n.children) n = n.children[0]; return n; };
        wvBmGkDecode(doc, A);
        wvBmGkStamp(doc, A);
        expect(leaf(doc)).to.not.have.property("groupID");
        expect(leaf(wvBmGkEncode(doc, A))).to.not.have.property("groupID");
        expect(wvBmGkIds(doc)).to.have.length(65);
    });
    it("a library number that is a text is never looked up, whatever the resolver would answer", () => {
        const byKey: Record<string, number> = { 5: GA };
        const loose: WvBmGkResolver = { groupOf: (lib) => byKey[lib] ?? null, libraryOf: (gid) => (gid === GA ? 5 : null) };
        const rec = { id: "d", type: "item", libraryID: "5", itemKey: "K", label: "l" };
        const doc: any = { version: 2, bookmarks: [clone(rec)] };
        wvBmGkDecode(doc, loose);
        expect(doc.bookmarks[0]).to.deep.equal(rec);
        wvBmGkStamp(doc, loose);
        expect(doc.bookmarks[0]).to.deep.equal(rec);
        expect((wvBmGkEncode(doc, loose) as any).bookmarks[0]).to.deep.equal(rec);
    });
});
