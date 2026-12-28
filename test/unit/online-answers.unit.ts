// What a service answers, before anything is made of it (review of beta.4, 2026-12-27): only a real "not found" is an unknown paper (F1), a
// refusal is judged against the key it was sent with (F5), one answer that cannot be read costs its own source alone (F4) and
// is said (F2), an ORCID answer with no record in it ends no post (F3). Invented names and works only.
import { expect } from "chai";
import { wvL10nStub } from "../../src/lib/l10n";
import { wvReadable } from "../../src/lib/answers";
import { WV_PP_READS } from "../../src/lib/people-answers";
import { wvPpNewRecord, WvPpRecord } from "../../src/lib/people-record";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services", "ChromeUtils"];
const saved: Record<string, any> = {};
const OLD = "OLDKEYOLDKEY11", NEW = "NEWKEYNEWKEY22", ORCID = "0000-0002-1825-0097", OA = "A5000000001";
const http = (status: number, body: any = null) => Object.assign(new Error("HTTP " + status), { status, xmlhttp: { response: body, getResponseHeader: () => null } });
const tick = () => new Promise((r) => setTimeout(r, 5));

describe("what a service answers (online357)", function () {
    this.timeout(30000);
    let people: any, cited: any, keyCheck: any, p: any;
    const prefs = new Map<string, any>();
    const setKey = (service: string, k: string) => { prefs.set("extensions.zotero.weaveroKeys." + service, k); };

    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const set = (k: string, value: unknown) => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        set("PathUtils", { join: (...a: string[]) => a.join("/"), parent: (x: string) => x.slice(0, x.lastIndexOf("/")), filename: (x: string) => x.split("/").pop() });
        set("Components", any); set("ChromeUtils", { importESModule: () => ({}) });
        set("Services", { prefs: { getStringPref: (k: string, d: string) => prefs.get(k) ?? d, setStringPref: (k: string, v: string) => { prefs.set(k, v); } } });
        set("IOUtils", new Proxy({}, { get: (_t, k) => async () => (k === "exists" ? false : undefined) }));
        const shut = async () => { throw new Error("no store here"); };
        set("Zotero", { locale: "en-US", debug: () => {}, logError: () => {}, getString: () => "", getMainWindows: () => [], DataDirectory: { dir: "/data" }, OSKeyStore: { encrypt: shut, decrypt: shut, confirmUnencryptedFallback: () => true },
            Prefs: { get: (k: string) => prefs.get(k), set: (k: string, v: any) => { prefs.set(k, v); } } });
        ({ peopleMethods: people } = await import("../../src/modules/people") as any);
        ({ citedByMethods: cited } = await import("../../src/modules/cited-by") as any);
        ({ keyCheckMethods: keyCheck } = await import("../../src/modules/key-check") as any);
        wvL10nStub((id: string) => id);
    });
    after(() => { wvL10nStub(null); for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    beforeEach(() => {
        prefs.clear();
        class P {}
        for (const m of [people, keyCheck]) Object.defineProperties(P.prototype, m);
        p = new (P as any)();
        p._wvPeopleRenderAll = () => {};
        G.Zotero.Weavero = { plugin: p };
    });

    describe("a paper OpenAlex does not have", () => {
        const item = { id: 41 };
        let c: any, kept: any[];
        const load = async (answer: () => any) => {
            class C {}
            Object.defineProperties(C.prototype, cited);
            c = new (C as any)(); kept = [];
            Object.assign(c, { _wvCbOnlineDoi: () => "10.5555/wv-one", _wvCbKeptLook: () => null, _wvCbSecRefreshAll: () => {}, _wvCbRelText: async () => {}, _wvCbKeep: (st: any) => { kept.push({ unknown: st.unknown }); }, _wvCbOaGet: async () => answer() });
            c._wvCbOnlineForget(item.id);
            const ok = await c._wvCbOnlineLoad(item);
            return { ok, st: c._wvCbOnlineOf(item) };
        };
        it("its 404 says so, and is kept", async () => {
            const { ok, st } = await load(() => { throw http(404); });
            expect([ok, st.unknown, st.failed, kept]).to.deep.equal([false, true, true, [{ unknown: true }]]);
        });
        it("an answer that is no work is a failure: not said unknown, not kept", async () => {
            for (const bad of [null, {}, "<html>Sign in</html>", { error: "x" }, []]) {
                const { ok, st } = await load(() => bad);
                expect([ok, st.unknown, st.failed, kept], JSON.stringify(bad)).to.deep.equal([false, false, true, []]);
            }
        });
    });

    describe("a refusal and the key it was sent with", () => {
        const URL_OA = "https://api.openalex.org/works?filter=cites:W1";
        /** One request sent with `sent`; `now` in Settings when the answer comes. */
        const oa = async (sent: string, now: string, failure: any) => {
            const auth: string[] = [];
            let answer: (e: any) => void = () => {};
            setKey("openalex", sent);
            G.Zotero.HTTP = { request: (_m: string, _u: string, o: any) => { auth.push(o.headers.Authorization || ""); return auth.length > 1 ? Promise.resolve({ status: 200, response: { results: [] } }) : new Promise((_r, no) => { answer = no; }); } };
            const asked = p._wvOaGet(URL_OA).then(() => null, (e: any) => e);
            for (let i = 0; i < 50 && !auth.length; i++) await tick();
            setKey("openalex", now);
            answer(failure);
            const e = await asked;
            return { e, auth, next: await p._wvOaGet(URL_OA).then(() => "answered", (x: any) => "refused: " + x.message) };
        };
        it("the old key refused while a new one is typed: nothing is said of the new one, which is asked with", async () => {
            const r = await oa(OLD, NEW, http(401, { error: "Invalid or missing API key" }));
            expect([r.e.status, p._wvKeyLast("openalex"), p._wvOaHoldNow(), r.next, r.auth]).to.deep.equal([401, null, null, "answered", ["Bearer " + OLD, "Bearer " + NEW]]);
            expect(r.e.wvOa, "no words about the key in Settings now").to.equal(undefined);
        });
        it("the shared limit reached without a key, one typed meanwhile: it is asked with", async () => {
            const r = await oa("", NEW, http(429, { reason: "daily_budget" }));
            expect([p._wvOaHoldNow(), r.next, r.auth]).to.deep.equal([null, "answered", ["", "Bearer " + NEW]]);
        });
        it("the key in Settings refused: noted, and nothing more is asked with it", async () => {
            const r = await oa(OLD, OLD, http(401, { error: "Invalid or missing API key" }));
            expect([p._wvKeyLast("openalex").state, p._wvOaHoldNow().kind, r.next, r.auth.length, r.e.wvOa]).to.deep.equal(["refused", "key", "refused: OpenAlex key", 1, "key"]);
        });

        const s2 = async (sent: string, now: string, failure: any) => {
            const rec = wvPpNewRecord("p1", "Thoranel", "Mette-Jane");
            p._wvPeopleDB = { people: [rec] };
            p._wvPeopleCacheRead = async () => ({ v: 1, works: [{ id: "W1", doi: "10.5555/wv-one", title: "An invented work" }] });
            p._wvPeopleCacheWrite = async () => {};
            let n = 0, answer: (e: any) => void = () => {};
            setKey("semanticScholar", sent);
            G.Zotero.HTTP = { request: () => { n++; return new Promise((_r, no) => { answer = no; }); } };
            const asked = p._wvPeopleS2Fetch("p1");
            for (let i = 0; i < 400 && !n; i++) await tick();
            setKey("semanticScholar", now);
            answer(failure);
            return asked;
        };
        it("Semantic Scholar: the old key refused says nothing of the new one", async () => {
            const r = await s2(OLD, NEW, http(403, { message: "Forbidden" }));
            expect([r.ok, r.why, p._wvKeyLast("s2")]).to.deep.equal([false, "error", null]);
        });
        it("Semantic Scholar: the key in Settings refused is noted", async () => {
            const r = await s2(OLD, OLD, http(403, { message: "Forbidden" }));
            expect([r.why, p._wvKeyLast("s2").state]).to.deep.equal(["key", "refused"]);
        });
    });

    it("Crossref's wait is a day at the most, whatever it asks for (F6)", async () => {
        const { wvCrGate, wvCrSaid } = await import("../../src/lib/crossref-gate"), DAY = 86400000;
        const said = (v: string) => wvCrSaid(Object.assign(new Error("HTTP 429"), { status: 429, xmlhttp: { getResponseHeader: () => v } }), 1000).after;
        expect(["31536000", "9".repeat(400), "Fri, 01 Jan 2100 00:00:00 GMT", "120"].map(said)).to.deep.equal([DAY, DAY, DAY, 120000]);
        const gate = wvCrGate({ now: () => 1000, after: () => () => {} });
        gate.hold(Infinity);
        expect(gate.held()).to.equal(1000 + DAY);
    });

    it("the lists of a collection wait for a paper that is being asked for elsewhere, and take its answer (F7)", async () => {
        const { setListsMethods } = await import("../../src/modules/set-lists") as any;
        class L {}
        Object.defineProperties(L.prototype, setListsMethods);
        const l = new (L as any)(), st: any = { calc: { dois: [51], citers: {}, online: new Map() }, box: { ownerDocument: { defaultView: null } }, said: "" };
        const on: any = { state: "busy", failed: false };
        let asked = 0; const taken: any[] = [];
        G.Zotero.Items = { get: (id: number) => ({ id }) };
        Object.assign(l, { _wvSlToAsk: () => [0], _wvSlDrawKind: () => {}, _wvSlMerge: async () => true, _wvSlSoon: () => {}, _wvSlTake: async (_c: any, i: number, a: any) => { taken.push([i, a]); return true; },
            _wvCbOnlineLoad: async () => { asked++; return false; }, _wvCbOnlineState: () => on, _wvCbKeptOf: async () => (on.state === "busy" ? null : { works: [] }) });
        setTimeout(() => { on.state = "done"; }, 300);
        await l._wvSlAsk(st);
        expect([taken, st.said, asked]).to.deep.equal([[[0, { works: [] }]], "", 0]);
    });

    it("similar papers: an answer that is no work is a failure, not \"none\" (F8)", async () => {
        const { wvSiAskIds } = await import("../../src/lib/similar");
        for (const bad of [null, {}, "<html>", { error: "x" }]) {
            let why = "";
            await wvSiAskIds(async () => bad, "10.5555/x").catch((e: Error) => { why = e.message; });
            expect(why, JSON.stringify(bad)).to.equal("not a work");
        }
        expect(await wvSiAskIds(async () => ({ id: "https://openalex.org/W9" }), "10.5555/x")).to.deep.equal([]);
    });

    describe("one source's answer that cannot be read", () => {
        let rec: WvPpRecord, cache: any;
        const work = { id: "https://openalex.org/W1", doi: "https://doi.org/10.5555/wv-one", display_name: "An invented work", publication_year: 2020, authorships: [{ author: { id: "https://openalex.org/" + OA, display_name: "Mette-Jane Thoranel" } }] };
        const post = { "affiliation-group": [{ summaries: [{ "employment-summary": { "role-title": "Reader", "start-date": { year: { value: "2015" } }, organization: { name: "Fen Institute", address: { country: "FR" } } } }] }] };
        const good = (url: string): any => {
            if (url.includes("/authors/")) return { id: "https://openalex.org/" + OA, display_name: "Mette-Jane Thoranel", works_count: 1, last_known_institutions: [{ id: "https://openalex.org/I1", display_name: "Marsh College", country_code: "GB" }] };
            if (url.includes("/works?")) return { meta: { count: 1 }, results: [work] };
            if (url.includes("/awards?")) return { meta: { count: 0 }, results: [] };
            if (url.includes("pub.orcid.org")) return { person: {}, "activities-summary": { employments: post } };
            if (url.includes("archives-ouvertes")) return { response: { docs: [] } };
            if (url.includes("europepmc")) return { hitCount: 0, resultList: { result: [] } };
            if (url.includes("id2idref")) return { sudoc: { query: { result: { ppn: "012345678" } } } };
            if (url.includes("www.idref.fr/")) return { record: { datafield: [] } };
            if (url.includes("theses.fr")) return { theses: {}, personnes: [] };
            if (url.includes("inspirehep")) return { hits: { total: 0, hits: [] } };
            if (url.includes("data.gouv")) return { data: [], meta: { total: 0 } };
            if (url.includes("sparql") || url.includes("qlever")) return { head: {}, results: { bindings: [] } };
            return { result: [] };
        };
        const look = async (bad: (url: string) => any = () => undefined, lines: any[] = [], was: any = null) => {
            rec = wvPpNewRecord("p1", "Thoranel", "Mette-Jane");
            rec.lines = [{ fact: "openalex", value: OA, source: "me", status: "chosen" }, { fact: "orcid", value: ORCID, source: "me", status: "chosen" }, ...lines] as any;
            cache = was;
            Object.assign(p, { _wvPeopleDB: { people: [rec] }, _wvPeopleLoad: async () => {}, _wvPeopleSave: async () => true, _wvPeopleRestStop: () => {}, _wvPpLibIx: { ix: null }, _wvPeopleGrantsSaid: async (_r: any, g: any) => g,
                _wvPeopleCacheRead: async () => cache, _wvPeopleCacheWrite: async (_id: string, d: any) => { cache = d; }, _wvPeopleGet: async (url: string) => { const b = bad(url); return b === undefined ? good(url) : b; } });
            return p._wvPeopleRefresh("p1");
        };
        const has = (source: string, fact: string) => rec.lines.some((l) => l.source === source && l.fact === fact);

        it("fixture: every source answers, nothing failed", async () => {
            const r = await look();
            expect(r.errors).to.deep.equal([]);
            expect([has("openalex", "institution"), has("orcid", "position"), cache.works.length]).to.deep.equal([true, true, 1]);
        });
        const CASES: Array<[string, string, (u: string) => boolean, any]> = [
            ["OpenAlex", "its works", (u) => u.includes("/works?"), { meta: { count: 1 }, results: [{ ...work, authorships: 7 }] }],
            ["OpenAlex", "its profile", (u) => u.includes("/authors/"), { id: "https://openalex.org/" + OA, affiliations: 7 }],
            ["OpenAlex", "its grants", (u) => u.includes("/awards?"), { meta: { count: 1 }, results: 7 }],
            ["ORCID", "a null group", (u) => u.includes("pub.orcid.org"), { person: {}, "activities-summary": { employments: { "affiliation-group": [null] } } }],
            ["IdRef", "a null number", (u) => u.includes("id2idref"), { sudoc: [null] }],
            ["IdRef", "a null field of the notice", (u) => /idref\.fr\/\d/.test(u), { record: { datafield: [null] } }],
            ["theses.fr", "the advisors", (u) => u.includes("theses.fr"), { theses: { auteur: [{ titre: "T", directeurs: 7 }] } }],
            ["Wikidata", "the rows", (u) => u.includes("sparql") || u.includes("qlever"), { results: { bindings: 7 } }],
        ];
        for (const [source, what, at, bad] of CASES) it(source + ", " + what + ": said of it alone, the others' values are taken", async () => {
            const r = await look((u) => (at(u) ? bad : undefined));
            expect([...new Set(r.errors.map((e: any) => e.source + ": " + e.error))]).to.deep.equal([source + ": unexpected answer"]);
            if (source !== "ORCID") expect(has("orcid", "position"), "ORCID's").to.equal(true);
            if (source !== "OpenAlex") expect([has("openalex", "institution"), cache.works.length], "OpenAlex's").to.deep.equal([true, 1]);
            expect(p._wvPeopleBusy.size, "not left busy").to.equal(0);
        });

        it("a page that is no JSON is said too, never \"nothing new\"", async () => {
            for (const [at, source] of [["pub.orcid.org", "ORCID"], ["archives-ouvertes", "HAL"], ["/authors/", "OpenAlex"], ["inspirehep", "INSPIRE-HEP"], ["zbmath", "zbMATH Open"], ["europepmc", "Europe PMC"]]) {
                const r = await look((u) => (u.includes(at) ? null : undefined));
                expect(r.errors.map((e: any) => [e.source, e.error]), at).to.deep.equal([[source, "unexpected answer"]]);
            }
        });
        it("a profile without its number does not take the place of the one kept", async () => {
            const kept = { id: "https://openalex.org/" + OA, works_count: 9 };
            const r = await look((u) => (u.includes("/authors/") ? {} : undefined), [], { v: 1, raw: { openalex: { [OA]: kept } } });
            expect(r.errors.map((e: any) => e.source)).to.deep.equal(["OpenAlex"]);
            expect(cache.raw.openalex[OA]).to.deep.equal(kept);
        });
        it("ORCID's answer with no record in it ends no post", async () => {
            const line = { fact: "institution", value: "Reed University", source: "orcid", status: "confirmed" };
            let r = await look((u) => (u.includes("pub.orcid.org") ? {} : undefined), [line]);
            expect(r.errors.map((e: any) => e.source)).to.deep.equal(["ORCID"]);
            expect(rec.lines.some((l) => l.value === "Reed University"), "kept").to.equal(true);
            r = await look((u) => (u.includes("pub.orcid.org") ? { person: {}, "activities-summary": {} } : undefined), [line]);
            expect([r.errors, rec.lines.some((l) => l.value === "Reed University")], "a record that says no post any more").to.deep.equal([[], false]);
        });
        it("somebody theses.fr or zbMATH does not know is no failure", async () => {
            const r = await look((u) => { if (u.includes("zbmath") || /idref\.fr\/\d/.test(u)) throw http(404); return undefined; });
            expect(r.errors).to.deep.equal([]);
        });
    });

    // The other danger: a real answer refused, and a source that worked said to have failed (the master, 2026-12-27).
    it("an answer with little in it is read, never refused", () => {
        const none = { "affiliation-group": [] }, thin: Array<[keyof typeof WV_PP_READS | "", string, unknown]> = [
            ["orcid", "an iD and nothing public", { "orcid-identifier": { path: ORCID }, person: { name: null, "other-names": { "other-name": [] }, "external-identifiers": { "external-identifier": [] } }, "activities-summary": { employments: none, educations: none, fundings: { group: [] } } }],
            ["orcid", "the person alone", { person: { name: null }, "activities-summary": null }],
            ["idref", "nobody of that iD", { sudoc: null }], ["idref", "two notices", { sudoc: [{ query: { result: { ppn: "90007101X" } } }, { query: { result: null } }] }],
            ["notice", "no field", { record: {} }], ["notice", "one field, one subfield, a number", { record: { datafield: { tag: "103", subfield: { code: "a", content: 1970 } } } }], ["notice", "a field without a subfield", { record: { datafield: [{ tag: "200" }] } }],
            ["thesesFound", "nobody", { totalHits: 0, personnes: [] }], ["thesesPerson", "no thesis", { nom: "Saubrel", theses: {} }], ["thesesPerson", "no role at all", { nom: "Saubrel" }],
            ["wikidata", "no line", { head: { vars: [] }, results: { bindings: [] } }], ["anr", "no project", { data: [], total: 0 }],
            ["author", "a profile without an institution", { id: "https://openalex.org/" + OA, last_known_institutions: null, affiliations: [] }],
            ["found", "nobody", { meta: { count: 0 }, results: [] }], ["works", "no work", { meta: { count: 0 }, results: [] }],
            ["works", "a work without title, authors, place or year", { results: [{ id: "https://openalex.org/W1", display_name: null, doi: null, publication_year: null, primary_location: null, authorships: [], biblio: null }] }],
            ["work", "a work without authors", { id: "https://openalex.org/W1", authorships: [] }],
            ["", "HAL or zbMATH, a list", []], ["", "HAL, nobody", { response: { numFound: 0, docs: [] } }], ["", "zbMATH, nobody", { result: null, status: {} }],
        ];
        for (const [kind, what, a] of thin) expect(() => wvReadable(a, kind ? WV_PP_READS[kind] : undefined), kind + ": " + what).to.not.throw();
    });
});
