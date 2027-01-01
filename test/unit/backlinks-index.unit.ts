// Node-tier tests of what the backlinks index reads in a note (src/modules/backlinks.ts): the places of the citations and quotes, and a
// quote whose annotation comes after the note. In Zotero: test/backlinks.spec.js.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const enc = (o: unknown): string => encodeURIComponent(JSON.stringify(o));
const BASE = "http://zotero.org/users/1/items/";
const cite = (key: string): string => '<span class="citation" data-citation="' + enc({ citationItems: [{ uris: [BASE + key] }], properties: {} }) + '">(<span class="citation-item">Smith, 2020</span>)</span>';
const quote = (key: string): string => '<span class="highlight" data-annotation="' + enc({ attachmentURI: BASE + "PDFPDFPD", annotationKey: key, citationItem: { uris: [BASE + "PAPERPAP"] } }) + '">“words”</span>';

describe("backlinks: what is read in a note", function () {
    this.timeout(60000);   // the module is read here, slow on a busy machine
    const had = { Zotero: G.Zotero, Services: G.Services };
    let M: any, items: Map<number, any>;
    const put = (id: number, key: string, more: object = {}): any => {
        const it = { id, key, libraryID: 1, parentItemID: null, deleted: false, isAnnotation: () => false, isNote: () => false, isRegularItem: () => false, ...more };
        items.set(id, it);
        return it;
    };
    before(async () => {
        G.Services = { ...(had.Services || {}), prefs: { getDefaultBranch: () => ({}) } };
        G.Zotero = {
            debug() {}, logError(e: unknown) { throw e; }, locale: "en-US", isWin: true,
            Prefs: { get: () => undefined },
            Items: {
                get: (id: number) => items.get(id) || false,
                getIDFromLibraryAndKey: (lib: number, key: string) => [...items.values()].find((x) => x.libraryID === lib && x.key === key)?.id || false,
                getLibraryAndKeyFromID: (id: number) => { const x = items.get(id); return x ? { libraryID: x.libraryID, key: x.key } : false; },
            },
            Libraries: { userLibraryID: 1 }, Groups: { getLibraryIDFromGroupID: () => false, getGroupIDFromLibraryID: () => false },
            URI: { getURIItemLibraryKey: (uri: string) => ({ libraryID: 1, key: uri.split("/").pop() }) },
        };
        M = await import("../../src/modules/backlinks");
    });
    after(() => { for (const k of ["Zotero", "Services"] as const) if (had[k] === undefined) delete G[k]; else G[k] = had[k]; });
    beforeEach(() => { items = new Map(); });

    it("an İ (two characters in lower case) before them hides no citation, no quote, and no link's own text is a second link", () => {
        for (const start of ["Istanbul ", "İstanbul ", "İİİ İnalcık "]) {
            const html = "<p>" + start + cite("PAPERPAP") + " and " + quote("ANNOTATI") + "</p>", refs = M.wvBlExtractRefs(html);
            expect(refs.map((r: any) => [r.ref, r.at, html.startsWith("<span class=", r.at)]), start).to.deep.equal([["citation", html.indexOf("<span"), true], ["quote", html.indexOf('<span class="highlight"'), true]]);
            const url = "zotero://select/library/items/PAPERPAP", link = "<p>" + start + '<a href="' + url + '">' + url + "</a></p>";
            expect(M.wvBlExtractLinks(link, true).map((l: any) => [l.url, l.at]), start).to.deep.equal([[url, link.indexOf(url)]]);
        }
    });

    for (const [how, text] of [["a quote", () => "<p>" + quote("ANNOTATI") + "</p>"], ["a link", () => '<p><a href="zotero://open-pdf/library/items/PDFPDFPD?annotation=ANNOTATI">here</a></p>']] as const) {
        it(how + " read before its annotation is here: at the file, then at the annotation when it comes, and at the file no more", () => {
            const plugin = Object.defineProperties({ _wvResolveByKey: (at: any, lib: number, key: string) => at(lib, key) }, M.backlinksMethods) as any;
            put(1, "PAPERPAP", { isRegularItem: () => true });
            put(2, "PDFPDFPD", { parentItemID: 1 });
            plugin._wvBlIndexSource(put(3, "NOTENOTE", { isNote: () => true, getNote: text }));
            const at = () => ["PDFPDFPD", "ANNOTATI"].map((k) => (plugin._wvBl().byTarget.get("1/" + k) || []).length);
            expect(at(), "the note alone").to.deep.equal([1, 0]);
            const ann = put(4, "ANNOTATI", { parentItemID: 2, isAnnotation: () => true });
            expect([plugin._wvLkHeal(ann), ...at()], "its annotation came").to.deep.equal([true, 0, 1]);
            expect(plugin._wvBl().brokenByKey.size, "nothing waits any more").to.equal(0);
            // Another annotation of the file, and the note gone.
            expect(plugin._wvLkHeal(put(5, "OTHEROTH", { parentItemID: 2, isAnnotation: () => true }))).to.equal(false);
            plugin._wvBlDropSource(3);
            expect(at()).to.deep.equal([0, 0]);
        });
    }
});
