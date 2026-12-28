// Node-tier unit tests for src/lib/rel-store.ts: relations.json's document --
// read, normalised, changed, handed back (plan
// work/typed-relations-plan-phase01-2026-12-08.md §4.1-4.2, §5.4, §11).
import { expect } from "chai";
import {
    WV_TR_VERSION, WvTrEnd, WvTrStore, wvTrEmptyStore, wvTrNewId, wvTrParseEnd, wvTrEndId, wvTrRecordKey,
    wvTrParseStore, wvTrStoreFromRead, wvTrToDoc, wvTrUsable, wvTrFind, wvTrBetween, wvTrEdges, wvTrAdd,
    wvTrSetStatus, wvTrRemove, wvTrRemoveType,
} from "../../src/lib/rel-store";

const T0 = Date.UTC(2026, 11, 9, 10, 12, 0);
/** A repeatable random: 0, 0.1, 0.2, ... */
const seq = () => { let i = 0; return () => ((i++ % 10) / 10); };
const clock = (ms = T0) => ({ nowMs: ms, rand: seq() });
const item = (key: string, lib = "u"): WvTrEnd => ({ kind: "item", lib, key });
const person = (id: string): WvTrEnd => ({ kind: "person", id });
const CH = item("ABCD2345"), BOOK = item("WXYZ6789"), CH2 = item("EFGH2345");

/** The plan's example file (§4.2). */
const PLAN_DOC = {
    v: 1,
    entities: {},
    relations: [
        {
            id: "r3k9x2a7f", type: "partOf",
            from: { kind: "item", lib: "u", key: "ABCD2345" }, to: { kind: "item", lib: "u", key: "WXYZ6789" },
            status: "chosen", source: "me", created: "2026-12-09T10:12:00Z", modified: "2026-12-09T10:12:00Z",
        },
        {
            id: "r3k9x2b1q", type: "partOf",
            from: { kind: "item", lib: "g1234567", key: "EFGH2345" }, to: { kind: "item", lib: "g1234567", key: "JKLM6789" },
            status: "rejected", source: "inferred", created: "2026-12-09T10:15:00Z", modified: "2026-12-09T10:15:00Z",
        },
    ],
};

describe("lib/rel-store — ends and ids", () => {
    it("an id is r + base-36 time + 4 base-36 characters, stable for a given clock", () => {
        const id = wvTrNewId(T0, seq());
        expect(id).to.match(/^r[0-9a-z]+$/);
        // rand 0, 0.1, 0.2, 0.3 -> floor(x * 36) = 0, 3, 7, 10 -> "0", "3", "7", "a"
        expect(id).to.equal("r" + T0.toString(36) + "037a");
        expect(wvTrNewId(T0, () => 0.9999999)).to.equal("r" + T0.toString(36) + "zzzz");
    });
    it("reads an item end by library name and key, never a local id", () => {
        expect(wvTrParseEnd({ kind: "item", lib: "u", key: "ABCD2345" })).to.deep.equal({ kind: "item", lib: "u", key: "ABCD2345" });
        expect(wvTrParseEnd({ kind: "item", lib: "g12", key: "ABCD2345" })).to.not.equal(null);
        expect(wvTrParseEnd({ kind: "item", lib: 1, key: "ABCD2345" })).to.equal(null);
        expect(wvTrParseEnd({ kind: "item", lib: "u", key: "../x" })).to.equal(null);
        expect(wvTrParseEnd({ kind: "item", lib: "g0", key: "ABCD2345" })).to.equal(null);
    });
    it("reads the graph's other kinds; an unknown kind is none", () => {
        expect(wvTrParseEnd({ kind: "person", id: "p1x2" })).to.deep.equal({ kind: "person", id: "p1x2" });
        expect(wvTrParseEnd({ kind: "org", id: "o12", ror: " 05f82e368 " })).to.deep.equal({ kind: "org", id: "o12", ror: "05f82e368" });
        expect(wvTrParseEnd({ kind: "org", id: "o12", ror: "" })).to.deep.equal({ kind: "org", id: "o12" });
        expect(wvTrParseEnd({ kind: "work", id: "w9" })).to.not.equal(null);
        expect(wvTrParseEnd({ kind: "person", id: "x1" })).to.equal(null);
        expect(wvTrParseEnd({ kind: "event", id: "e1" })).to.equal(null);
        expect(wvTrParseEnd(null)).to.equal(null);
    });
    it("keeps an end's fields this build does not know", () => {
        expect(wvTrParseEnd({ kind: "item", lib: "u", key: "ABCD2345", title: "x" })).to.deep.include({ title: "x" });
    });
    it("end ids and record identity; a symmetric record's identity ignores direction", () => {
        expect(wvTrEndId(item("ABCD2345", "g12"))).to.equal("item:g12:ABCD2345");
        expect(wvTrEndId(person("p1"))).to.equal("person:p1");
        const a = person("pa"), b = person("pb");
        expect(wvTrRecordKey({ type: "colleague", from: a, to: b })).to.equal(wvTrRecordKey({ type: "colleague", from: b, to: a }));
        expect(wvTrRecordKey({ type: "advisorOf", from: a, to: b })).to.not.equal(wvTrRecordKey({ type: "advisorOf", from: b, to: a }));
    });
});

