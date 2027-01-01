// Reads a set of papers with one source tree of Weavero, outside Zotero, and writes one JSON line a paper.
// usage (from a checkout with its packages): node --import tsx scripts/test-papers-read.mts <tree> <set folder> <out.jsonl> [papers, comma between them]
// <tree> holds src/lib: this checkout, or an older one (to see a case red on the code before its repair).
import { createRequire } from "node:module";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, inflateRawSync } from "node:zlib";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [tree, set, out, only] = process.argv.slice(2);
const conf = JSON.parse(readFileSync(join(set, "set.json"), "utf-8"));
const lib = (p: string): Promise<any> => import(pathToFileURL(resolve(tree, "src/lib", p)).href).catch((e: any) => ({ missing: String(e && e.message || e).split("\n")[0] }));
const L = await lib("ref-list.ts"), O = await lib("outline-sdt.ts"), F = await lib("ref-cites-found.ts"), C = await lib("cite-find.ts"), Z = await lib("cite-zones.ts"), M = await lib("ref-match.ts");
const opener = conf.opener ? createRequire(resolve(set, "x.js"))(resolve(set, conf.opener)) : null;
const papers = readFileSync(join(set, "papers.jsonl"), "utf-8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const want = only ? new Set(only.split(",")) : null;
const box = (r: ArrayLike<number>): number[] => Array.from(r).map((v) => Math.round(v * 10) / 10);

/** The two forms a structure is kept in: Zotero's own cache file ("pack"), or the same content as JSON. */
async function load(p: any): Promise<{ whole: any; reader: () => Promise<any> }> {
    const buf = readFileSync(join(set, p.structure));
    if (p.form === "pack") {
        const u8 = new Uint8Array(buf);
        const reader = (): Promise<any> => opener.openStructuredDocumentTextPack(
            { byteLength: u8.byteLength, read: async (o: number, n: number) => u8.buffer.slice(u8.byteOffset + o, u8.byteOffset + o + n) },
            { inflate: (b: any) => new Uint8Array(inflateRawSync(b)) });
        return { whole: await (await reader()).materialize(), reader };
    }
    let s = JSON.parse((p.structure.endsWith(".gz") ? gunzipSync(buf) : buf).toString("utf-8"));
    if (s && s.s !== undefined && s.content === undefined) s = s.s;
    if (s && s.structure && !s.content) s = s.structure;
    // The outline code asks for the catalog and the blocks, one part at a time: the same from the whole.
    const n = (s.content || []).length;
    return { whole: s, reader: async () => ({ getCatalog: async () => s.catalog, getTopLevelBlockCount: () => n, getBlocks: async (a: number, b: number) => s.content.slice(a, b + 1) }) };
}

/** The records of a library file ("testset-library/1"), as the index takes a Zotero item: its first creator's last name, and the
 *  date with the sortable part Zotero's database puts before it. An organisation's name that has a comma ends with one; a kind
 *  "unknown" is left out. */
const KINDS: Record<string, string> = { article: "journalArticle", chapter: "bookSection", paper: "conferencePaper" };
function itemsOf(file: string): any[] {
    return readFileSync(join(set, file), "utf-8").split("\n").filter(Boolean).map((l, i) => {
        const r = JSON.parse(l), who = String((r.creators || [])[0] || ""), d = String(r.date || ""), y = /^\d{4}/.exec(d), sortable = /^\d{4}-\d\d(-\d\d)?$/.test(d) ? (d.length === 7 ? d + "-00" : d) : y ? y[0] + "-00-00" : "0000-00-00";
        return { key: r.key, id: i + 1, lib: 1, title: r.title || "", ...(r.kind === "unknown" ? {} : { itemType: KINDS[r.kind] || r.kind }), first: (who.endsWith(",") ? who.slice(0, -1) : who.split(",")[0]).trim(), ...(d ? { date: sortable + " " + d } : {}),
            ...(r.doi ? { DOI: r.doi } : {}), ...(r.url ? { url: r.url } : {}), ...(r.volume ? { volume: r.volume } : {}), ...(r.issue ? { issue: r.issue } : {}), ...(r.pages ? { pages: r.pages } : {}), ...(r.container ? { publicationTitle: r.container } : {}) };
    });
}
const libraries = new Map<string, { items: any[]; index: any }>();
/** What each reference is marked with in the paper's library: the records' keys, the other works of an unsure mark, and whether
 *  the mark says "the book of it". `own`: the paper's own record there, which is no work it cites. */
function marksOf(file: string, refs: any[], own?: string): any[] {
    let l = libraries.get(file);
    if (!l) { const items = itemsOf(file), index = M.wvRefIndexNew(); for (const it of items) M.wvRefIndexPut(index, it); libraries.set(file, l = { items, index }); }
    const texts = refs.map((e) => e.text || ""), read = M.wvRefDittoTexts ? M.wvRefDittoTexts(texts) : texts;
    const at = own ? l.items.findIndex((r) => r.key === own) : -1, self = at >= 0 ? M.wvRefSelfOf(l.index, [at + 1]) : undefined, keys = (ids: number[]): string[] => ids.map((id) => l!.items[id - 1].key);
    if (own && at < 0) throw new Error("the paper's own record is not in its library");
    return refs.flatMap((e, i) => { const m = texts[i] ? M.wvRefMatch(l!.index, read[i], self) : null; return m ? [{ ref: e.id, keys: keys(m.ids), how: m.how, ...(m.ambiguous ? { unsure: keys(m.ambiguous) } : {}), ...(m.book ? { book: true } : {}) }] : []; });
}

/** What the links on the pages open: those Zotero's reader made (`p.reader`, a record of its characters and links, without
 *  Weavero), less those this code hides, and with those it adds. The same calls as the reader's (modules/cite-zones.ts). */
function shownOf(p: any, whole: any, entries: any[]): any[] {
    const rec = JSON.parse(gunzipSync(readFileSync(join(set, p.reader))).toString("utf-8"));
    // The record keeps the first 400 characters of a target: the whole of it when that is an entry.
    const full = (t: string): string => (t.length === 400 && entries.find((e) => e.text.startsWith(t))?.text) || t;
    const pages = rec.chars.map((cs: any[]) => cs.map(([c, rect, f, fontName]) => ({ c, rect, fontName, sup: !!(f & 8), spaceAfter: !!(f & 1), lineBreakAfter: !!(f & 6), flowClass: f & 16 ? "excluded" : f & 32 ? "auxiliary" : undefined, ignorable: c === "-" && !!(f & 2) })));
    const doc = C.wvCfDocFor ? C.wvCfDocFor(entries) : C.wvCfPrepare(entries, C.wvCfStyle(entries, C.wvCfZoteroForms(entries)));
    const targets = C.wvCfTargetsJoin(pages.map((chars: any, pageIndex: number) => C.wvCfPageTargets({ pageIndex, chars })), C.wvCfDocTargets(whole), null);
    return pages.flatMap((chars: any[], pageIndex: number) => {
        const links = rec.pages[pageIndex].map((o: any) => ({ type: o.t, source: o.s, rects: o.r, refTexts: (o.refs || []).map((x: any) => full(x.text)), dest: o.dest ? { pageIndex: o.dest.p, rects: o.dest.r } : null }));
        const got = C.wvCfMatchPage({ pageIndex, chars }, doc, links, targets), pick = C.wvCfPickLinks(got.relink, targets), hide = new Set([...got.hide, ...pick.hide]);
        const cites = [
            ...links.flatMap((o: any, i: number) => (hide.has(i) || o.type !== "citation" ? [] : [{ by: "Zotero", source: "", rects: o.rects, to: o.refTexts }])),
            ...got.add.map((x: any) => ({ by: "Weavero", source: "sdt", rects: x.rects, to: x.entryIndexes.map((i: number) => entries[i].text), added: true })),
        ];
        // In the order of the page's text; then the boxes as they are drawn, a citation's names and brackets with it.
        const mid = (r: number[], q: number[]): boolean => (r[0] + r[2]) / 2 >= q[0] - 0.5 && (r[0] + r[2]) / 2 <= q[2] + 0.5 && (r[1] + r[3]) / 2 >= q[1] - 0.5 && (r[1] + r[3]) / 2 <= q[3] + 0.5;
        // The letters a link stands on: its own box is taller, and in a table reaches into the row above.
        const onto = (q: number[]): number[] => {
            const over = chars.filter((ch) => (ch.rect[0] + ch.rect[2]) / 2 >= q[0] - 0.5 && (ch.rect[0] + ch.rect[2]) / 2 <= q[2] + 0.5), foot = over.filter((ch) => Math.abs(ch.rect[1] - q[1]) < 0.3 * (ch.rect[3] - ch.rect[1]));
            const line = foot.length ? foot : over.filter((ch) => (ch.rect[1] + ch.rect[3]) / 2 > q[1] && (ch.rect[1] + ch.rect[3]) / 2 < q[3]);
            return line.length ? [q[0], Math.max(q[1], Math.min(...line.map((ch) => ch.rect[1]))), q[2], Math.min(q[3], Math.max(...line.map((ch) => ch.rect[3])))] : q;
        };
        const at = new Map(cites.map((c) => [c, chars.findIndex((ch) => mid(ch.rect, c.rects[0]))]));
        cites.sort((x, y) => at.get(x)! - at.get(y)!);
        const plan = Z.wvCiteZonesPlan ? Z.wvCiteZonesPlan(cites.map((c) => ({ type: "citation", source: c.source, sig: c.to.join("|"), rects: c.rects, refText: c.to.join(" "), added: c.added })), chars.map((ch) => ({ c: ch.c, r: ch.rect, fs: ch.rect[3] - ch.rect[1], fn: ch.fontName }))) : [];
        return cites.flatMap((c, i) => (plan[i] === null ? [] : (plan[i] || c.rects).map((r: any) => ({ page: pageIndex + 1, box: box(onto(r)), by: c.by, to: c.to }))));
    });
}

writeFileSync(out, "");
for (const p of papers) {
    if (want && !want.has(p.id)) continue;
    const row: any = { paper: p.id, status: "ok", notRead: [] };
    try {
        const { whole, reader } = await load(p);
        if (L.wvRefList) {
            const r = L.wvRefList(whole, { title: p.title || "", cites: true });
            row.refs = r.entries.map((e: any, i: number) => ({ id: "e" + i, text: e.text, ...(e.label ? { label: String(e.label) } : {}), ...(e.rects && e.rects[0] ? { page: e.rects[0][0] + 1 } : {}) }));
            const entries = F.wvRefCitesAddFound ? F.wvRefCitesAddFound(whole, r.entries).entries : r.entries;
            const places = new Map<string, any>();
            entries.forEach((e: any, i: number) => {
                for (const c of e.cites || []) {
                    const q = c.rects && c.rects[0] ? box(c.rects[0].length === 5 ? c.rects[0].slice(1) : c.rects[0]) : [];
                    const k = c.page + "|" + q;
                    if (!places.has(k)) places.set(k, { page: c.page + 1, box: q, text: String(c.cite || ""), to: [] });
                    places.get(k).to.push("e" + i);
                }
            });
            row.links = [...places.values()];
            if (p.reader && C.wvCfMatchPage && C.wvCfPickLinks && C.wvCfDocTargets) row.shown = shownOf(p, whole, entries);
            else if (p.reader) row.notRead.push("links on the pages: " + (C.missing || "no such code"));
            if (p.library && M.wvRefMatch) row.marks = marksOf(p.library, row.refs, p.record);
            else if (p.library) row.notRead.push("matches: " + (M.missing || "no such code"));
        } else row.notRead.push("refs: " + (L.missing || "no such code"));
        if (O.wvOutlineFromSdt) {
            const o = await O.wvOutlineFromSdt(await reader(), { title: p.title || "", creators: p.creators || (p.first ? [{ lastName: p.first }] : []), labels: { references: "References" } });
            const flat = (ns: any[], level = 1, out: any[] = []): any[] => { for (const n of ns || []) { out.push({ title: n.title, level, page: n.position ? n.position.pageIndex + 1 : null }); flat(n.items, level + 1, out); } return out; };
            row.outline = flat(o.extracted);
            row.bookmarks = flat(o.embedded);
            row.bookmarksFirst = !!o.embeddedFirst;
        } else row.notRead.push("outline: " + (O.missing || "no such code"));
    } catch (e: any) { row.status = "failed"; row.message = String(e && e.stack || e).slice(0, 400); }
    appendFileSync(out, JSON.stringify(row) + "\n");
}
