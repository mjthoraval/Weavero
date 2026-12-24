// lib/citegraph-export.ts (Citation Graph plan §3.1 "Export", D6; Done when #4): the
// GraphML parses back with the graph's counts, the CSV quotes as RFC 4180 and keeps
// formulas out, the RIS carries its fields -- on the invented fixture of
// citegraph-build.unit.ts, rebuilt here (made-up authors and titles).
import { expect } from "chai";
import type { WvCbRec, WvCbEntryKey } from "../../src/lib/ref-citedby";
import { wvRefCompact } from "../../src/lib/ref-match";
import { wvCgBuild, wvCgClusters, WvCgItem } from "../../src/lib/citegraph-build";
import { wvCgGraphML, wvCgCsv, wvCgCsvCell, wvCgRis } from "../../src/lib/citegraph-export";

function item(id: number, lib: number, first: string, year: number, title: string, dois: string[] = []): WvCgItem {
    return { id, lib, title, ct: wvRefCompact(title), dois, first, year: String(year), creators: [first], journal: "J. Invented Res.", collections: [] };
}
const rec = (p: number, c: number[][]): WvCbRec => ({ s: "ft:1:1", src: "ft", p, l: 1, g: 1, c });
const key = (first: string, year: string, head: string, doi = ""): WvCbEntryKey => [first, year, head, doi, ""];

function graph() {
    const items = new Map<number, WvCgItem>();
    for (const it of [
        item(1, 1, "abel", 2001, "Ripples & <waves> on a \"cold\" pond", ["10.9999/a1"]),
        item(2, 1, "bran", 2005, "Splashing, of tiny beads\non glass"),
        item(3, 1, "cole", 2010, "=SUM(A1) is not a title formula"),
        item(4, 2, "dorn", 2012, "Bouncing of droplets\u0001 on soft gels"),
    ]) items.set(it.id, it);
    const recs = new Map<number, WvCbRec>([[101, rec(2, [[0, 1]])], [102, rec(3, [[0, 1], [1, 2]])], [103, rec(4, [[0, 3]])]]);
    const zed = key("zed", "1999", wvRefCompact("Theory of capillary waves"), "10.9999/z9");
    const keys = new Map<number, WvCbEntryKey[]>([[101, [key("x", "", ""), zed]], [102, [key("", "", ""), key("", "", ""), zed]], [103, [key("", "", ""), key("yu", "2003", wvRefCompact("Wetting of rough walls"))]]]);
    return wvCgBuild({ recs, keys, items, libs: null, listBelow: true });
}

/** A small strict XML reader for the test: well-formed tags, quoted attributes, the
 *  five entities only; returns the elements met (name, attributes, text). */
function xmlParse(s: string): Array<{ name: string; attrs: Record<string, string>; text: string }> {
    const ent = (t: string) => {
        if (/&(?!(?:amp|lt|gt|quot|apos);)/.test(t)) throw new Error("bad entity in " + t);
        return t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
    };
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s)) throw new Error("control character");
    const body = s.replace(/^<\?xml[^?]*\?>\s*/, "");
    const out: Array<{ name: string; attrs: Record<string, string>; text: string }> = [];
    const stack: Array<{ name: string; attrs: Record<string, string>; text: string }> = [];
    const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>|([^<]+)/g;
    let m: RegExpExecArray | null, last = 0;
    while ((m = re.exec(body))) {
        if (m.index !== last) throw new Error("unparsed at " + last);
        last = re.lastIndex;
        if (m[5] !== undefined) { if (stack.length) stack[stack.length - 1].text += ent(m[5]); else if (m[5].trim()) throw new Error("text outside"); continue; }
        if (m[1]) {
            const top = stack.pop();
            if (!top || top.name !== m[2]) throw new Error("mismatched </" + m[2] + ">");
            continue;
        }
        const attrs: Record<string, string> = {};
        for (const a of m[3].matchAll(/([\w:.-]+)="([^"]*)"/g)) attrs[a[1]] = ent(a[2]);
        const el = { name: m[2], attrs, text: "" };
        out.push(el);
        if (!m[4]) stack.push(el);
    }
    if (last !== body.length || stack.length) throw new Error("unclosed");
    return out;
}

