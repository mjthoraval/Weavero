// Citation Graph exports (plan work/citation-graph-plan-2026-12-11.md §3.1 "Export", D6):
// GraphML (Gephi, NetworkX, Cytoscape), CSV (nodes.csv + edges.csv) and RIS of the
// missing works. Pure text writers over a built graph (lib/citegraph-build.ts): no
// Zotero, no IO -- the tab hands the text to Zotero's file picker. SVG and PNG are
// drawn from the view (a later phase). Kept apart from the builder so that a writer
// can change without touching the graph's rules.

import type { WvCgGraph, WvCgMissing, WvCgWork } from "./citegraph-build";

/** What a writer can add for a missing work: a readable title and the raw text of one
 *  of its entries (the entries store's `x[entry]`). The graph holds only compact keys. */
export type WvCgMissingText = (m: WvCgMissing) => { title?: string; text?: string } | null;

export interface WvCgExportOpts {
    /** Work id -> cluster number (wvCgClusters). */
    clusters?: Map<number, number>;
    /** Include the missing works shown (cited by >= the threshold) as nodes, with
     *  their citations as edges; the ones below too with `withBelow`. */
    withMissing?: boolean;
    withBelow?: boolean;
    /** The library counted as the user's own ("in My Library"); 1 when not given. */
    userLib?: number;
    missingText?: WvCgMissingText;
}

/** XML 1.0 refuses most control characters even escaped (all below a space but tab,
 *  line feed and carriage return; U+FFFE, U+FFFF): they are dropped. A loop over the
 *  code units, not a regular expression (the lint's no-control-regex). */
