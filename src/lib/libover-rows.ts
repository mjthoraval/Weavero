// What the Library Overview asks Zotero's database, and what it makes of the rows (WvLoRaw). SELECT alone. Knows no Zotero: its item types and
// fields are given (WvLoEnv), so that the same texts run on a copy of a library outside it. The reading itself: modules/libover-read.ts.

import type { WvLoRaw, WvLoRawItem } from "./libover-types";
import type { WvCbRec } from "./ref-citedby";
import { wvStepClock } from "./ref-citedby";
import type { WvSteps } from "./steps";

/** The fields read, by Zotero's base field: a chapter's book and a talk's proceedings are its publication, a thesis's university its publisher. */
export const WV_LO_FIELDS = ["title", "date", "publicationTitle", "publisher", "ISSN", "DOI", "extra"] as const;
export type WvLoField = typeof WV_LO_FIELDS[number];

/** What Zotero says of its own types. `skip`: those that are no paper (notes, attachments, annotations); `fields`: every field that is one of
 *  WV_LO_FIELDS in some type; `columns`: whom the Creator column names where the type's first kind of creator is missing, in this order (editors,
 *  directors, contributors: items.js getFirstCreatorFromData). */
export interface WvLoEnv {
    skip: readonly number[]; fields: readonly number[]; extra: number; author: number; columns: readonly number[];
    typeName(type: number): string; fieldOf(type: number, field: number): WvLoField | undefined; primaryOf(type: number): number;
}

/** So many items at a time; so many names. Zotero takes no more than 999 bound values (db.js MAX_BOUND_PARAMETERS). */
export const WV_LO_PAGE = 500;
export const WV_LO_NAMES = 5000;
/** Zotero's number for a linked web page: a file that is not there. */
const LINKED_URL = 3;

const whole = (l: readonly number[]): string => l.map(Number).filter(Number.isInteger).join(",") || "NULL";
const page = Array.from({ length: WV_LO_PAGE }, () => "?").join(",");
const ME = " /* wv-libover */";
/** The ids of a page, always as many, so that the text of a query stays the same: 0 is no item. */
export const wvLoPage = (ids: readonly number[]): number[] => Array.from({ length: WV_LO_PAGE }, (_, i) => ids[i] || 0);
export const wvLoSql = {
    items: (libs: readonly number[], env: WvLoEnv): string => "SELECT itemID, itemTypeID, libraryID, dateAdded, dateModified FROM items WHERE libraryID IN (" + whole(libs) + ") AND itemTypeID NOT IN (" + whole(env.skip)
        + ") AND itemID NOT IN (SELECT itemID FROM deletedItems) ORDER BY itemID" + ME,
    colls: (libs: readonly number[]): string => "SELECT collectionID, key, libraryID, parentCollectionID, collectionName FROM collections WHERE libraryID IN (" + whole(libs)
        + ") AND collectionID NOT IN (SELECT collectionID FROM deletedCollections) ORDER BY collectionID" + ME,
    names: "SELECT creatorID, lastName, firstName FROM creators WHERE creatorID > ? ORDER BY creatorID LIMIT " + WV_LO_NAMES + ME,
    // Of the Extra fields those alone that may hold a DOI: the others can be long. (instr: a LIKE must have its pattern bound.)
    fields: (env: WvLoEnv): string => "SELECT D.itemID, D.fieldID, V.value FROM itemData D JOIN itemDataValues V ON V.valueID = D.valueID WHERE D.itemID IN (" + page + ") AND D.fieldID IN (" + whole(env.fields)
        + ") AND (D.fieldID != " + Number(env.extra) + " OR instr(lower(V.value), 'doi:') > 0)" + ME,
    creators: "SELECT itemID, creatorID, creatorTypeID FROM itemCreators WHERE itemID IN (" + page + ") ORDER BY itemID, orderIndex" + ME,
    docs: "SELECT DISTINCT parentItemID FROM itemAttachments WHERE parentItemID IN (" + page + ") AND linkMode != " + LINKED_URL + " AND contentType IN ('application/pdf', 'application/epub+zip')"
        + " AND itemID NOT IN (SELECT itemID FROM deletedItems)" + ME,
    marked: "SELECT DISTINCT A.parentItemID FROM itemAttachments A JOIN itemAnnotations N ON N.parentItemID = A.itemID WHERE A.parentItemID IN (" + page + ") AND A.itemID NOT IN (SELECT itemID FROM deletedItems)"
        + " AND N.itemID NOT IN (SELECT itemID FROM deletedItems)" + ME,
    tags: (auto: boolean): string => "SELECT I.itemID, T.name, I.type FROM itemTags I JOIN tags T ON T.tagID = I.tagID WHERE I.itemID IN (" + page + ")" + (auto ? "" : " AND I.type != 1") + ME,
    inColls: "SELECT collectionID, itemID FROM collectionItems WHERE itemID IN (" + page + ")" + ME,
};

