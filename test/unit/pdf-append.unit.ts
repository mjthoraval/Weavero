// Node-tier unit test for src/lib/pdf-append.ts, candidate (c) of the writer
// comparison of issue #71 (K3): an outline added to a PDF after its last byte.
// Every PDF here is built by the test itself. The output is read back by the
// file's own strict reader AND by plain text searches, not by a second PDF
// library: the comparison harness did that part (pdf.js and poppler, 2026-12-22).
import { expect } from "chai";
// @ts-ignore -- Node's own module (tsconfig types the Zotero runner's world).
import { deflateSync, inflateSync } from "node:zlib";
import { WvPdfRefusal, wvPdfOutlineUpdate, wvPdfSignatureMarks, wvReadPdf, wvSameBytes, wvPakoInflate } from "../../src/lib/pdf-append";
import { wvPdfOutline } from "../../src/lib/pdf-outline-map";
import type { WvOutlineEntry } from "../../src/lib/pdf-outline-map";

const inflate = (d: Uint8Array, max: number) => {
    try { return new Uint8Array(inflateSync(d, { maxOutputLength: max })); }
    catch (e) { if ((e as { code?: string }).code === "ERR_BUFFER_TOO_LARGE") return null; throw e; }
};
const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const text = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join("");

interface Opts { cat?: string; page?: (i: number) => string; count?: number; trailer?: string; more?: string[]; rootGen?: number; size?: number }
/** The objects of a 3-page PDF: 1 = catalog, 2 = page tree, 3-5 = pages, then `more`. */
function objects(o: Opts): string[] {
    return ["<</Type/Catalog/Pages 2 0 R" + (o.cat || "") + ">>",
        "<</Type/Pages/Kids[3 0 R 4 0 R 5 0 R]/Count " + (o.count ?? 3) + "/MediaBox[0 0 600 800]>>",
        ...[0, 1, 2].map((i) => "<</Type/Page/Parent 2 0 R" + (o.page ? o.page(i) : "") + ">>"), ...(o.more || [])];
}
function tablePdf(o: Opts = {}): Uint8Array {
    let s = "%PDF-1.4\n";
    const at: number[] = [], objs = objects(o), gen = (i: number) => i ? 0 : o.rootGen || 0;
    objs.forEach((body, i) => { at.push(s.length); s += (i + 1) + " " + gen(i) + " obj\n" + body + "\nendobj\n"; });
    const x = s.length;
    s += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n"
        + at.map((a, i) => String(a).padStart(10, "0") + " " + String(gen(i)).padStart(5, "0") + " n \n").join("");
    return bytes(s + "trailer\n<</Size " + (o.size ?? objs.length + 1) + "/Root 1 " + gen(0) + " R" + (o.trailer || "") + ">>\nstartxref\n" + x + "\n%%EOF\n");
}
/** The same PDF with its objects in an object stream and a cross-reference stream (Flate, PNG "up" rows). */
function streamPdf(o: Opts = {}): Uint8Array {
    const objs = objects(o);
    let head = "", body = "";
    objs.forEach((b, i) => { head += (i + 1) + " " + body.length + " "; body += b + "\n"; });
    const os = objs.length + 1, xr = os + 1;
    const z = text(deflateSync(bytes(head + body)));
    let s = "%PDF-1.5\n";
    const osAt = s.length;
    s += os + " 0 obj\n<</Type/ObjStm/N " + objs.length + "/First " + head.length + "/Length " + z.length + "/Filter/FlateDecode>>\nstream\n" + z + "\nendstream\nendobj\n";
    const x = s.length;
    const rows = [[0, 0, 0, 255], ...objs.map((_, i) => [2, 0, os, i]), [1, osAt >> 8, osAt & 255, 0], [1, x >> 8, x & 255, 0]];
    const up = rows.flatMap((r, i) => [2, ...r.map((v, k) => (v - (i ? rows[i - 1][k] : 0)) & 255)]);
    const d = text(deflateSync(Uint8Array.from(up)));
    return bytes(s + xr + " 0 obj\n<</Type/XRef/Size " + (o.size ? o.size + "/Index[0 " + (xr + 1) + "]" : xr + 1) + "/W[1 2 1]/Root 1 0 R" + (o.trailer || "")
        + "/Filter/FlateDecode/DecodeParms<</Predictor 12/Columns 4>>/Length " + d.length + ">>\nstream\n" + d + "\nendstream\nendobj\nstartxref\n" + x + "\n%%EOF");
}
const ENTRIES: WvOutlineEntry[] = [
    { title: "1 Drop (impact)", indentLevel: 0, position: { pageIndex: 0, rects: [[72, 700, 200, 714]] } },
    { title: "Écoulement", indentLevel: 1, position: { pageIndex: 1, rects: [[72, 500, 200, 514]] } },
    { title: "𝑅𝑒", indentLevel: 1, url: "https://example.org/é" }];
