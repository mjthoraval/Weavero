// Node-tier tests for src/lib/ref-report.ts -- the address of the "Report a Problem with This Reference…"
// form (DEC-43, MJT 2026-12-10): GitHub's issue form references.yml, its fields filled in by id; a work
// named by its DOI when it has one, else by its full metadata; never longer than the cap.
import { expect } from "chai";
import { wvRefReportUrl, wvRefReportWorkText, wvRefReportDOI, wvRefReportTitle, wvRefReportCut, wvRefReportSafeUrl, WV_REF_REPORT_MAX_URL } from "../../src/lib/ref-report";

const REPO = "mjthoraval/Weavero";
const base = { reference: "[12] J. Smith, A. Doe, Drop impact on thin liquid films, J. Fluid Mech. 870 (2019) 1-20.",
	linked: "doi:10.1017/jfm.2019.1", paper: "doi:10.1103/PhysRevFluids.6.000001", where: "menu=references entry=12/45",
	weavero: "1.4.0-dev.20", zotero: "10.0.8", os: "Windows" };

describe("lib/ref-report -- the work as one line", () => {
	it("a DOI names the work alone", () => {
		expect(wvRefReportWorkText({ doi: "https://doi.org/10.1017/jfm.2019.1", title: "Drop impact", creators: ["Smith, J."], year: "2019" }))
			.to.equal("doi:10.1017/jfm.2019.1");
	});
	it("without a DOI: title, creators, year, publication, volume(issue), pages, arXiv id, URL", () => {
		expect(wvRefReportWorkText({ title: "Drop impact on thin films", creators: ["Smith, John", "Doe, Ann"], year: "2019",
			publication: "J. Fluid Mech.", volume: "870", issue: "2", pages: "1-20", arxiv: "arXiv:1901.00001", url: "https://example.org/p" }))
			.to.equal("Drop impact on thin films. Smith, John; Doe, Ann (2019). J. Fluid Mech. 870(2), 1-20. arXiv:1901.00001. https://example.org/p");
	});
	it("what it lacks is left out; nothing at all gives an empty line", () => {
		expect(wvRefReportWorkText({ title: "A preprint?", year: "2024" })).to.equal("A preprint? (2024).");
		expect(wvRefReportWorkText({})).to.equal("");
		expect(wvRefReportWorkText(null)).to.equal("");
	});
	// The master's review of 2026-12-16: a file path or a credential never reaches the form.
	it("a URL only when http or https, without user name or password; one that does not parse: none", () => {
		expect(wvRefReportSafeUrl("file:///C:/Users/someone/Zotero/storage/ABCD1234/paper.pdf")).to.equal("");
		// The query and the fragment too: a signed or proxy link carries its token there (review of 1.4.0,
		// 2026-12-18); only "?id=" stays, where the query IS the address.
		expect(wvRefReportSafeUrl("https://user:pw@host.example/x?y=1#z")).to.equal("https://host.example/x");
		expect(wvRefReportSafeUrl("https://host.example/file.pdf?token=abc&Signature=def#t")).to.equal("https://host.example/file.pdf");
		expect(wvRefReportSafeUrl("https://host.example/forum?id=a%2Fb1&token=abc")).to.equal("https://host.example/forum?id=a%2Fb1");
		expect(wvRefReportSafeUrl("http://user@host.example/x")).to.equal("http://host.example/x");
		expect(wvRefReportSafeUrl("ftp://host.example/x")).to.equal("");
		expect(wvRefReportSafeUrl("zotero://select/library/items/ABCD1234")).to.equal("");
		expect(wvRefReportSafeUrl("not a url")).to.equal("");
		expect(wvRefReportSafeUrl("")).to.equal("");
		expect(wvRefReportSafeUrl("https://example.org/p")).to.equal("https://example.org/p");
	});
	it("the work's line drops a file URL and a URL's credentials", () => {
		const fileLine = wvRefReportWorkText({ title: "A paper", year: "2020", url: "file:///C:/Users/someone/paper.pdf" });
		expect(fileLine).to.equal("A paper. (2020).");
		const credLine = wvRefReportWorkText({ title: "A paper", year: "2020", url: "https://user:pw@host.example/x" });
		expect(credLine).to.equal("A paper. (2020). https://host.example/x");
		expect(credLine).to.not.include("pw");
	});
	it("a DOI in any form, or none", () => {
		expect(wvRefReportDOI("doi: 10.1000/xyz")).to.equal("10.1000/xyz");
		expect(wvRefReportDOI("https://dx.doi.org/10.1000/xyz")).to.equal("10.1000/xyz");
		expect(wvRefReportDOI("not a doi")).to.equal("");
	});
});