describe("lib/rel-store — reading a file", () => {
    it("reads the plan's example and writes it back unchanged", () => {
        const p = wvTrParseStore(PLAN_DOC, clock())!;
        expect(p.newer).to.equal(false);
        expect(p.store.relations).to.have.length(2);
        expect(p.store.relations.every(wvTrUsable)).to.equal(true);
        expect(wvTrToDoc(p.store)).to.deep.equal(PLAN_DOC);
    });
    it("fills missing fields: id, dates, status chosen, source me, v 1", () => {
        const p = wvTrParseStore({ relations: [{ type: "partOf", from: CH, to: BOOK }] }, clock())!;
        const r = p.store.relations[0];
        expect(p.store.v).to.equal(1);
        expect(r.id).to.match(/^r[0-9a-z]+$/);
        expect(r.status).to.equal("chosen");
        expect(r.source).to.equal("me");
        expect(r.created).to.equal("2026-12-09T10:12:00.000Z");
        expect(r.modified).to.equal(r.created);
    });
    it("keeps fields it does not know: top-level, per record, per end", () => {
        const doc = {
            v: 1, entities: { w1: { doi: "10.1/x" } }, later: { a: 1 },
            relations: [{ ...PLAN_DOC.relations[0], weight: 0.5, from: { ...PLAN_DOC.relations[0].from, extra: true } }],
        };
        const out = wvTrToDoc(wvTrParseStore(doc, clock())!.store);
        expect(out).to.deep.equal(doc);
        expect(Object.keys(out)).to.deep.equal(["v", "entities", "relations", "later"]);
    });
    it("writes back a record it cannot read, as it was, after the others", () => {
        const odd = { id: "rx", type: "memberOf", from: { kind: "event", id: "e1" }, to: CH };
        const p = wvTrParseStore({ v: 1, relations: [odd, PLAN_DOC.relations[0], "junk"] }, clock())!;
        expect(p.store.relations).to.have.length(1);
        expect(p.store.unread).to.deep.equal([odd, "junk"]);
        expect((wvTrToDoc(p.store).relations as unknown[]).slice(1)).to.deep.equal([odd, "junk"]);
    });
    it("keeps a record of a newer build's type or status, unused", () => {
        const p = wvTrParseStore({ relations: [
            { id: "r1", type: "versionOf", from: CH, to: BOOK },
            { id: "r2", type: "partOf", from: CH, to: BOOK, status: "suggested" },
        ] }, clock())!;
        expect(p.store.relations.map((r) => r.id)).to.deep.equal(["r1", "r2"]);
        expect(p.store.relations.map(wvTrUsable)).to.deep.equal([false, false]);
        expect(wvTrEdges(p.store)).to.deep.equal([]);
    });
    it("turns a hand-written inverse round: hasPart is stored as partOf", () => {
        const p = wvTrParseStore({ relations: [{ id: "r1", type: "hasPart", from: BOOK, to: CH }] }, clock())!;
        const r = p.store.relations[0];
        expect(r.type).to.equal("partOf");
        expect(wvTrEndId(r.from)).to.equal(wvTrEndId(CH));
        expect(wvTrEndId(r.to)).to.equal(wvTrEndId(BOOK));
    });
    it("a duplicate id given to another relation gets a new id; ids stay unique", () => {
        const p = wvTrParseStore({ relations: [
            { id: "r1", type: "partOf", from: CH, to: BOOK },
            { id: "r1", type: "partOf", from: CH2, to: BOOK },
            { type: "related", from: CH, to: CH2 },
        ] }, clock())!;
        const ids = p.store.relations.map((r) => r.id);
        expect(ids[0]).to.equal("r1");
        expect(ids[1]).to.not.equal("r1");
        expect(new Set(ids).size).to.equal(3);
    });
    it("two records of one relation become one, the later modified kept under the first id", () => {
        const p = wvTrParseStore({ relations: [
            { id: "r1", type: "partOf", from: CH, to: BOOK, status: "confirmed", modified: "2026-12-09T10:00:00Z" },
            { id: "r2", type: "partOf", from: CH, to: BOOK, status: "rejected", modified: "2026-12-09T11:00:00Z" },
            { id: "r3", type: "colleague", from: person("pa"), to: person("pb"), modified: "2026-12-09T09:00:00Z" },
            { id: "r4", type: "colleague", from: person("pb"), to: person("pa"), modified: "2026-12-09T08:00:00Z" },
        ] }, clock())!;
        expect(p.store.relations.map((r) => [r.id, r.status])).to.deep.equal([["r1", "rejected"], ["r3", "chosen"]]);
    });
    it("a higher v is flagged newer, read for display, and read-only", () => {
        const doc = { ...PLAN_DOC, v: WV_TR_VERSION + 1 };
        const p = wvTrParseStore(doc, clock())!;
        expect(p.newer).to.equal(true);
        expect(p.store.relations).to.have.length(2);
        const r = wvTrStoreFromRead({ status: "ok", doc }, clock());
        expect(r).to.deep.include({ readOnly: true, newer: true });
        expect(r.store.relations).to.have.length(2);
    });
    it("a document that is not a store is refused (the file is kept)", () => {
        for (const d of [null, [], "x", 3, { relations: {} }, { relations: [], entities: [] }]) {
            expect(wvTrParseStore(d, clock()), JSON.stringify(d)).to.equal(null);
        }
        expect(wvTrParseStore({}, clock())!.store.relations).to.deep.equal([]);
    });
    it("a read result: missing or moved aside starts fresh; io-error, a stuck corrupt file or a foreign doc is read-only", () => {
        expect(wvTrStoreFromRead({ status: "missing" }, clock())).to.deep.include({ readOnly: false, newer: false });
        expect(wvTrStoreFromRead({ status: "parse-error", movedTo: "x.corrupt-1" }, clock()).readOnly).to.equal(false);
        expect(wvTrStoreFromRead({ status: "parse-error" }, clock()).readOnly).to.equal(true);
        expect(wvTrStoreFromRead({ status: "io-error" }, clock()).readOnly).to.equal(true);
        expect(wvTrStoreFromRead({ status: "ok", doc: [1] }, clock()).readOnly).to.equal(true);
        expect(wvTrStoreFromRead({ status: "ok", doc: PLAN_DOC }, clock())).to.deep.include({ readOnly: false });
    });
    it("two records of one relation: an earlier or equal modified changes nothing", () => {
        for (const later of ["2026-12-09T09:00:00Z", "2026-12-09T10:00:00Z"]) {
            const p = wvTrParseStore({ relations: [
                { id: "r1", type: "partOf", from: CH, to: BOOK, status: "confirmed", modified: "2026-12-09T10:00:00Z" },
                { id: "r2", type: "partOf", from: CH, to: BOOK, status: "rejected", modified: later },
            ] }, clock())!;
            expect(p.store.relations.map((r) => [r.id, r.status]), later).to.deep.equal([["r1", "confirmed"]]);
        }
    });
    it("a record of the wrong kinds, or from an end to itself, is kept and unused", () => {
        const p = wvTrParseStore({ relations: [
            { id: "r1", type: "partOf", from: person("pa"), to: BOOK }, { id: "r2", type: "partOf", from: CH, to: CH },
        ] }, clock())!;
        expect(p.store.relations.map(wvTrUsable)).to.deep.equal([false, false]);
    });
    it("role, years and note trimmed, empty ones left out; v 0 is version 1", () => {
        const p = wvTrParseStore({ v: 0, relations: [
            { id: "r1", type: "advisorOf", from: person("pa"), to: person("pb"), role: "", years: " 2010–2014 ", note: "  " },
        ] }, clock())!;
        expect(p.store.v).to.equal(1);
        expect(p.store.relations[0].years).to.equal("2010–2014");
        expect(p.store.relations[0]).to.not.have.any.keys("role", "note");
    });
    it("a new id never takes one that a later record has", () => {
        const id = wvTrNewId(T0, seq());
        const p = wvTrParseStore({ relations: [{ type: "partOf", from: CH, to: BOOK }, { id, type: "partOf", from: CH2, to: BOOK }] }, clock())!;
        expect(p.store.relations[1].id).to.equal(id);
        expect(p.store.relations[0].id).to.not.equal(id);
    });
});