function xmlText(s: string): string {
    const t = String(s == null ? "" : s);
    let clean = "";
    for (let i = 0; i < t.length; i++) {
        const c = t.charCodeAt(i);
        if ((c < 32 && c !== 9 && c !== 10 && c !== 13) || c === 0xfffe || c === 0xffff) continue;
        clean += t[i];
    }
    return clean.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** The node id of a work and of a missing work (its place in `missing`, then `below`). */
function wvCgNodeId(w: WvCgWork): string { return "w" + w.id; }
function wvCgMissingId(i: number): string { return "m" + i; }

/** The missing works a writer takes, in order: the shown ones, then those below when asked. */
function missingOf(g: WvCgGraph, o: WvCgExportOpts): WvCgMissing[] {
    if (!o.withMissing) return [];
    return o.withBelow ? g.missing.concat(g.below) : g.missing.slice();
}

/** A label for a missing work: its title if the caller gave one, else "First Year" from
 *  its keys ("Zed 1999"), else its DOI. */
function missingLabel(m: WvCgMissing, t: { title?: string; text?: string } | null): string {
    if (t && t.title) return t.title;
    const first = m.first ? m.first.charAt(0).toUpperCase() + m.first.slice(1) : "";
    const lab = [first, m.year ? String(m.year) : ""].filter((x) => x).join(" ");
    return lab || m.doi || m.key;
}

/** The graph as GraphML: one node per work (and per missing work when asked), one
 *  directed edge per citation, citing -> cited. Node data: label, title, first author,
 *  year, DOI, journal, cluster, kind (work / missing), inLibrary (an item of the user's
 *  library), libraries, cites, citedBy; edge data: source ("index": the Cited by index). */
export function wvCgGraphML(g: WvCgGraph, o: WvCgExportOpts = {}): string {
    const userLib = o.userLib ?? 1;
    const keys: Array<[string, string, string, string]> = [
        ["label", "node", "label", "string"], ["title", "node", "title", "string"], ["first", "node", "first", "string"],
        ["year", "node", "year", "int"], ["doi", "node", "doi", "string"], ["journal", "node", "journal", "string"],
        ["cluster", "node", "cluster", "int"], ["kind", "node", "kind", "string"], ["inLibrary", "node", "inLibrary", "boolean"],
        ["libraries", "node", "libraries", "string"], ["cites", "node", "cites", "int"], ["citedBy", "node", "citedBy", "int"],
        ["source", "edge", "source", "string"],
    ];
    const out: string[] = [];
    out.push("<?xml version=\"1.0\" encoding=\"UTF-8\"?>");
    out.push("<graphml xmlns=\"http://graphml.graphdrawing.org/xmlns\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\""
        + " xsi:schemaLocation=\"http://graphml.graphdrawing.org/xmlns http://graphml.graphdrawing.org/xmlns/1.0/graphml.xsd\">");
    for (const [id, dom, name, type] of keys) out.push("  <key id=\"" + id + "\" for=\"" + dom + "\" attr.name=\"" + name + "\" attr.type=\"" + type + "\"/>");
    out.push("  <graph id=\"citations\" edgedefault=\"directed\">");
    const data = (k: string, v: string | number | boolean) => "<data key=\"" + k + "\">" + xmlText(String(v)) + "</data>";
    for (const w of g.works) {
        const d = [data("label", w.title || w.first), data("title", w.title), data("first", w.first)];
        if (w.year) d.push(data("year", w.year));
        if (w.dois.length) d.push(data("doi", w.dois[0]));
        if (w.journal) d.push(data("journal", w.journal));
        if (o.clusters && o.clusters.has(w.id)) d.push(data("cluster", o.clusters.get(w.id) as number));
        d.push(data("kind", "work"), data("inLibrary", w.libs.indexOf(userLib) >= 0), data("libraries", w.libs.join(" ")),
            data("cites", w.cites), data("citedBy", w.citedBy));
        out.push("    <node id=\"" + wvCgNodeId(w) + "\">" + d.join("") + "</node>");
    }
    const ms = missingOf(g, o);
    ms.forEach((m, i) => {
        const t = o.missingText ? o.missingText(m) : null;
        const d = [data("label", missingLabel(m, t))];
        if (t && t.title) d.push(data("title", t.title));
        if (m.first) d.push(data("first", m.first));
        if (m.year) d.push(data("year", m.year));
        if (m.doi) d.push(data("doi", m.doi));
        d.push(data("kind", "missing"), data("inLibrary", false), data("citedBy", m.citers.length));
        out.push("    <node id=\"" + wvCgMissingId(i) + "\">" + d.join("") + "</node>");
    });
    let n = 0;
    const edge = (from: string, to: string) => {
        out.push("    <edge id=\"e" + (n++) + "\" source=\"" + from + "\" target=\"" + to + "\">" + data("source", "index") + "</edge>");
    };
    for (const e of g.edges) edge("w" + e.from, "w" + e.to);
    ms.forEach((m, i) => { for (const c of m.citers) edge("w" + c, wvCgMissingId(i)); });
    out.push("  </graph>");
    out.push("</graphml>");
    return out.join("\n") + "\n";
}

/** One CSV cell (RFC 4180): quoted when it holds a comma, a quote or a line break.
 *  A text starting like a spreadsheet formula ("=", "+", "@", "-" in front of anything but a
 *  number alone, a tab, a carriage return) gets a leading apostrophe: a title is data, never a
 *  formula (OWASP "CSV injection"). Numbers go through untouched. */
export function wvCgCsvCell(v: string | number | boolean): string {
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    let s = String(v == null ? "" : v);
    if (/^(?:[=+@\t\r]|-(?!$|[\d.]+$))/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? "\"" + s.replace(/"/g, "\"\"") + "\"" : s;
}

const csvRow = (cells: Array<string | number | boolean>) => cells.map(wvCgCsvCell).join(",");

/** The graph as two CSV texts, rows ending in CRLF (RFC 4180): nodes (id, kind, title,
 *  first author, year, DOI, journal, cluster, in library, libraries, cites, cited by)
 *  and edges (source, target: citing -> cited). Ids as in the GraphML. */
export function wvCgCsv(g: WvCgGraph, o: WvCgExportOpts = {}): { nodes: string; edges: string } {
    const userLib = o.userLib ?? 1;
    const nodes: string[] = [csvRow(["id", "kind", "title", "first", "year", "doi", "journal", "cluster", "inLibrary", "libraries", "cites", "citedBy"])];
    for (const w of g.works) {
        const c = o.clusters && o.clusters.has(w.id) ? (o.clusters.get(w.id) as number) : "";
        nodes.push(csvRow([wvCgNodeId(w), "work", w.title, w.first, w.year || "", w.dois[0] || "", w.journal, c,
            w.libs.indexOf(userLib) >= 0, w.libs.join(" "), w.cites, w.citedBy]));
    }
    const ms = missingOf(g, o);
    ms.forEach((m, i) => {
        const t = o.missingText ? o.missingText(m) : null;
        nodes.push(csvRow([wvCgMissingId(i), "missing", missingLabel(m, t), m.first, m.year || "", m.doi, "", "", false, "", 0, m.citers.length]));
    });
    const edges: string[] = [csvRow(["source", "target"])];
    for (const e of g.edges) edges.push(csvRow(["w" + e.from, "w" + e.to]));
    ms.forEach((m, i) => { for (const c of m.citers) edges.push(csvRow(["w" + c, wvCgMissingId(i)])); });
    return { nodes: nodes.join("\r\n") + "\r\n", edges: edges.join("\r\n") + "\r\n" };
}

/** One RIS line's value: on one line, trimmed (RIS has no escape for a line break). */
function risVal(s: string): string {
    return String(s == null ? "" : s).replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

/** The missing works as RIS, for Zotero's import (or any reference manager): one
 *  record each, type GEN (the entry's type is unknown), AU the first author as the
 *  keys hold it (capitalised), PY the year, DO the DOI, TI the title when the caller
 *  has one, N1 the entry as the PDF printed it and how many papers of the scope cite
 *  it. The list as given (ranked: most cited first). */
export function wvCgRis(list: WvCgMissing[], text?: WvCgMissingText): string {
    const out: string[] = [];
    for (const m of list) {
        const t = text ? text(m) : null;
        out.push("TY  - GEN");
        if (t && t.title) out.push("TI  - " + risVal(t.title));
        if (m.first) out.push("AU  - " + risVal(m.first.charAt(0).toUpperCase() + m.first.slice(1)));
        if (m.year) out.push("PY  - " + m.year);
        if (m.doi) out.push("DO  - " + risVal(m.doi));
        if (t && t.text) out.push("N1  - " + risVal(t.text));
        out.push("N1  - cited by " + m.citers.length);
        out.push("ER  - ");
        out.push("");
    }
    return out.join("\r\n");
}