/** The whole new file. */
function add(pdf: Uint8Array, entries = ENTRIES): Uint8Array {
    const file = wvReadPdf(pdf, inflate);
    const tail = wvPdfOutlineUpdate(file, wvPdfOutline(entries, file.pages));
    const out = new Uint8Array(pdf.length + tail.length);
    out.set(pdf);
    out.set(tail, pdf.length);
    return out;
}
function refusal(pdf: Uint8Array): string {
    try { wvReadPdf(pdf, inflate); }
    catch (e) { return e instanceof WvPdfRefusal ? e.code : "NOT A REFUSAL: " + String(e as Error); }
    return "accepted";
}

describe("pdf-append: what is written", () => {
    for (const [kind, make] of [["table", tablePdf], ["stream", streamPdf]] as const) {
        it("adds an outline after the file's own bytes, which stay as they are (" + kind + ")", () => {
            const pdf = make(), out = add(pdf);
            expect(text(out.subarray(0, pdf.length)) === text(pdf)).to.equal(true);
            const again = wvReadPdf(out, inflate);
            expect(again.hadOutline).to.equal(true);
            expect(again.pages).to.deep.equal(wvReadPdf(pdf, inflate).pages);
            const tail = text(out.subarray(pdf.length));
            expect(tail).to.contain("/Title (1 Drop \\(impact\\))").and.to.contain("/Dest[3 0 R/XYZ 72 714 null]");
            expect(tail).to.contain("/Title <FEFF00C9").and.to.contain("/Dest[4 0 R/XYZ 72 514 null]");
            expect(tail).to.contain("/Title <FEFFD835DC45D835DC52>").and.to.contain("/URI (https://example.org/%C3%A9)");
            expect(tail).to.contain("/Count -2").and.to.contain("/Count 1>>");
            // The new section is of the same kind as the file's last one.
            expect(/\nxref\n/.test(tail)).to.equal(kind === "table");
            expect(tail.includes("/Type/XRef")).to.equal(kind === "stream");
        });
        it("can be written again on its own output (" + kind + ")", () => {
            const once = add(make()), twice = add(once, [ENTRIES[0]]);
            expect(text(twice.subarray(0, once.length)) === text(once)).to.equal(true);
            expect(wvReadPdf(twice, inflate).hadOutline).to.equal(true);
        });
    }
    it("replaces the outline the PDF had, whatever its form, and keeps the rest of the catalog", () => {
        for (const own of ["/Outlines 2 0 R", "/Outlines<</First 3 0 R>>", "/Outlines null"]) {
            const pdf = tablePdf({ cat: "/Lang(a /Outlines 9 0 R)" + own + "/PageMode/UseThumbs" });
            const tail = text(add(pdf).subarray(pdf.length));
            expect(tail, own).to.contain("/Lang(a /Outlines 9 0 R)\n/PageMode/UseThumbs\n/Outlines 6 0 R>>");
        }
    });
    it("keeps the catalog's generation number and the document's identifier", () => {
        const pdf = tablePdf({ rootGen: 2, trailer: "/ID[<AB><CD>]" });
        const tail = text(add(pdf).subarray(pdf.length));
        expect(tail).to.match(/^1 2 obj\n/).and.to.contain("/Root 1 2 R").and.to.match(/\/ID\[<AB><[0-9A-F]{32}>\]/);
    });
    it("reads the visible box and the rotation a page inherits", () => {
        const pdf = tablePdf({ page: (i) => ["/Rotate 90", "/CropBox[500 700 50 -60]", "/CropBox[1 1 1 1]"][i] });
        expect(wvReadPdf(pdf, inflate).pages).to.deep.equal([
            { view: [0, 0, 600, 800], rotate: 90 }, { view: [50, 0, 500, 700], rotate: 0 }, { view: [0, 0, 600, 800], rotate: 0 }]);
    });
    it("keeps the title and author a trailer holds itself, and an identifier it refers to", () => {
        const tail = (o: Opts) => { const pdf = tablePdf(o); return text(add(pdf).subarray(pdf.length)); };
        expect(tail({ trailer: "/Info<</Title(My \\) title)/Author(Ann)>>" })).to.contain("/Info <</Title(My \\) title)/Author(Ann)>>");
        expect(tail({ trailer: "/ID 6 0 R", more: ["[<AB><CD>]"] })).to.match(/\/ID\[<AB><[0-9A-F]{32}>\]/);
        expect(tail({ trailer: "/ID[6 0 R 6 0 R]", more: ["<AB>"] })).to.match(/\/ID\[<AB><[0-9A-F]{32}>\]/);
        const s = streamPdf({ trailer: "/Info<</Title(Mine)>>" });
        expect(text(add(s).subarray(s.length))).to.contain("/Info <</Title(Mine)>>");
    });
    it("writes a web link that holds half a surrogate pair", () => {
        const pdf = tablePdf();
        expect(text(add(pdf, [{ title: "x", url: "https://e.org/\ud800" }]).subarray(pdf.length))).to.contain("/URI (https://e.org/%EF%BF%BD)");
    });
    it("holds a long and a very deep outline", () => {
        const deep = Array.from({ length: 3000 }, (_, i) => ({ ...ENTRIES[0], indentLevel: i }));
        expect(wvReadPdf(add(tablePdf(), deep), inflate).hadOutline).to.equal(true);
    });
    it("reads a catalog with true, false, a comment and brackets in a string, and copies them", () => {
        for (const cat of ["/MarkInfo<</Marked true/Suspects false>>", "/Lang(a (b) c)", " % a note\n/Lang(en)", "/X 3%a note\n/Lang(en)"]) {
            const pdf = tablePdf({ cat });
            expect(refusal(pdf), cat).to.equal("accepted");
            expect(text(add(pdf).subarray(pdf.length)), cat).to.contain(cat.includes("%") ? "/Lang(en)" : cat);
        }
    });
    it("leaves out a page box with nothing in it; starts on a new line; gives each version its identifier", () => {
        const page = (i: number) => ["/MediaBox[0 0 0 0]", "/CropBox[700 0 900 100]", ""][i], whole = { view: [0, 0, 600, 800], rotate: 0 };
        expect(wvReadPdf(tablePdf({ page }), inflate).pages).to.deep.equal([whole, whole, whole]);
        const s = streamPdf();
        expect(text(add(s).subarray(s.length))).to.match(/^\n1 0 obj\n/);
        const tail = (trailer: string, title: string) => { const pdf = tablePdf({ trailer }); return text(add(pdf, [{ ...ENTRIES[0], title }]).subarray(pdf.length)); };
        expect(tail("/ID[<AB>]", "A")).to.not.contain("/ID");
        const id = (title: string) => (/\/ID\[<AB><([0-9A-F]{32})>\]/.exec(tail("/ID[<AB><CD>]", title)) || [])[1];
        expect(id("A")).to.be.a("string").and.to.not.equal(id("B"));
    });
});

