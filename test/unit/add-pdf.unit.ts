// Node-tier unit tests for src/lib/add-pdf.ts: Add to My Library brings the PDF (brief addpdf140; MJT
// 2026-12-21 20:12 "Full Text + browser + fold (Recommended)") -- the browser page when Zotero found no PDF,
// and the fold's watch list (the in-Zotero guard is test/add-pdf.spec.js).
import { expect } from "chai";
import {
    WV_AP_WATCH_MS, WV_AP_SINCE_SLACK_MS, wvApWatchEntry, wvApPrune, wvApMatch, wvApBrowserUrl, wvApSqlUtcMs,
} from "../../src/lib/add-pdf";

describe("lib/add-pdf — the fold's watch list", () => {
    const T0 = Date.UTC(2026, 11, 21, 19, 1, 44);
    const w = wvApWatchEntry(68137, 1, "https://doi.org/10.1016/J.IJHEATFLUIDFLOW.2006.10.004", T0)!;

    it("an Add with a DOI is watched for ten minutes; without a DOI it is not", () => {
        expect(w).to.deep.equal({ itemID: 68137, libraryID: 1, doi: "10.1016/j.ijheatfluidflow.2006.10.004", since: T0, until: T0 + WV_AP_WATCH_MS });
        expect(WV_AP_WATCH_MS).to.equal(600000);
        expect(wvApWatchEntry(5, 1, "", T0)).to.equal(null);
        expect(wvApWatchEntry(5, 1, "not a doi", T0)).to.equal(null);
        expect(wvApWatchEntry(0, 1, "10.5555/x", T0)).to.equal(null);
    });

    it("the Connector's copy one minute later: same library, same DOI written otherwise -- folded", () => {
        const c = { id: 68138, libraryID: 1, doi: "doi:10.1016/j.IJHEATFLUIDFLOW.2006.10.004", addedMs: T0 + 61000 };
        expect(wvApMatch([w], c, T0 + 62000)).to.equal(w);
    });

    it("never: the item itself, another library, another DOI, no DOI, after ten minutes", () => {
        const base = { id: 68138, libraryID: 1, doi: w.doi, addedMs: T0 + 1000 };
        expect(wvApMatch([w], Object.assign({}, base, { id: 68137 }), T0 + 2000), "itself").to.equal(null);
        expect(wvApMatch([w], Object.assign({}, base, { libraryID: 2 }), T0 + 2000), "another library").to.equal(null);
        expect(wvApMatch([w], Object.assign({}, base, { doi: "10.1016/j.other.1" }), T0 + 2000), "another DOI").to.equal(null);
        expect(wvApMatch([w], Object.assign({}, base, { doi: "" }), T0 + 2000), "no DOI").to.equal(null);
        expect(wvApMatch([w], base, T0 + WV_AP_WATCH_MS), "time over").to.equal(null);
        expect(wvApMatch([w], base, T0 + WV_AP_WATCH_MS - 1), "just in time").to.equal(w);
    });

    it("the user's own older item with that DOI is never merged; a copy saved while Zotero looked still is", () => {
        const older = { id: 500, libraryID: 1, doi: w.doi, addedMs: T0 - WV_AP_SINCE_SLACK_MS - 1 };
        expect(wvApMatch([w], older, T0 + 1000)).to.equal(null);
        const during = { id: 68138, libraryID: 1, doi: w.doi, addedMs: T0 - 30000 };
        expect(wvApMatch([w], during, T0 + 1000)).to.equal(w);
    });

    it("two Adds of one DOI watched: the latest wins; pruning drops the old and a given item", () => {
        const w2 = wvApWatchEntry(68141, 1, w.doi, T0 + 120000)!;
        const c = { id: 68150, libraryID: 1, doi: w.doi, addedMs: T0 + 130000 };
        expect(wvApMatch([w, w2], c, T0 + 130000)).to.equal(w2);
        expect(wvApPrune([w, w2], T0 + WV_AP_WATCH_MS + 1)).to.deep.equal([w2]);
        expect(wvApPrune([w, w2], T0 + 1, 68141)).to.deep.equal([w]);
        expect(wvApPrune([], T0)).to.deep.equal([]);
    });

    it("Zotero's SQL dates read as UTC", () => {
        expect(wvApSqlUtcMs("2026-12-21 19:02:45")).to.equal(Date.UTC(2026, 11, 21, 19, 2, 45));
        expect(wvApSqlUtcMs("")).to.equal(0);
        expect(wvApSqlUtcMs("yesterday")).to.equal(0);
    });
    it("an unknown date still folds; the latest watch wins in any order; no item or no library, none", () => {
        const c = { id: 68150, libraryID: 1, doi: w.doi, addedMs: 0 };
        expect(wvApMatch([w], c, T0 + 1000)).to.equal(w);
        const w2 = wvApWatchEntry(68141, 1, w.doi, T0 + 120000)!;
        expect(wvApMatch([w2, w], c, T0 + 130000)).to.equal(w2);
        expect(wvApMatch([w], { ...c, id: 0 }, T0 + 1000)).to.equal(null);
        expect(wvApMatch([w], null as never, T0 + 1000)).to.equal(null);
        expect(wvApWatchEntry(5, 0, "10.5555/x", T0)).to.equal(null);
    });
});

describe("lib/add-pdf — Get the PDF in your browser", () => {
    it("the DOI's page at doi.org (Zotero's resolver), its suffix escaped, its prefix kept", () => {
        expect(wvApBrowserUrl("10.1007/s00348-011-1064-8", "")).to.equal("https://doi.org/10.1007/s00348-011-1064-8");
        expect(wvApBrowserUrl("https://doi.org/10.1002/(SICI)1097-0258(19980815/30)17:15/16<1661::AID-SIM968>3.0.CO;2-2", ""))
            .to.equal("https://doi.org/10.1002/" + encodeURIComponent("(sici)1097-0258(19980815") + "/" + encodeURIComponent("30)17:15") + "/" + encodeURIComponent("16<1661::aid-sim968>3.0.co;2-2"));
    });
    it("no DOI: the item's web address, http(s) only; else nothing", () => {
        expect(wvApBrowserUrl("", "https://example.org/paper/1")).to.equal("https://example.org/paper/1");
        expect(wvApBrowserUrl("", "javascript:alert(1)")).to.equal("");
        expect(wvApBrowserUrl("", "")).to.equal("");
    });
});