/** What the facts ask beside the index (libover-facts.ts), once the page is there: one query each, summed by the database. `ids`: the items of a
 *  collection's papers; null: all those of the libraries `libs`. A file or a note in the trash is not there, nor one of an item that is. */
export const wvLoFactSql = (libs: readonly number[], ids: readonly number[] | null): Record<"pdf" | "marks" | "notes" | "gone", string> => {
    const live = "NOT IN (SELECT itemID FROM deletedItems)", of = ids ? whole(ids) : "SELECT itemID FROM items WHERE libraryID IN (" + whole(libs) + ") AND itemID " + live;
    return {
        pdf: "SELECT count(*), coalesce(sum(F.totalPages > 0), 0), coalesce(sum(F.totalPages), 0) FROM itemAttachments A LEFT JOIN fulltextItems F ON F.itemID = A.itemID WHERE A.parentItemID IN (" + of + ") AND A.contentType = 'application/pdf' AND A.linkMode != " + LINKED_URL + " AND A.itemID " + live + ME,
        marks: "SELECT A.parentItemID, count(*) FROM itemAttachments A JOIN itemAnnotations N ON N.parentItemID = A.itemID WHERE A.parentItemID IN (" + of + ") AND A.itemID " + live + " AND N.itemID " + live + " GROUP BY A.parentItemID" + ME,
        notes: "SELECT parentItemID, count(*) FROM itemNotes WHERE parentItemID IN (" + of + ") AND itemID " + live + " GROUP BY parentItemID" + ME,
        // Flag 1: the user said it is not (retractions.js FLAG_HIDDEN).
        gone: "SELECT R.itemID, I.libraryID FROM retractedItems R JOIN items I ON I.itemID = R.itemID WHERE R.itemID IN (" + of + ") AND R.flag != 1" + ME,
    };
};

type V = string | number | null;
const num = (v: V): number => Number(v) || 0;
const text = (v: V): string => (v === null || v === undefined ? "" : String(v));

/** Puts rows together. `items` first, then the pages of `pages()`, each closed by `done(page)`; then the names and the collections. */
export class WvLoGather {
    private byID: Map<number, WvLoRawItem> = new Map();
    private typeOf: Map<number, number> = new Map();
    private extra: Map<number, string> = new Map();
    private signs: Map<number, Array<[number, number]>> = new Map();
    private used: Set<number> = new Set();
    private creators: WvLoRaw["creators"] = new Map();
    private tags: WvLoRaw["tags"] = [];
    private inColl: WvLoRaw["inColl"] = [];
    private colls: WvLoRaw["colls"] = [];
    constructor(private env: WvLoEnv) {}