describe("pdf-append: what is refused", () => {
    it("says why", () => {
        expect(refusal(bytes("hello"))).to.equal("not-pdf");
        expect(refusal(bytes("junk\n" + text(tablePdf())))).to.equal("unsupported");
        expect(refusal(tablePdf({ trailer: "/Encrypt 2 0 R" }))).to.equal("encrypted");
        expect(refusal(streamPdf({ trailer: "/Encrypt 2 0 R" }))).to.equal("encrypted");
        expect(refusal(tablePdf({ more: ["<</Type/Sig/ByteRange[0 1 2 3]>>"] }))).to.equal("signed");
        expect(refusal(tablePdf({ cat: "/Perms<</DocMDP 6 0 R>>", more: ["<</Type/Sig/ByteRange[0 1 2 3]>>"] }))).to.equal("certified");
        expect(refusal(tablePdf({ cat: "/AcroForm<</XFA(x)>>" }))).to.equal("xfa");
        expect(refusal(tablePdf({ cat: "/AcroForm<</Fields[]>>" }))).to.equal("accepted");
    });
    it("refuses a page tree that miscounts, and an object that is not where the file says", () => {
        expect(refusal(tablePdf({ count: 4 }))).to.equal("damaged");
        expect(refusal(bytes(text(tablePdf()).replace("4 0 obj", "7 0 obj")))).to.equal("damaged");
        expect(refusal(bytes(text(tablePdf()).replace(/\n/g, "\r\n")))).to.equal("damaged");   // a text-mode transfer
    });
    it("refuses a page that is not one, and an object without its end", () => {
        const change = (from: string, to: string) => refusal(bytes(text(tablePdf({ more: ["<</Length 3>>"] })).replace(from, to)));
        expect(change("/Kids[3 0 R", "/Kids[6 0 R")).to.equal("damaged");
        expect(change("/Pages 2 0 R", "/Pages 3 0 R")).to.equal("damaged");
        expect(change("endobj\n3 0 obj", "end)bj\n3 0 obj")).to.equal("damaged");
    });
    it("reads the unused numbers that macOS lists in use at offset 0 as absent", () => {
        const pdf = tablePdf({ more: ["<</Unused true>>"] });
        const entry = text(pdf).indexOf("6 0 obj");
        const quartz = bytes(text(pdf).replace(String(entry).padStart(10, "0") + " 00000 n", "0000000000 00000 n"));
        expect(text(quartz) === text(pdf)).to.equal(false);
        expect(wvReadPdf(add(quartz), inflate).hadOutline).to.equal(true);
    });
    it("refuses object numbers so high that other viewers cannot open the copy", () => {
        // Checked 2026-12-22: Ghostscript opens a copy numbered from 1,000,000, not from 4,000,000 (pdf.js opens any).
        for (const make of [tablePdf, streamPdf]) {
            expect(refusal(make({ size: 900_000 }))).to.equal("accepted");
            for (const size of [1_000_001, 100_000_000, 999_999_999_999_999]) expect(refusal(make({ size })), String(size)).to.equal("too-large");
        }
        const file = wvReadPdf(tablePdf({ size: 999_999 }), inflate);
        expect(() => wvPdfOutlineUpdate(file, wvPdfOutline(ENTRIES, file.pages))).to.throw(WvPdfRefusal, "too-large");
    });
    /** A PDF whose cross-reference stream is `dict` over `data`. */
    const xrefOnly = (dict: string, data: Uint8Array) => {
        const d = text(deflateSync(data)), head = "%PDF-1.5\n";
        return bytes(head + "1 0 obj\n<</Type/XRef" + dict + "/Filter/FlateDecode/Length " + d.length + ">>\nstream\n" + d + "\nendstream\nendobj\nstartxref\n" + head.length + "\n%%EOF");
    };
    it("stops at a structure made to fill the memory", () => {
        const t0 = Date.now();
        expect(refusal(xrefOnly("/Size 9/W[1 2 1]", new Uint8Array(300 * 1024 * 1024)))).to.equal("too-large");
        expect(refusal(xrefOnly("/Size 9/W[0 0 0]/Index[0 99999999]", new Uint8Array(4)))).to.equal("damaged");
        expect(refusal(xrefOnly("/Size 9/W[1 0 0]", new Uint8Array(50_000_000)))).to.equal("damaged");
        expect(refusal(xrefOnly("/Size 9/W[1 0 0]/Index[0 50000000]", new Uint8Array(50_000_000)))).to.equal("too-large");
        expect(Date.now() - t0).to.be.below(8000);
        // Its own limit is the line above, not mocha's 2 s (a busy computer takes longer).
    }).timeout(20000);
    it("tells a signature from the word /ByteRange in a stream's data", () => {
        const stream = (s: string) => "<</Length " + s.length + ">>\nstream\n" + s + "\nendstream";
        expect(refusal(tablePdf({ more: ["<</Type/Sig/Byte#52ange[0 1 2 3]>>"] }))).to.equal("signed");
        expect(refusal(tablePdf({ more: ["<</Type/Sig/#42yteRange [0 1 2 3]>>"] }))).to.equal("signed");
        expect(refusal(tablePdf({ more: [stream("(about /ByteRange and /Byte#52ange) Tj")] }))).to.equal("accepted");
        expect(refusal(tablePdf({ more: [stream("/ByteRange"), "<</Type/Sig/ByteRange[0 1 2 3]>>"] }))).to.equal("signed");
        expect(refusal(tablePdf({ more: ["<</ByteRange[0 1 2 3]/Length 2>>\nstream\nab\nendstream"] }))).to.equal("signed");
        // Between two objects: nobody can say what it belongs to.
        const pdf = text(tablePdf()), x = pdf.indexOf("xref\n0 6");
        expect(refusal(bytes(pdf.replace("xref\n0 6", "%/ByteRange\nxref\n0 6").replace("startxref\n" + x, "startxref\n" + (x + 12))))).to.equal("signed");
    });
    /** A hybrid file made in one go (ISO 32000-1, 7.5.8.4): objects 6 and up are "free" in the table and found through /XRefStm. */
    const hybrid = (cat: string, hidden: string[], listed = true) => {
        let s = text(tablePdf({ cat }));
        s = s.slice(0, s.lastIndexOf("\nxref\n") + 1);
        const at = [...s.matchAll(/^\d+ 0 obj/gm)].map((m) => m.index), n = 6 + hidden.length;
        const more = hidden.map((b, i) => { const p = s.length; s += (6 + i) + " 0 obj\n" + b + "\nendobj\n"; return p; });
        const xs = s.length, rows = text(Uint8Array.from(more.flatMap((p) => [1, p >> 8, p & 255, 0])));
        s += n + " 0 obj\n<</Type/XRef/Size " + (n + 1) + "/W[1 2 1]/Index[6 " + hidden.length + "]/Length " + rows.length + ">>\nstream\n" + rows + "\nendstream\nendobj\n";
        const x = s.length, line = (a: number, k: string) => String(a).padStart(10, "0") + (k === "f" ? " 65535 f \n" : " 00000 n \n");
        s += "xref\n0 " + (listed ? n : 6) + "\n" + line(0, "f") + at.map((a) => line(a, "n")).join("") + (listed ? hidden.map(() => line(0, "f")).join("") : "");
        return bytes(s + "trailer\n<</Size " + (n + 1) + "/Root 1 0 R/XRefStm " + xs + ">>\nstartxref\n" + x + "\n%%EOF\n");
    };
    it("sees the objects a hybrid file hides from old viewers", () => {
        for (const listed of [false, true]) {
            const pdf = hybrid("/Outlines 6 0 R", ["<</Type/Outlines/First 7 0 R/Last 7 0 R/Count 1>>", "<</Title(Old)/Parent 6 0 R>>"], listed);
            expect(wvReadPdf(pdf, inflate).hadOutline, "listed as free: " + listed).to.equal(true);
            expect(refusal(hybrid("/AcroForm 6 0 R", ["<</XFA(x)/Fields[]>>"], listed)), "listed as free: " + listed).to.equal("xfa");
        }
    });
    it("refuses the file cut anywhere before its last cross-reference is named", () => {
        for (const pdf of [tablePdf(), streamPdf(), add(tablePdf())]) {
            const end = text(pdf).lastIndexOf("startxref");
            // An earlier version of the file ends there, whole: from its last number to the next object's header.
            const first = text(pdf).indexOf("%%EOF") - 1;
            for (let n = 1; n < end; n++) {
                if (first < end && n >= first && n <= first + 14) continue;
                expect(refusal(pdf.subarray(0, n)), "cut at " + n + " of " + pdf.length).to.not.equal("accepted");
            }
        }
    });
    it("does not bring back an object that a later version of the file freed", () => {
        const pdf = tablePdf({ cat: "/Outlines 6 0 R", more: ["<</First 3 0 R>>"] }), s = text(pdf);
        const x = s.length, prev = s.slice(s.lastIndexOf("startxref") + 10).split("\n")[0];
        const later = s + "xref\n6 1\n0000000000 00001 f \ntrailer\n<</Size 7/Root 1 0 R/Prev " + prev + ">>\nstartxref\n" + x + "\n%%EOF\n";
        expect(wvReadPdf(pdf, inflate).hadOutline).to.equal(true);
        expect(wvReadPdf(bytes(later), inflate).hadOutline).to.equal(false);
    });

    it("the passes in steps: a mark cut by a step's end is found once, whatever the step", () => {
        const b = bytes("%PDF-1.4 /ByteRange x /Byte#52ange /#42yteRange /Other#20 #".padEnd(90) + "/ByteRange");
        const marks = (step: number) => [...wvPdfSignatureMarks(b, step)].flat().sort((x, y) => x - y);
        for (let step = 1; step < 101; step++) expect(marks(step), "step " + step).to.deep.equal([9, 22, 35, 90]);
    });

    it("the comparison in steps: one changed byte, a missing and an added one are seen, whatever the step", () => {
        const a = bytes("0123456789"), z = bytes("abc"), same = (whole: string, step: number) => [...wvSameBytes(bytes(whole), [a, z], step)].every(Boolean);
        for (let step = 1; step < 15; step++) {
            expect(same("0123456789abc", step)).to.equal(true);
            for (let i = 0; i < 13; i++) expect(same("0123456789abc".slice(0, i) + "?" + "0123456789abc".slice(i + 1), step), i + " " + step).to.equal(false);
            for (const w of ["0123456789ab", "0123456789abcd", ""]) expect(same(w, step)).to.equal(false);
        }
    });
    interface XrefAfter { six?: number[]; w?: string; dict?: string; eol?: string; data?: (rows: number[][]) => Uint8Array }
    /** The 3-page PDF with a cross-reference stream after it, which places objects 1 to 5 again; its first row is object 6's. */
    const xrefAfter = (o: XrefAfter = {}) => {
        const pdf = text(tablePdf()), prev = pdf.lastIndexOf("\nxref\n") + 1;
        const at = [...pdf.matchAll(/^\d+ 0 obj/gm)].map((m) => m.index);
        const rows = [o.six || [0, 0, 0, 1], [0, 0, 0, 255], ...at.map((a) => [1, a >> 8, a & 255, 0])];
        const d = text(o.data ? o.data(rows) : Uint8Array.from(rows.flat()));
        return bytes(pdf + "7 0 obj\n<</Type/XRef/Size 8/W[" + (o.w || "1 2 1") + "]/Index[6 1 0 6]/Root 1 0 R/Prev " + prev + (o.dict || "") + "/Length " + d.length
            + ">>\nstream" + (o.eol || "\n") + d + "\nendstream\nendobj\nstartxref\n" + pdf.length + "\n%%EOF\n");
    };
    it("reads a stream whatever ends the line of its first word, and rows that place no object", () => {
        for (const eol of ["\n", "\r\n", "\r"]) expect(refusal(xrefAfter({ eol })), JSON.stringify(eol)).to.equal("accepted");
        // An unknown kind of row is no object (ISO 32000-1, 7.5.8.3); its byte 10 is data, not a line's end.
        expect(refusal(xrefAfter({ six: [10, 0, 0, 0] }))).to.equal("accepted");
        // A table's free entry names the next free number: not a place.
        const s = text(tablePdf({ more: ["<</Unused true>>"] })), entry = String(s.indexOf("6 0 obj")).padStart(10, "0") + " 00000 n";
        expect(s).to.contain(entry);
        expect(refusal(bytes(s.replace(entry, "0000000003 00001 f")))).to.equal("accepted");
    });
    it("undoes every PNG row filter, reads a filter in a list, and refuses what it does not know", () => {
        /** `rows` as PNG rows of filter `type` (PNG specification, 9.2). */
        const png = (rows: number[][], type: number) => rows.flatMap((r, i) => [type, ...r.map((v, k) => {
            const left = k ? r[k - 1] : 0, up = i ? rows[i - 1][k] : 0, corner = i && k ? rows[i - 1][k - 1] : 0, p = left + up - corner;
            const [a, b, c] = [left, up, corner].map((x) => Math.abs(p - x));
            const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
            return (v - ([0, left, up, (left + up) >> 1, paeth][type] ?? 0)) & 255;
        })]);
        const flate = (type: number, more: number[] = []) => (rows: number[][]) => new Uint8Array(deflateSync(Uint8Array.from([...png(rows, type), ...more])));
        const parms = (p: string) => "/Filter/FlateDecode/DecodeParms<<" + p + "/Columns 4>>", P = parms("/Predictor 15");
        for (const type of [0, 1, 2, 3, 4]) expect(refusal(xrefAfter({ dict: P, data: flate(type) })), "filter " + type).to.equal("accepted");
        expect(refusal(xrefAfter({ dict: P, data: flate(5) })), "no such filter").to.equal("damaged");
        expect(refusal(xrefAfter({ dict: P, data: flate(2, [0]) })), "a cut row").to.equal("damaged");
        expect(refusal(xrefAfter({ dict: "/Filter[/FlateDecode]/DecodeParms[<</Predictor 12/Columns 4>>]", data: flate(2) }))).to.equal("accepted");
        expect(refusal(xrefAfter({ dict: "/Filter[/ASCIIHexDecode/FlateDecode]" }))).to.equal("unsupported");
        expect(refusal(xrefAfter({ dict: "/Filter/LZWDecode" }))).to.equal("unsupported");
        expect(refusal(xrefAfter({ dict: parms("/Predictor 2"), data: flate(2) }))).to.equal("unsupported");
        expect(refusal(xrefAfter({ dict: parms("/Predictor 12/BitsPerComponent 4"), data: flate(2) }))).to.equal("unsupported");
    });
    it("numbers its objects after the highest there is, whatever /Size says, and checks the objects nothing uses", () => {
        const once = text(add(tablePdf(), [ENTRIES[0]]));
        expect(once).to.contain("/Size 8/Root");
        const low = bytes(once.replace("/Size 8/Root", "/Size 2/Root"));
        expect(text(add(low, [ENTRIES[0]]).subarray(low.length))).to.contain("/Outlines 8 0 R");
        expect(refusal(tablePdf({ size: -1 }))).to.equal("damaged");
        expect(refusal(bytes(text(tablePdf()).replace("/Size 6", "/Sise 6")))).to.equal("damaged");
        expect(refusal(bytes(text(tablePdf({ more: ["<</Unused true>>"] })).replace("6 0 obj", "9 0 obj")))).to.equal("damaged");
    });
    it("refuses a chain that turns in a circle, a stream that is not what it says, a page listed twice", () => {
        const x = text(tablePdf()).lastIndexOf("\nxref\n") + 1;
        const change = (pdf: Uint8Array, from: string, to: string) => { expect(text(pdf)).to.contain(from); return refusal(bytes(text(pdf).replace(from, to))); };
        expect(refusal(tablePdf({ trailer: "/Prev " + x })), "a circle").to.equal("damaged");
        expect(refusal(tablePdf({ cat: "/AcroForm 6 0 R", more: ["7 0 R", "6 0 R"] })), "references in a circle").to.equal("damaged");
        expect(refusal(xrefAfter({ dict: "/XRefStm " + x })), "/XRefStm in a stream").to.equal("damaged");
        expect(change(xrefAfter(), "/Type/XRef", "/Type/XReg")).to.equal("damaged");
        expect(change(xrefAfter(), "endstream", "endstrXam")).to.equal("damaged");
        const wide = (rows: number[][]) => Uint8Array.from(rows.flatMap(([t, a, b, g]) => [t, 0, 0, 0, 0, 0, 0, 0, a, b, g]));
        expect(refusal(xrefAfter({ w: "1 9 1", data: wide })), "a field of 9 bytes").to.equal("damaged");
        expect(change(streamPdf(), "/Type/ObjStm", "/Type/ObjStx")).to.equal("damaged");
        expect(change(tablePdf(), "/Kids[3 0 R 4 0 R", "/Kids[3 0 R 3 0 R"), "a page twice").to.equal("damaged");
        expect(change(tablePdf(), "/Kids[3 0 R", "/Kids[3 1 R"), "another generation").to.equal("damaged");
        expect(refusal(xrefOnly("/Size 9/W[1 0 0]/Index[" + "0 1000000 ".repeat(11) + "]", new Uint8Array(11_000_000))), "11 million rows").to.equal("too-large");
    }).timeout(20000);
    it("finds the object that holds a /ByteRange, and where its stream ends", () => {
        const stream = (s: string, nl = "\n") => "<</Length " + s.length + ">>" + nl + "stream" + nl + s + nl + "endstream";
        expect(refusal(tablePdf({ more: [stream("a page that ends with /ByteRange", "\r\n")] }))).to.equal("accepted");
        expect(refusal(tablePdf({ more: [stream("/ByteRange in a page's text"), "<</Unused true>>"] }))).to.equal("accepted");
        const pdf = text(tablePdf({ more: [stream("ab")] })), x = pdf.indexOf("xref\n0 7");
        expect(refusal(bytes(pdf.replace("xref\n0 7", "%/ByteRange\nxref\n0 7").replace("startxref\n" + x, "startxref\n" + (x + 12))))).to.equal("signed");
        expect([...wvPdfSignatureMarks(bytes("%" + "ByteRange".padEnd(26) + "#"))].flat(), "the word without its slash").to.deep.equal([]);
    });
    it("a hybrid file's stream replaces neither a later version of an object nor one its own table places", () => {
        const pdf = hybrid("/Outlines 6 0 R", ["<</Type/Outlines/First 3 0 R>>"]), s = text(pdf);
        const prev = s.slice(s.lastIndexOf("startxref") + 10).split("\n")[0], body = "6 0 obj\n<</Type/Outlines>>\nendobj\n";
        const later = s + body + "xref\n6 1\n" + String(s.length).padStart(10, "0") + " 00000 n \ntrailer\n<</Size 8/Root 1 0 R/Prev " + prev + ">>\nstartxref\n" + (s.length + body.length) + "\n%%EOF\n";
        expect(wvReadPdf(pdf, inflate).hadOutline).to.equal(true);
        expect(wvReadPdf(bytes(later), inflate).hadOutline).to.equal(false);
        // The table places object 6; the stream says one byte off.
        const row = s.lastIndexOf("0000000000 65535 f \n"), lo = s.indexOf("stream\n\x01") + 9;
        const t = s.slice(0, row) + String(s.indexOf("6 0 obj")).padStart(10, "0") + " 00000 n \n" + s.slice(row + 20);
        expect(refusal(bytes(t.slice(0, lo) + String.fromCharCode(t.charCodeAt(lo) ^ 1) + t.slice(lo + 1)))).to.equal("accepted");
    });
    it("refuses what does not read, and reads a file with a comment after its end", () => {
        for (const cat of [" 7 7", "/X foo", "/PageMode/UseNone/PageMode/UseThumbs", "/X" + "[".repeat(150) + "]".repeat(150)]) expect(refusal(tablePdf({ cat })), cat).to.equal("damaged");
        expect(refusal(tablePdf({ cat: "/X" + "[".repeat(90) + "]".repeat(90) }))).to.equal("accepted");
        const s = text(tablePdf({ more: ["<</Unused true>>"] })), entry = String(s.indexOf("6 0 obj")).padStart(10, "0") + " 00000 ";
        expect(s).to.contain(entry + "n");
        expect(refusal(bytes(s.replace(entry + "n", entry + "m")))).to.equal("damaged");
        expect(refusal(bytes(s.replace("0000000000 65535 f", "0000000000 6553x f")))).to.equal("damaged");
        expect(refusal(bytes(s + "% kept in an invented desk\n"))).to.equal("accepted");
    });
});

describe("pdf-append: pako as the inflater", () => {
    const pako = (ended: boolean, err = 0) => ({ Inflate: class {
        onData: (c: Uint8Array) => void = () => {}; err = err; msg = err ? "bad data" : ""; ended = ended;
        push(d: Uint8Array) { this.onData(d.subarray(0, 2)); this.onData(d.subarray(2)); return true; }
    } });
    it("joins the pieces, stops over the limit, and throws on bad or cut data", () => {
        const d = bytes("abcde");
        expect(text(wvPakoInflate(pako(true))(d, 5) as Uint8Array)).to.equal("abcde");
        expect(wvPakoInflate(pako(true))(d, 4)).to.equal(null);
        expect(() => wvPakoInflate(pako(false))(d, 5)).to.throw("incomplete compressed data");
        expect(() => wvPakoInflate(pako(true, -3))(d, 5)).to.throw("bad data");
    });
});
