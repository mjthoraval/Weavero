// The index of the Library Overview: every paper of the libraries once, with its years, its people, its journal, its tags and its collections,
// from what the database holds (WvLoRaw). Pure, in steps. A click is then counted from it alone (lib/libover-count.ts).
//
// A PAPER is all the copies of one publication (lib/people-works.ts), told by the same key as in Researchers. The copy in the user's own
// library speaks for it, else the oldest; what that one lacks is taken from the next. Of a talk or a preprint and the article it became, the article
// says its type and its journal.

import { wvCfYearOf } from "./conn-filter";
import { wvLoJournalSteps, wvLoPeopleSteps, wvLoTagSteps } from "./libover-names";
import { wvLoAbout, wvLoReviewJournal, wvLoReviewTitle } from "./libover-review";
import { WV_LO_FLAG, WV_LO_JO, WV_LO_REVIEW } from "./libover-types";
import type { WvLoColl, WvLoIndex, WvLoMany, WvLoRaw, WvLoRawItem } from "./libover-types";
import { wvPpFold } from "./people-record";
import { wvPwKeyOf, wvPwWorksSteps } from "./people-works";
import { wvStepClock } from "./ref-citedby";
import type { WvSteps } from "./steps";

/** A title or a journal as it is shown: Zotero's formatting tags and doubled spaces away. */
const clean = (s: string): string => (/[<\s]/.test(s) ? s.replace(/<\/?(?:i|b|sub|sup|span|sc)\b[^>]*>/gi, "").replace(/\s+/g, " ").trim() : s);
/** The year of Zotero's date, "2012-03-00 March 2012"; 0 for none. */
const yearOf = (date: string): number => { const y = parseInt(date.slice(0, 4), 10); return y > 0 ? y : 0; };
/** 20261229, in the user's own time, of "2026-12-28 23:30:00" UTC; 0 for none. */
export function wvLoDay(utc: string): number {
    const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(utc);
    if (!m) return 0;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])));
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
/** As Zotero's Creator column: one name, two, or the first of more (items.js getFirstCreatorFromData). */
function creatorOf(names: readonly string[], raw: { and: string; etAl: string }): string {
    if (names.length < 2) return names[0] || "";
    if (names.length > 2) return names[0] + " " + raw.etAl;
    let i = 0;
    return raw.and.replace(/%(?:(\d)\$)?S/g, (_, at: string | undefined) => names[at ? Number(at) - 1 : i++] || "");
}

/** Lists of whole numbers, one per paper, as one array. */
export function wvLoMany(lists: ReadonlyArray<readonly number[]>): WvLoMany {
    const at = new Int32Array(lists.length + 1);
    for (let i = 0; i < lists.length; i++) at[i + 1] = at[i] + lists[i].length;
    const v = new Int32Array(at[lists.length]);
    for (let i = 0; i < lists.length; i++) v.set(lists[i], at[i]);
    return { at, v };
}
const sorted = (s: Iterable<number>): Int32Array => Int32Array.from(new Set(s)).sort();