    readonly item = (r: readonly V[]): void => {
        const id = num(r[0]), type = num(r[1]);
        this.typeOf.set(id, type);
        this.byID.set(id, { id, lib: num(r[2]), type: this.env.typeName(type), title: "", date: "", pub: "", publisher: "", issn: "", doi: "", added: text(r[3]), modified: text(r[4]), who: [], by: [], doc: false, ann: false });
    };
    readonly field = (r: readonly V[]): void => {
        const it = this.byID.get(num(r[0])), f = it && this.env.fieldOf(this.typeOf.get(it.id)!, num(r[1])), v = text(r[2]).trim();
        if (!it || !f) return;
        if (f === "title" || f === "date" || f === "publisher") it[f] = v;
        else if (f === "publicationTitle") it.pub = v;
        else if (f === "ISSN") it.issn = v;
        else if (f === "DOI") it.doi = v;
        else this.extra.set(it.id, v);
    };
    readonly creator = (r: readonly V[]): void => { const l = this.signs.get(num(r[0])), x: [number, number] = [num(r[1]), num(r[2])]; if (l) l.push(x); else this.signs.set(num(r[0]), [x]); };
    readonly doc = (r: readonly V[]): void => { const it = this.byID.get(num(r[0])); if (it) it.doc = true; };
    readonly mark = (r: readonly V[]): void => { const it = this.byID.get(num(r[0])); if (it) it.ann = true; };
    readonly tag = (r: readonly V[]): void => { this.tags.push({ item: num(r[0]), name: text(r[1]), auto: num(r[2]) === 1 }); };
    readonly inside = (r: readonly V[]): void => { this.inColl.push({ coll: num(r[0]), item: num(r[1]) }); };
    readonly name = (r: readonly V[]): void => { if (this.used.has(num(r[0]))) this.creators.set(num(r[0]), { last: text(r[1]), first: text(r[2]) }); };
    readonly coll = (r: readonly V[]): void => { this.colls.push({ id: num(r[0]), key: text(r[1]), lib: num(r[2]), up: num(r[3]), name: text(r[4]) }); };

    pages(): number[][] {
        const ids = Array.from(this.byID.keys()), out: number[][] = [];
        for (let i = 0; i < ids.length; i += WV_LO_PAGE) out.push(ids.slice(i, i + WV_LO_PAGE));
        return out;
    }
    get size(): number { return this.byID.size; }
    has(id: number): boolean { return this.byID.has(id); }
    /** All of a page is there: whose each of its papers is, and the DOI that only the Extra field gives. */
    done(ids: readonly number[]): void {
        const env = this.env;
        for (const id of ids) {
            const it = this.byID.get(id)!, l = this.signs.get(id) || [], own = env.primaryOf(this.typeOf.get(id)!);
            it.who = l.filter((x) => x[1] === own || x[1] === env.author).map((x) => x[0]);
            for (const t of [own, ...env.columns]) { it.by = l.filter((x) => x[1] === t).map((x) => x[0]); if (it.by.length) break; }
            for (const x of it.who) this.used.add(x);
            for (const x of it.by) this.used.add(x);
            // The words of people-libcount.ts, which tells the papers of the Researchers apart.
            if (!it.doi) { const m = /^\s*DOI:\s*(\S+)/im.exec(this.extra.get(id) || ""); if (m) it.doi = m[1]; }
            this.signs.delete(id);
            this.extra.delete(id);
        }
    }
    rest(o: Omit<WvLoRaw, "items" | "creators" | "tags" | "colls" | "inColl">): WvLoRaw {
        return { ...o, items: Array.from(this.byID.values()), creators: this.creators, tags: this.tags, colls: this.colls, inColl: this.inColl };
    }
}

/** Which item cites which, one after the other, of the records of Citing Papers: those of the items `has` alone, without the entries that
 *  several works fit. */
export function* wvLoCitesSteps(recs: Iterable<WvCbRec>, has: (id: number) => boolean): WvSteps<Int32Array> {
    const clk = wvStepClock(), out: number[] = [];
    for (const r of recs) {
        if (clk.due()) { yield; clk.resumed(); }
        if (!r.p || !has(r.p)) continue;
        const unsure = r.u && r.u.length ? new Set(r.u) : null, seen: Set<number> = new Set();
        for (const m of r.c) {
            if (unsure && unsure.has(m[0])) continue;
            // Then the copies of what it cites: the first that is here, as the citation map has it.
            for (let i = 1; i < m.length; i++) if (has(m[i])) { if (!seen.has(m[i])) { seen.add(m[i]); out.push(r.p, m[i]); } break; }
        }
    }
    return Int32Array.from(out);
}