describe("lib/rel-store — changes", () => {
    let s: WvTrStore;
    beforeEach(() => { s = wvTrEmptyStore(); });

    it("add stores the canonical direction; Contains is stored as Part of", () => {
        const r = wvTrAdd(s, { type: "hasPart", from: BOOK, to: CH }, clock());
        expect(r.ok).to.equal(true);
        const rec = s.relations[0];
        expect(rec.type).to.equal("partOf");
        expect(wvTrEndId(rec.from)).to.equal(wvTrEndId(CH));
        expect(rec).to.deep.include({ status: "chosen", source: "me", created: "2026-12-09T10:12:00.000Z" });
    });
    it("add twice is one record: the second updates status, source and modified", () => {
        wvTrAdd(s, { type: "partOf", from: CH, to: BOOK, status: "rejected", source: "inferred" }, clock());
        const r = wvTrAdd(s, { type: "partOf", from: CH, to: BOOK, status: "confirmed" }, clock(T0 + 60000));
        expect(r).to.deep.include({ ok: true, added: false });
        expect(s.relations).to.have.length(1);
        expect(s.relations[0]).to.deep.include({ status: "confirmed", source: "inferred", created: "2026-12-09T10:12:00.000Z", modified: "2026-12-09T10:13:00.000Z" });
    });
    it("refuses an unknown type, a bad end, kinds the type does not take, an end to itself, a foreign role", () => {
        expect(wvTrAdd(s, { type: "cites", from: CH, to: BOOK }, clock())).to.deep.equal({ ok: false, reason: "unknown-type" });
        expect(wvTrAdd(s, { type: "partOf", from: item("../x"), to: BOOK }, clock())).to.deep.equal({ ok: false, reason: "bad-end" });
        expect(wvTrAdd(s, { type: "partOf", from: person("p1"), to: BOOK }, clock())).to.deep.equal({ ok: false, reason: "kinds" });
        expect(wvTrAdd(s, { type: "related", from: person("p1"), to: BOOK }, clock())).to.deep.equal({ ok: false, reason: "kinds" });
        expect(wvTrAdd(s, { type: "partOf", from: CH, to: item("ABCD2345") }, clock())).to.deep.equal({ ok: false, reason: "self" });
        expect(wvTrAdd(s, { type: "partOf", from: CH, to: BOOK, role: "co" }, clock())).to.deep.equal({ ok: false, reason: "role" });
        expect(wvTrAdd(s, { type: "advisorOf", from: person("pa"), to: person("pb"), role: "co", years: "2010–2014" }, clock()).ok).to.equal(true);
        expect(s.relations[0]).to.deep.include({ role: "co", years: "2010–2014" });
        expect(s.relations).to.have.length(1);
    });
    it("the same key in two libraries is two different items", () => {
        expect(wvTrAdd(s, { type: "partOf", from: item("ABCD2345", "g1"), to: item("ABCD2345", "g2") }, clock()).ok).to.equal(true);
    });
    it("refuses a cycle; a rejected record never closes one and is no edge", () => {
        const A = item("AAAA2222"), B = item("BBBB2222"), C = item("CCCC2222");
        wvTrAdd(s, { type: "partOf", from: A, to: B }, clock());
        wvTrAdd(s, { type: "partOf", from: B, to: C }, clock());
        expect(wvTrAdd(s, { type: "partOf", from: C, to: A }, clock())).to.deep.equal({ ok: false, reason: "cycle" });
        expect(wvTrAdd(s, { type: "hasPart", from: A, to: C }, clock())).to.deep.equal({ ok: false, reason: "cycle" });
        const rej = wvTrAdd(s, { type: "partOf", from: C, to: A, status: "rejected", source: "inferred" }, clock());
        expect(rej.ok).to.equal(true);
        expect(wvTrEdges(s, "partOf")).to.have.length(2);
        // Confirming that rejection would close the cycle: refused.
        expect(wvTrSetStatus(s, (rej as { record: { id: string } }).record.id, "confirmed", clock())).to.equal(null);
        expect(s.relations[2].status).to.equal("rejected");
    });
    it("ids are unique across adds, even with a constant random", () => {
        const c = { nowMs: T0, rand: () => 0 };
        for (let i = 0; i < 30; i++) wvTrAdd(s, { type: "related", from: item("K" + i + "AAAAAA"), to: BOOK }, c);
        expect(new Set(s.relations.map((r) => r.id)).size).to.equal(30);
    });
    it("setStatus: Confirm / Reject an inferred record; unknown id gives null", () => {
        const r = wvTrAdd(s, { type: "partOf", from: CH, to: BOOK, status: "confirmed", source: "inferred" }, clock()) as { record: { id: string } };
        expect(wvTrSetStatus(s, r.record.id, "rejected", clock(T0 + 1000))).to.deep.include({ status: "rejected", modified: "2026-12-09T10:12:01.000Z" });
        expect(wvTrSetStatus(s, "nope", "chosen", clock())).to.equal(null);
    });
    it("find and between see both directions; removeType keeps a rejection", () => {
        wvTrAdd(s, { type: "partOf", from: CH, to: BOOK }, clock());
        wvTrAdd(s, { type: "partOf", from: CH2, to: BOOK, status: "rejected", source: "inferred" }, clock());
        wvTrAdd(s, { type: "related", from: CH2, to: CH }, clock());
        expect(wvTrFind(s, BOOK)).to.have.length(2);
        expect(wvTrBetween(s, BOOK, CH)).to.have.length(1);
        expect(wvTrBetween(s, CH, CH2)).to.have.length(1);
        expect(wvTrRemoveType(s, BOOK, CH)).to.have.length(1);
        expect(wvTrRemoveType(s, BOOK, CH2)).to.have.length(0); // the rejection stays
        expect(s.relations.map((r) => r.status)).to.deep.equal(["rejected", "chosen"]);
    });
    // rev-relations 4 (2026-12-23): Set Type / Remove Type act on the type shown, nothing else.
    it("removeType leaves what this build cannot use, and with a type given only that type goes", () => {
        wvTrAdd(s, { type: "partOf", from: CH, to: BOOK }, clock());
        wvTrAdd(s, { type: "related", from: CH, to: BOOK }, clock());
        const base = { from: CH, to: BOOK, source: "me", created: "2030-01-01T00:00:00.000Z", modified: "2030-01-01T00:00:00.000Z" };
        s.relations.push({ ...base, id: "rnew1", type: "aTypeOfALaterBuild", status: "chosen" }, { ...base, id: "rnew2", type: "partOf", from: BOOK, to: CH, status: "aStatusOfALaterBuild" });
        expect(wvTrRemoveType(s, BOOK, CH, "partOf").map((r) => r.type)).to.deep.equal(["partOf"]);
        expect(s.relations.map((r) => r.type + " " + r.status)).to.deep.equal(["related chosen", "aTypeOfALaterBuild chosen", "partOf aStatusOfALaterBuild"]);
        expect(wvTrRemoveType(s, BOOK, CH).map((r) => r.type)).to.deep.equal(["related"]);
        expect(s.relations.map((r) => r.id)).to.deep.equal(["rnew1", "rnew2"]);
    });
    it("remove by id", () => {
        const r = wvTrAdd(s, { type: "partOf", from: CH, to: BOOK }, clock()) as { record: { id: string } };
        expect(wvTrRemove(s, r.record.id)).to.equal(true);
        expect(wvTrRemove(s, r.record.id)).to.equal(false);
        expect(s.relations).to.deep.equal([]);
    });
    it("a store written and read again is the same store", () => {
        wvTrAdd(s, { type: "partOf", from: CH, to: BOOK }, clock());
        wvTrAdd(s, { type: "colleague", from: person("pa"), to: person("pb"), years: "2019–" }, clock());
        const doc = JSON.parse(JSON.stringify(wvTrToDoc(s)));
        expect(wvTrToDoc(wvTrParseStore(doc, clock(T0 + 5000))!.store)).to.deep.equal(doc);
    });
    it("years are kept only on a type that takes them", () => {
        wvTrAdd(s, { type: "partOf", from: CH, to: BOOK, years: "2019" }, clock());
        expect(s.relations[0]).to.not.have.property("years");
    });
    it("a rejected relation can be confirmed again; one of a cycle in the file can be rejected", () => {
        const r = wvTrAdd(s, { type: "partOf", from: CH, to: BOOK, status: "rejected", source: "inferred" }, clock()) as { record: { id: string } };
        expect(wvTrSetStatus(s, r.record.id, "confirmed", clock())).to.deep.include({ status: "confirmed" });
        const p = wvTrParseStore({ relations: [
            { id: "r1", type: "partOf", from: CH, to: BOOK }, { id: "r2", type: "partOf", from: BOOK, to: CH },
        ] }, clock())!;
        expect(wvTrSetStatus(p.store, "r1", "rejected", clock())).to.deep.include({ id: "r1", status: "rejected" });
    });
    it("with two records: found from either end, edges of one type, the right one removed", () => {
        wvTrAdd(s, { type: "partOf", from: CH, to: BOOK }, clock());
        const second = wvTrAdd(s, { type: "related", from: CH2, to: CH }, clock()) as { record: { id: string } };
        expect(wvTrFind(s, CH)).to.have.length(2);
        expect(wvTrBetween(s, CH, BOOK)).to.have.length(1);
        expect(wvTrEdges(s, "partOf")).to.have.length(1);
        expect(wvTrRemove(s, "nope")).to.equal(false);
        expect(wvTrRemove(s, second.record.id)).to.equal(true);
        expect(s.relations.map((r) => r.type)).to.deep.equal(["partOf"]);
    });
    it("added again: role and years kept when not given, changed when given, taken out when empty", () => {
        const base = { type: "advisorOf", from: person("pa"), to: person("pb") };
        wvTrAdd(s, { ...base, role: "co", years: "2010–2014" }, clock());
        wvTrAdd(s, base, clock());
        expect(s.relations[0]).to.deep.include({ role: "co", years: "2010–2014" });
        wvTrAdd(s, { ...base, role: "", years: "2011–2015" }, clock());
        expect(s.relations[0]).to.not.have.property("role");
        expect(s.relations[0].years).to.equal("2011–2015");
        wvTrAdd(s, { ...base, years: "" }, clock());
        expect(s.relations[0]).to.not.have.property("years");
        wvTrAdd(s, { type: "partOf", from: CH, to: BOOK }, clock());
        wvTrAdd(s, { type: "partOf", from: CH, to: BOOK, years: "2019" }, clock());
        expect(s.relations[1]).to.not.have.property("years");
    });
});