export function* wvLoIndexSteps(raw: WvLoRaw): WvSteps<WvLoIndex> {
    const clk = wvStepClock(), folds: Map<string, string> = new Map();
    const fold = (s: string): string => { let v = folds.get(s); if (v === undefined) folds.set(s, v = wvPpFold(s)); return v; };
    const papers = yield* wvPwWorksSteps(raw.items, (it: WvLoRawItem) => wvPwKeyOf({ doi: it.doi, title: it.title, year: yearOf(it.date) || null, type: it.type, venue: it.pub || it.publisher }, fold));
    clk.resumed();
    const n = papers.length, ids: number[][] = [], title: string[] = [], creator: string[] = [], pub: string[] = [], types: string[] = [WV_LO_REVIEW], typeAt: Map<string, number> = new Map();
    const year = new Int32Array(n), added = new Int32Array(n), modified = new Int32Array(n), flag = new Uint8Array(n), type = new Int32Array(n), book = new Int32Array(n);
    const paperOf: Map<number, number> = new Map(), signs: number[][] = [], also: Array<number[] | null> = [], onPapers: Map<number, number> = new Map(), journalIn: Array<{ type: string; name: string; issn: string }> = [];
    const twins: Map<number, number[][]> = new Map(), mine = (it: WvLoRawItem): number => (it.lib === raw.user ? 0 : 1);
    for (let p = 0; p < n; p++) {
        if (clk.due()) { yield; clk.resumed(); }
        const copies = papers[p].length > 1 ? papers[p].slice().sort((a, b) => mine(a) - mine(b) || a.id - b.id) : papers[p], it = copies[0];
        const first = (f: (c: WvLoRawItem) => string): string => { for (const c of copies) { const v = f(c); if (v) return v; } return ""; };
        ids.push(copies.map((c) => c.id));
        if (copies.length > 1) {
            const same: Map<string, number[]> = new Map();
            for (const c of copies) { const k = c.lib + " " + c.type, l = same.get(k); if (l) l.push(c.id); else same.set(k, [c.id]); }
            const l = Array.from(same.values()).filter((x) => x.length > 1);
            if (l.length) twins.set(p, l);
        }
        for (const c of copies) {
            paperOf.set(c.id, p);
            year[p] = year[p] || wvCfYearOf(yearOf(c.date), raw.now);
            const a = wvLoDay(c.added), m = wvLoDay(c.modified);
            if (a && (!added[p] || a < added[p])) added[p] = a;
            if (m > modified[p]) modified[p] = m;
        }
        title.push(clean(first((c) => c.title)));
        const article = copies.length > 1 ? copies.find((c) => c.type === "journalArticle" && !!c.pub) : undefined, kind = article ? article.type : it.type;
        pub.push(clean(article ? article.pub : first((c) => c.pub)));
        const by = (copies.find((c) => c.by.length) || it).by, who = (copies.find((c) => c.who.length) || it).who;
        creator.push(creatorOf(by.map((id) => { const c = raw.creators.get(id); return c ? c.last || c.first : ""; }), raw));
        signs.push(who);
        also.push(copies.length > 1 ? copies.flatMap((c) => (c.who === who ? [] : c.who)) : null);
        for (const id of new Set(copies.length > 1 ? copies.flatMap((c) => c.who) : who)) onPapers.set(id, (onPapers.get(id) || 0) + 1);
        journalIn.push({ type: kind, name: pub[p], issn: copies.length > 1 ? copies.map((c) => c.issn).join(" ") : it.issn });
        let t = typeAt.get(kind);
        if (t === undefined) { typeAt.set(kind, t = types.length); types.push(kind); }
        type[p] = t;
        flag[p] = (copies.some((c) => c.doc) ? 0 : WV_LO_FLAG.noPdf) | (year[p] ? 0 : WV_LO_FLAG.noYear) | (by.length ? 0 : WV_LO_FLAG.noAuthor) | (first((c) => c.doi.trim()) ? 0 : WV_LO_FLAG.noDoi) | (copies.some((c) => c.ann) ? WV_LO_FLAG.annotated : 0)
            | (kind === "journalArticle" && wvLoReviewTitle(title[p]) ? WV_LO_FLAG.revTitle : 0);
    }

    // Who, where.
    const names: Map<number, { last: string; first: string }> = new Map();
    for (const id of onPapers.keys()) { if (clk.due()) { yield; clk.resumed(); } const c = raw.creators.get(id); if (c) names.set(id, c); }
    const P = yield* wvLoPeopleSteps(names, onPapers, raw.kept), J = yield* wvLoJournalSteps(journalIn);
    clk.resumed();
    // Of a journal all its spellings are asked: "Rep. Prog. Phys." is one of reviews by its full name.
    const reviews = J.journals.map((j) => wvLoReviewJournal(j.name) || j.forms.some((f) => wvLoReviewJournal(f[0]))), who: number[][] = [], ends: number[] = [], authors = new Int32Array(n);
    for (let p = 0; p < n; p++) {
        if (clk.due()) { yield; clk.resumed(); }
        if (J.of[p] >= 0 && reviews[J.of[p]] && !wvLoAbout(title[p])) flag[p] |= WV_LO_FLAG.revJournal;
        // The places of the paper's own authors; -1: an institution, or a name that is nobody's.
        const l: number[] = [];
        for (const id of signs[p]) { const w = P.of.get(id) ?? -1; if (w < 0 || !l.includes(w)) l.push(w); }
        // Somebody kept in Researchers counts there when any of the copies names them: here too, between the first and the last of this one,
        // which nobody knows where it names one author or none.
        for (const id of also[p] || []) { const w = P.of.get(id); if (w !== undefined && P.people[w].rec && !l.includes(w)) { while (l.length < 2) l.push(-1); l.splice(l.length - 1, 0, w); } }
        authors[p] = l.length;
        who.push(l.filter((w) => w >= 0));
        l.forEach((w, i) => { if (w >= 0) ends.push(!i ? 1 : i === l.length - 1 ? 2 : 0); });
        if (J.of[p] === WV_LO_JO.none) flag[p] |= WV_LO_FLAG.noJournal;
        else if (J.of[p] < 0) flag[p] &= ~WV_LO_FLAG.noDoi;
    }

    // A book and its chapters: by the title of the book.
    const bookAt: Map<string, number> = new Map();
    for (let p = 0; p < n; p++) {
        if (clk.due()) { yield; clk.resumed(); }
        const of = types[type[p]], k = of === "book" ? fold(title[p]) : of === "bookSection" ? fold(pub[p]) : "";
        if (k && !bookAt.has(k)) bookAt.set(k, p);
        book[p] = k ? bookAt.get(k)! : p;
    }

    // Tags: once on a paper, whichever of its copies has them, and the user's own where one of them is.
    const spelt: Map<string, Map<number, boolean>> = new Map();
    for (const t of raw.tags) {
        if (clk.due()) { yield; clk.resumed(); }
        const p = paperOf.get(t.item);
        if (p === undefined) continue;
        let m = spelt.get(t.name);
        if (!m) spelt.set(t.name, m = new Map());
        m.set(p, m.get(p) || !t.auto);
    }
    const T = yield* wvLoTagSteps(new Map(Array.from(spelt, ([s, m]) => [s, m.size])));
    clk.resumed();
    const tag: number[][] = Array.from({ length: n }, () => []), ownOn: Array<Set<number>> = T.tags.map(() => new Set());
    for (const [s, m] of spelt) {
        const at = T.of.get(s)!, color = raw.colors.get(s);
        if (color && !T.tags[at].color) T.tags[at].color = color;
        for (const [p, own] of m) {
            if (clk.due()) { yield; clk.resumed(); }
            if (!tag[p].includes(at)) tag[p].push(at);
            if (own) ownOn[at].add(p);
        }
    }
    T.tags.forEach((t, i) => { t.own = ownOn[i].size; });

    const tagOwn = new Uint8Array(tag.reduce((a, l) => a + l.length, 0));
    for (let p = 0, i = 0; p < n; p++) { if (clk.due()) { yield; clk.resumed(); } for (const t of tag[p]) tagOwn[i++] = ownOn[t].has(p) ? 1 : 0; }

    // Collections.
    const collAt: Map<number, number> = new Map(raw.colls.map((c, i) => [c.id, i])), inside: number[][] = raw.colls.map(() => []), held: number[][] = raw.colls.map(() => []);
    for (const { coll, item } of raw.inColl) {
        if (clk.due()) { yield; clk.resumed(); }
        const c = collAt.get(coll), p = paperOf.get(item);
        if (c !== undefined && p !== undefined) { inside[c].push(p); held[c].push(item); }
    }
    const up = raw.colls.map((c) => { const u = c.up ? collAt.get(c.up) : undefined; return u === undefined ? -1 : u; });
    // A ring of collections, each in the next (a broken database), is opened at its first one.
    for (let i = 0; i < up.length; i++) { const seen = new Set([i]); for (let u = up[i]; u >= 0; u = up[u]) { if (u === i) { up[i] = -1; break; } if (seen.has(u)) break; seen.add(u); } }
    const colls: WvLoColl[] = raw.colls.map((c, i) => ({ key: c.lib + "/" + c.key, id: c.id, lib: c.lib, name: c.name, up: up[i], own: sorted(inside[i]), items: held[i] }));
    yield; clk.resumed();

    const cited = raw.cites && (yield* citedSteps(raw.cites, paperOf, n));
    return { sig: raw.sig, libs: raw.libs, n, ids, title, creator, pub, year, added, modified, flag, type, types, book, who: wvLoMany(who), end: Uint8Array.from(ends), authors, people: P.people, journal: J.of, journals: J.journals, tag: wvLoMany(tag), tagOwn, autos: raw.autos, tags: T.tags, colls, cited, twins };
}

/** By how many other papers each is cited: pairs of items become pairs of papers, each once. */
function* citedSteps(cites: Int32Array, paperOf: ReadonlyMap<number, number>, n: number): WvSteps<Int32Array> {
    const clk = wvStepClock(), out = new Int32Array(n), by: Map<number, number[]> = new Map();
    for (let i = 0; i + 1 < cites.length; i += 2) {
        if (clk.due()) { yield; clk.resumed(); }
        const a = paperOf.get(cites[i]), b = paperOf.get(cites[i + 1]);
        if (a === undefined || b === undefined || a === b) continue;
        const l = by.get(a);
        if (l) l.push(b); else by.set(a, [b]);
    }
    for (const l of by.values()) { if (clk.due()) { yield; clk.resumed(); } for (const b of new Set(l)) out[b]++; }
    return out;
}