describe("lib/ref-report -- the address", () => {
	it("the form references.yml, every field by its id, the title from the reference, no labels=", () => {
		const u = new URL(wvRefReportUrl(REPO, base));
		expect(u.origin + u.pathname).to.equal("https://github.com/mjthoraval/Weavero/issues/new");
		expect(u.searchParams.get("template")).to.equal("references.yml");
		for (const k of Object.keys(base)) expect(u.searchParams.get(k), k).to.equal((base as any)[k]);
		expect(u.searchParams.get("title")).to.match(/^\[References\] \[12\] J\. Smith/);
		expect(u.searchParams.get("labels")).to.equal(null);
	});
	it("exactly the form's fields: nothing else in the query", () => {
		const u = new URL(wvRefReportUrl(REPO, base));
		expect(Array.from(u.searchParams.keys()).sort()).to.deep.equal(["linked", "os", "paper", "reference", "template", "title", "weavero", "where", "zotero"]);
	});
	it("an empty field is left out of the query", () => {
		const u = new URL(wvRefReportUrl(REPO, Object.assign({}, base, { linked: "" })));
		expect(u.searchParams.has("linked")).to.equal(false);
	});
	it("a long report is cut under the cap: the reference first, a DOI never", () => {
		const long = "x".repeat(2900) + " " + "é".repeat(1500);
		const meta = "Title. " + "Author, A.; ".repeat(140);
		const url = wvRefReportUrl(REPO, Object.assign({}, base, { reference: long, linked: meta }));
		expect(url.length).to.be.at.most(WV_REF_REPORT_MAX_URL);
		const u = new URL(url);
		expect(u.searchParams.get("reference")!.endsWith("…")).to.equal(true);
		expect(u.searchParams.get("paper")).to.equal(base.paper);
		expect(u.searchParams.get("weavero")).to.equal(base.weavero);
	});
	it("a smaller cap cuts the metadata too, down to its floor and below", () => {
		const meta = "Title. " + "Author, A.; ".repeat(120);
		const url = wvRefReportUrl(REPO, Object.assign({}, base, { reference: "r".repeat(1000), linked: meta, paper: meta }), 1200);
		expect(url.length).to.be.at.most(1200);
	});
	it("control characters are dropped, the reference keeps its line breaks", () => {
		const u = new URL(wvRefReportUrl(REPO, Object.assign({}, base, { reference: "a\u0007b\nc", where: "x\ny" })));
		expect(u.searchParams.get("reference")).to.equal("ab\nc");
		expect(u.searchParams.get("where")).to.equal("x y");
	});
	it("the title falls back on the citing paper; the cut ends with an ellipsis", () => {
		expect(wvRefReportTitle({ reference: "", paper: "doi:10.1/x" })).to.equal("[References] doi:10.1/x");
		expect(wvRefReportCut("abcdef", 4)).to.equal("abc…");
		expect(wvRefReportCut("abc", 4)).to.equal("abc");
	});
});

describe("lib/ref-report -- a cut inside a character of two units", () => {
	it("drops the whole character", () => {
		expect(wvRefReportCut("a".repeat(68) + "\u{1D465} flows", 70)).to.equal("a".repeat(68) + "…");
		expect(wvRefReportCut("a".repeat(67) + "\u{1D465} flows", 70)).to.equal("a".repeat(67) + "\u{1D465}…");
	});
});

describe("lib/ref-report -- a long reference in another script (rolling review M4)", () => {
	it("is cut to what the address holds, not to the floor", () => {
		for (const [name, one] of [["Chinese", "雨落在路上"], ["Cyrillic", "дождь "], ["Latin", "rain on "], ["mixed", "rain 雨 "]]) {
			const long = one.repeat(3000), url = wvRefReportUrl(REPO, Object.assign({}, base, { reference: long })), kept = new URL(url).searchParams.get("reference")!;
			expect(url.length, name).to.be.at.most(WV_REF_REPORT_MAX_URL);
			const whole = wvRefReportUrl(REPO, Object.assign({}, base, { reference: long }), 1e6);
			if (whole.length > WV_REF_REPORT_MAX_URL) expect(url.length, name + ", " + kept.length + " kept").to.be.above(WV_REF_REPORT_MAX_URL * 0.9);
			else expect(url, name).to.equal(whole);
		}
	});
});
