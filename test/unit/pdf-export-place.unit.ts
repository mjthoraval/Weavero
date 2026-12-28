// Node-tier unit test for src/lib/pdf-export-place.ts: where the PDF with its
// outline may not be written (issue #71).
import { expect } from "chai";
import { WV_PDF_LINKED_MS, wvPdfLinkedTwin, wvPdfPlaceRefusal, wvPdfWithExtension, wvPdfWriteRefusal, wvPdfSamePath } from "../../src/lib/pdf-export-place";

const P = { source: "/z/storage/AAAA1111/a.pdf", linked: ["/papers/b.pdf"], linkedBase: "/linked", dataDir: "/z", caseSensitive: true };

describe("pdf-export-place", () => {
    it("refuses the original, a linked file, the linked files' folder and Zotero's folder", () => {
        expect(wvPdfPlaceRefusal("/z/storage/AAAA1111/a.pdf", P)).to.equal("original");
        expect(wvPdfPlaceRefusal("/papers/b.pdf", P)).to.equal("linked");
        expect(wvPdfPlaceRefusal("/linked/new.pdf", P)).to.equal("linked-folder");
        expect(wvPdfPlaceRefusal("/z/new.pdf", P)).to.equal("zotero-folder");
    });
    it("accepts any other place, also beside a folder whose name starts the same", () => {
        for (const d of ["/home/a.pdf", "/zotero/a.pdf", "/linked-2/a.pdf", "/papers/a.pdf"]) expect(wvPdfPlaceRefusal(d, P), d).to.equal(null);
        expect(wvPdfPlaceRefusal("/home/a.pdf", { ...P, linkedBase: "" })).to.equal(null);
    });
    it("compares as the system does: case, slashes, composed accents", () => {
        const win = { source: "C:\\Z\\é.pdf", linked: [], linkedBase: "D:\\Linked\\", dataDir: "E:\\", caseSensitive: false };
        expect(wvPdfPlaceRefusal("c:/z/E\u0301.PDF", win)).to.equal("original");
        expect(wvPdfPlaceRefusal("d:\\LINKED\\x.pdf", win)).to.equal("linked-folder");
        expect(wvPdfPlaceRefusal("E:\\x.pdf", win)).to.equal("zotero-folder");
        expect(wvPdfPlaceRefusal("/z/storage/AAAA1111/A.pdf", { ...P, dataDir: "/other" })).to.equal(null);
    });
    it("adds the .pdf ending only when it is missing", () => {
        expect(["/a/b", "/a/b.pdf", "/a/b.PDF", "/a/b.v2"].map(wvPdfWithExtension)).to.deep.equal(["/a/b.pdf", "/a/b.pdf", "/a/b.PDF", "/a/b.v2.pdf"]);
    });

    describe("a linked file under another path, when a file is about to be replaced", () => {
        const D = { size: 10, lastModified: 5, creationTime: 3 };
        type Look = typeof D | { size: number; lastModified: number } | "absent" | "unknown";
        /** `files`: what each path answers (none = absent); `asked`: the paths looked at, in order. */
        const twin = async (dest: string, d: Exclude<Look, string>, linked: string[], files: Record<string, Look>, o: { real?: string; tick?: number } = {}) => {
            const asked: string[] = []; let t = 0;
            const why = await wvPdfLinkedTwin(dest, d, linked, { look: async (p) => { asked.push(p); return files[p] || "absent"; }, real: (p) => o.real || p, now: () => (t += o.tick || 0) });
            return [why, asked];
        };
        it("the same file: refused, those of that name looked at first", async () => {
            expect(await twin("S:\\r\\b.pdf", D, ["P:\\x.pdf", "P:\\B.pdf"], { "P:\\B.pdf": { ...D } })).to.deep.equal(["linked", ["P:\\B.pdf"]]);
            expect((await twin("/real/y.pdf", D, ["/l/x.pdf"], { "/l/x.pdf": { ...D } }))[0]).to.equal("linked");
        });
        it("another file, or one that is not there: nothing", async () => {
            expect((await twin("/r/y.pdf", D, ["/l/x.pdf", "/l/z.pdf", "/l/w.pdf"], { "/l/x.pdf": { ...D, size: 11 }, "/l/z.pdf": { ...D, creationTime: 4 } }))[0]).to.equal(null);
        });
        it("no creation time: the link's target decides, and a possible copy is refused as not sure", async () => {
            const d = { size: 10, lastModified: 5 }, files = { "/l/x.pdf": d };
            expect((await twin("/r/y.pdf", d, ["/l/x.pdf"], files, { real: "/r/y.pdf" }))[0]).to.equal("linked");
            expect((await twin("/r/y.pdf", d, ["/l/x.pdf"], files))[0]).to.equal("unsure");
        });
        // Zotero 10 on macOS (Gecko 140): the creation time of a link is the link's own, its size and date the file's.
        // The linked file was replaced (GitHub's Mac, 2026-12-24).
        it("a link whose creation time is its own: its target decides", async () => {
            const link = { ...D, creationTime: 9 };
            expect((await twin("/r/y.pdf", D, ["/l/x.pdf"], { "/l/x.pdf": link }, { real: "/r/y.pdf" }))[0]).to.equal("linked");
            expect((await twin("/R/y.pdf", D, ["/l/x.pdf"], { "/l/x.pdf": link }, { real: "/r/y.pdf" }))[0], "macOS: the case of a name").to.equal("linked");
            // Its target under a second path (a hard link, a second mount): the target's own time.
            expect((await twin("/r/y.pdf", D, ["/l/x.pdf"], { "/l/x.pdf": link, "/m/y.pdf": { ...D } }, { real: "/m/y.pdf" }))[0]).to.equal("linked");
            expect((await twin("/r/y.pdf", D, ["/l/x.pdf"], { "/l/x.pdf": link, "/m/y.pdf": { ...D, creationTime: 4 } }, { real: "/m/y.pdf" }))[0], "another file").to.equal(null);
            expect((await twin("/r/y.pdf", D, ["/l/x.pdf"], { "/l/x.pdf": link, "/m/y.pdf": "unknown" }, { real: "/m/y.pdf" }))[0]).to.equal("unsure");
        });
        it("no answer: refused at once, the other files not waited for", async () => {
            expect(await twin("/r/y.pdf", D, ["/net/a.pdf", "/net/b.pdf"], { "/net/a.pdf": "unknown", "/net/b.pdf": "unknown" })).to.deep.equal(["unsure", ["/net/a.pdf"]]);
        });
        it("a Windows drive or share that is not connected: refused for a file of that name only", async () => {
            expect(await twin("S:\\r\\b.pdf", D, ["P:\\p\\b.pdf"], {})).to.deep.equal(["unsure", ["P:\\p\\b.pdf", "P:\\"]]);
            expect((await twin("S:\\r\\b.pdf", D, ["\\\\nas\\s\\b.pdf"], {}))[1]).to.deep.equal(["\\\\nas\\s\\b.pdf", "\\\\nas\\s\\"]);
            expect((await twin("S:\\r\\b.pdf", D, ["P:\\p\\b.pdf"], { "P:\\": { size: 0, lastModified: 1 } }))[0]).to.equal(null);
            expect((await twin("S:\\r\\b.pdf", D, ["P:\\p\\c.pdf"], {}))[0]).to.equal(null);
        });
        it("too many files for the time there is: refused", async () => {
            expect((await twin("/r/y.pdf", D, ["/a.pdf", "/b.pdf", "/c.pdf"], {}, { tick: WV_PDF_LINKED_MS / 2 }))[0]).to.equal("unsure");
        });
        it("the same size but another date: another file, also without a creation time", async () => {
            expect((await twin("/r/y.pdf", { size: 10, lastModified: 5 }, ["/l/x.pdf"], { "/l/x.pdf": { size: 10, lastModified: 6 } }))[0]).to.equal(null);
            expect(wvPdfSamePath("", "", true)).to.equal(false);
        });
    });

    it("says in plain words why the file could not be written, and nothing when it does not know", () => {
        const full = "Could not write to `/x/a.tmp': failed to write chunk; the file may be corrupt (NS_ERROR_FILE_NO_DEVICE_SPACE)";
        expect(wvPdfWriteRefusal(full, false)).to.equal("full");
        expect(wvPdfWriteRefusal(full, true)).to.equal("full");
        expect(wvPdfWriteRefusal("NotAllowedError Could not open the file at /x/a.tmp", false)).to.equal("access");
        expect(wvPdfWriteRefusal("Could not move `/x/a.tmp' to `/x/a.pdf' (NS_ERROR_FAILURE)", true)).to.equal("busy");
        expect(wvPdfWriteRefusal("Could not move `/x/a.tmp' to `/x/a.pdf' (NS_ERROR_FAILURE)", false)).to.equal(null);
    });
});