describe("lib/citegraph-export -- GraphML, CSV, RIS", () => {
    it("the GraphML parses back: one node per work and missing work, one edge per citation, values unescaped", () => {
        const g = graph();
        const cl = wvCgClusters(g.works.map((w) => w.id), g.edges);
        const xml = wvCgGraphML(g, { clusters: cl, withMissing: true, withBelow: true });
        const els = xmlParse(xml);
        const nodes = els.filter((e) => e.name === "node"), edges = els.filter((e) => e.name === "edge");
        const missN = g.missing.length + g.below.length;
        expect(nodes.length).to.equal(g.works.length + missN);
        const missEdges = g.missing.concat(g.below).reduce((s, m) => s + m.citers.length, 0);
        expect(edges.length).to.equal(g.edges.length + missEdges);
        // Every edge names nodes that exist.
        const ids = new Set(nodes.map((n) => n.attrs.id));
        for (const e of edges) { expect(ids.has(e.attrs.source)).to.equal(true); expect(ids.has(e.attrs.target)).to.equal(true); }
        // The title comes back as written; the control character is dropped.
        const datas = els.filter((e) => e.name === "data");
        expect(datas.map((d) => d.text)).to.include("Ripples & <waves> on a \"cold\" pond");
        expect(datas.map((d) => d.text)).to.include("Bouncing of droplets on soft gels");
        // The in-library flag: work 4 is only in library 2.
        expect(xml).to.match(/<node id="w4">.*<data key="inLibrary">false<\/data>/);
        expect(xml).to.match(/<node id="w1">.*<data key="inLibrary">true<\/data>/);
        // Without missing works: works and citations only.
        const plain = xmlParse(wvCgGraphML(g));
        expect(plain.filter((e) => e.name === "node").length).to.equal(g.works.length);
        expect(plain.filter((e) => e.name === "edge").length).to.equal(g.edges.length);
    });

    it("CSV: RFC 4180 quoting, CRLF rows, a formula start defused, numbers untouched", () => {
        expect(wvCgCsvCell("plain")).to.equal("plain");
        expect(wvCgCsvCell("a, b")).to.equal("\"a, b\"");
        expect(wvCgCsvCell("say \"hi\"")).to.equal("\"say \"\"hi\"\"\"");
        expect(wvCgCsvCell("two\nlines")).to.equal("\"two\nlines\"");
        expect(wvCgCsvCell("=SUM(A1)")).to.equal("'=SUM(A1)");
        expect(wvCgCsvCell("@cmd")).to.equal("'@cmd");
        expect(wvCgCsvCell("-x")).to.equal("'-x");
        expect(wvCgCsvCell("-1.5")).to.equal("-1.5");
        expect(wvCgCsvCell("-1+A1")).to.equal("'-1+A1");
        expect(wvCgCsvCell("- 1+A1")).to.equal("'- 1+A1");
        expect(wvCgCsvCell("-")).to.equal("-");
        expect(wvCgCsvCell(-3)).to.equal("-3");
        expect(wvCgCsvCell(true)).to.equal("true");
        const g = graph();
        const { nodes, edges } = wvCgCsv(g, { withMissing: true });
        const rows = nodes.split("\r\n").filter((r) => r);
        // The title with a line break is one quoted cell: rows = header + works + shown missing.
        const records = nodes.match(/\r\n/g) as string[];
        expect(records.length).to.equal(1 + g.works.length + g.missing.length);
        expect(rows[0]).to.equal("id,kind,title,first,year,doi,journal,cluster,inLibrary,libraries,cites,citedBy");
        expect(nodes).to.include("'=SUM(A1) is not a title formula");
        expect(edges.split("\r\n").filter((r) => r).length).to.equal(1 + g.edges.length + g.missing.reduce((s, m) => s + m.citers.length, 0));
    });

    it("RIS: one record per missing work, its fields on one line each, the caller's title and entry text", () => {
        const g = graph();
        const list = g.missing.concat(g.below);
        const ris = wvCgRis(list, (m) => m.first === "zed" ? { title: "Theory of capillary waves", text: "[3] Zed, A. (1999)\nTheory of capillary waves." } : null);
        const recs = ris.split("ER  - ").filter((r) => r.trim());
        expect(recs.length).to.equal(list.length);
        expect(ris).to.include("TY  - GEN\r\nTI  - Theory of capillary waves\r\nAU  - Zed\r\nPY  - 1999\r\nDO  - 10.9999/z9\r\nN1  - [3] Zed, A. (1999) Theory of capillary waves.\r\nN1  - cited by 2\r\n");
        expect(ris).to.include("AU  - Yu\r\nPY  - 2003\r\nN1  - cited by 1\r\n");
        for (const line of ris.split("\r\n")) if (line) expect(line).to.match(/^[A-Z][A-Z0-9]  - /);
    });
});
