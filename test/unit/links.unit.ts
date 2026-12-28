// Node-tier unit tests for src/lib/links.ts — plain Node, no Zotero.
// The in-Zotero links.spec.js remains as the adapter/pref-integration
// check (URL_REGEX assembly is pref-driven there; here we test the pure
// assembly and classification directly).
import { expect } from "chai";
import { MD_REGEX, MD_LINK_SRC, schemeAltPart, joinSchemeAlt, buildUrlRegex, urlLinkClass, urlPattern, wvFileURLAsRead, wvRemoteFileHost, wvRemoteFileTarget, wvIsWebURL, wvLabelMisleads, wvLinkReadable, wvLinkShown, wvOutlineURL, wvURLText, wvIsRemoteFileURL, wvLinkClassRules, wvLinkColor, wvLinkVars, wvLinkVarsByScheme } from "../../src/lib/links";
import { wvTrimTrailing } from "../../src/lib/text";

describe("lib/links — the URL pattern stays linear on crafted text", () => {
    const ALT = joinSchemeAlt(["https?:\\/\\/", "\\bwww\\.", "zotero:\\/\\/"]);
    const scan = (s: string) => { const re = new RegExp(urlPattern(ALT), "g"); let n = 0, m; while ((m = re.exec(s))) { n++; if (m.index === re.lastIndex) re.lastIndex++; } return n; };
    it("a 288 KB run of scheme starts with no space scans in well under a second", () => {
        const s = "https://)".repeat(32000);
        const t0 = Date.now();
        expect(scan(s)).to.equal(32000);
        expect(Date.now() - t0).to.be.below(1500);
    });
    it("a run of [ is no markdown link and scans quickly", () => {
        const re = new RegExp(MD_LINK_SRC, "g");
        const t0 = Date.now();
        expect(re.exec("[".repeat(20000))).to.equal(null);
        expect(Date.now() - t0).to.be.below(500);
        expect(new RegExp(MD_LINK_SRC).exec("see [a label](https://x.org/a) here")!.slice(1)).to.deep.equal(["a label", "https://x.org/a"]);
    });
});

describe("lib/links — an address keeps the brackets it opens and closes", () => {
    const ALT = joinSchemeAlt(["https?:\\/\\/", "\\bwww\\.", "zotero:\\/\\/"]);
    const all = (t: string) => Array.from(t.matchAll(new RegExp(urlPattern(ALT), "g")), m => m[0]);
    const DOI = "https://doi.org/10.1016/S0022-1120(99)00123-4";
    it("bare: the whole address, the text's own bracket left out", () => {
        expect(all("see " + DOI + " there")).to.deep.equal([DOI]);
        expect(all("(see " + DOI + ")")).to.deep.equal([DOI]);
        expect(all("(https://en.wikipedia.org/wiki/Drop_(liquid))")).to.deep.equal(["https://en.wikipedia.org/wiki/Drop_(liquid)"]);
        expect(all("https://x.org/a(b(c)d)e")).to.deep.equal(["https://x.org/a(b(c)d)e"]);
        expect(all('<a href="' + DOI + '">')).to.deep.equal([DOI]);
    });
    it("a bracket never closed, or closed by another word: as before", () => {
        expect(all("https://x.org/a(b c)")).to.deep.equal(["https://x.org/a(b"]);
        expect(all("(https://x.org/a) and (https://x.org/b)")).to.deep.equal(["https://x.org/a", "https://x.org/b"]);
    });
    it("a markdown link's too, its groups unchanged", () => {
        const md = (t: string) => { const m = new RegExp(MD_LINK_SRC).exec(t); return m && [m[0], m[1], m[2], m.length]; };
        expect(md("a [paper](" + DOI + ") b")).to.deep.equal(["[paper](" + DOI + ")", "paper", DOI, 3]);
        expect(md("[drop](https://en.wikipedia.org/wiki/Drop_(liquid))")).to.deep.equal(["[drop](https://en.wikipedia.org/wiki/Drop_(liquid))", "drop", "https://en.wikipedia.org/wiki/Drop_(liquid)", 3]);
        expect(md("([x](https://x.org/a))")).to.deep.equal(["[x](https://x.org/a)", "x", "https://x.org/a", 3]);
        expect(md("[x](https://x.org/a(b)")).to.deep.equal(["[x](https://x.org/a(b)", "x", "https://x.org/a(b", 3]);
    });
    it("crafted runs of brackets scan in well under a second", () => {
        const t0 = Date.now();
        for (const s of ["https://(" + "()".repeat(140000), "https://(".repeat(32000), ("https://(" + "()".repeat(40)).repeat(3000), "https://" + "(a".repeat(140000),
            "https://(" + "(https://a)".repeat(26000), "https://" + "(".repeat(140000) + ")".repeat(140000)]) all(s);
        for (const s of ["[a](" + "(".repeat(20000), "[a](".repeat(5000), "[a](" + "(b)".repeat(6000), ("[a](" + "(b".repeat(500)).repeat(20)]) for (const m of s.matchAll(new RegExp(MD_LINK_SRC, "g"))) void m;
        expect(Date.now() - t0).to.be.below(1500);
    });
});

describe("lib/links — wvLabelMisleads()", () => {
    it("an address label on a link to another site misleads", () => {
        expect(wvLabelMisleads("https://doi.org/10.1038/nature12345", "https://evil.example/login")).to.equal(true);
        expect(wvLabelMisleads("www.nature.com/articles/x", "https://evil.example")).to.equal(true);
        expect(wvLabelMisleads("10.1038/nature12345", "https://evil.example")).to.equal(true);
        expect(wvLabelMisleads("https://doi.org/x", "https://doi.org@evil.example/x")).to.equal(true);
        expect(wvLabelMisleads("https://example.org", "zotero://open/library/items/ABCD2345")).to.equal(true);
    });
    it("the same site, a DOI at doi.org, or a label that is no address does not", () => {
        expect(wvLabelMisleads("https://doi.org/10.1/x", "https://doi.org/10.1/x?via=mail")).to.equal(false);
        expect(wvLabelMisleads("https://www.example.org/a", "https://example.org/b")).to.equal(false);
        expect(wvLabelMisleads("10.1038/nature12345", "https://dx.doi.org/10.1038/nature12345")).to.equal(false);
        expect(wvLabelMisleads("doi:10.1038/x", "https://doi.org/10.1038/x")).to.equal(false);
        expect(wvLabelMisleads("Smith 2020, p. 4", "zotero://open/library/items/ABCD2345")).to.equal(false);
        expect(wvLabelMisleads("the dataset", "https://evil.example")).to.equal(false);
    });
    it("another kind of link to the same site misleads; http is the web too; an address as its own label never does", () => {
        expect(wvLabelMisleads("https://example.org/a", "ftp://example.org/a")).to.equal(true);
        expect(wvLabelMisleads("http://example.org/a", "http://example.org/b")).to.equal(false);
        for (const same of ["10.5555/wv.2020.1", "https://example.org:99999/a"]) expect(wvLabelMisleads(same, same), same).to.equal(false);
    });
});

describe("lib/links — wvRemoteFileHost()", () => {
    it("a host in a file: URL is another computer", () => {
        expect(wvRemoteFileHost("file://server/share/paper.pdf")).to.equal("server");
        expect(wvRemoteFileHost("FILE://Server.example/x")).to.equal("Server.example");
    });
    it("a UNC path after an empty host, however it is spelled", () => {
        expect(wvRemoteFileHost("file:////server/share")).to.equal("server");
        expect(wvRemoteFileHost("file:///\\\\server\\share")).to.equal("server");
        expect(wvRemoteFileHost("file://\\\\server\\share")).to.equal("server");
        expect(wvRemoteFileHost("file:\\\\server\\share")).to.equal("server");
        expect(wvRemoteFileHost("file:///%5C%5Cserver/share")).to.equal("server");
        expect(wvRemoteFileHost("file://localhost//server/share")).to.equal("server");
    });
    it("a file on this computer is not", () => {
        for (const u of ["file:///C:/Users/x/a.pdf", "file://localhost/C:/a.pdf", "file:///home/x/a.pdf", "file:/C:/a.pdf", "https://server/x", "", "zotero://open/x"]) {
            expect(wvRemoteFileHost(u), u).to.equal(null);
        }
    });
});

describe("lib/links — a drive written as a file: URL's first part", () => {
    it("\"file://C:/x\" is a file on this computer", () => {
        for (const u of ["file://C:/Users/x/a.pdf", "FILE://c:/a%20b.pdf", "file://C:\\Users\\x\\a.pdf", "file://C:/", "file://C:", " file://C:/a.pdf#page=2"]) {
            expect(wvRemoteFileHost(u), u).to.equal(null);
            expect(wvRemoteFileTarget(u), u).to.equal(null);
        }
    });
    it("a drive is one letter and \":\"; any other first part is the name of another computer", () => {
        for (const [u, host] of [
            ["file://C%3A/x.pdf", "C:"], ["file://%43:/x.pdf", "C:"], ["file://C|/x.pdf", "C|"], ["file://C:80/x.pdf", "C:80"],
            ["file://CC:/x.pdf", "CC:"], ["file://c:@server/x.pdf", "c:@server"], ["file://C:%2Fx.pdf", "C:"], ["file://C:%5Cx.pdf", "C:"],
            ["file://1:/x.pdf", "1:"], ["file://C:?/x.pdf", "C:?"], ["file://C:#/x.pdf", "C:#"], ["file://C: /x.pdf", "C: "],
            ["file://localhost:/x.pdf", "localhost:"], ["file://é:/x.pdf", "é:"],
            ["file:////C:/x.pdf", "C:"], ["file:\\\\C:\\x.pdf", "C:"], ["file:/\\C:/x.pdf", "C:"],
        ]) expect(wvRemoteFileHost(u), u).to.equal(host);
    });
    it("a path that starts with two slashes is a file on another computer, after a drive too", () => {
        for (const u of ["file://C://server/share/x.pdf", "file://C:\\\\server\\share\\x.pdf", "file://C:/%2Fserver/share/x.pdf", "file://C:/%5Cserver/share/x.pdf"]) {
            expect(wvRemoteFileHost(u), u).to.equal("server");
            expect(wvRemoteFileTarget(u)!.key, u).to.equal("\\\\server\\share\\x.pdf");
        }
    });
});

describe("lib/links — wvRemoteFileTarget()", () => {
    it("every spelling of one link gives one key, the host in lower case", () => {
        const keys = ["file://Server/share/a%20b.pdf", "file:////server/share/a b.pdf", "file:///\\\\server\\share\\a b.pdf",
            "file://\\\\server\\share\\a b.pdf", "file:\\\\server\\share\\a b.pdf", "file:///%5C%5Cserver/share/a%20b.pdf",
            "file://localhost//server/share//a b.pdf", "file://server/share/a%20b.pdf?x=1#page=2"]
            .map((u) => { const t = wvRemoteFileTarget(u); return t && t.key; });
        expect([...new Set(keys)]).to.deep.equal(["\\\\server\\share\\a b.pdf"]);
    });
    it("the UNC path keeps the host as written; another file of the server is another key", () => {
        const t = wvRemoteFileTarget("file://Server.example/share/x.pdf")!;
        expect(t.host).to.equal("Server.example");
        expect(t.unc).to.equal("\\\\Server.example\\share\\x.pdf");
        expect(t.path).to.equal("/share/x.pdf");
        expect(wvRemoteFileTarget("file://server.example/share/y.pdf")!.key).to.not.equal(t.key);
    });
    it("a file on this computer is none; an unreadable one is refused", () => {
        for (const u of ["file:///C:/Users/x/a.pdf", "file://localhost/C:/a.pdf", "https://server/x", ""]) {
            expect(wvRemoteFileTarget(u), u).to.equal(null);
        }
        expect(wvRemoteFileTarget("file://server/%E0%A4%A")!.host).to.equal("?");
        expect(wvRemoteFileTarget("file://?x")!.host).to.equal("?");
    });
    it("wvIsRemoteFileURL says yes or no", () => {
        expect(wvIsRemoteFileURL("file://server.example/share/a.pdf")).to.equal(true);
        expect(wvIsRemoteFileURL("file:///home/x/a.pdf")).to.equal(false);
        expect(wvIsRemoteFileURL("https://example.org/a")).to.equal(false);
    });
});

describe("lib/links — wvOutlineURL(): what an outline entry opens", () => {
    it("web, FTP, mail, phone and zotero:// addresses, www. ones too, as written", () => {
        for (const u of ["https://example.org/a#b", "HTTP://example.org", "ftp://example.org/x", "mailto:a@example.org", "tel:+33100000000", "www.example.org/x", "zotero://select/library/items/AAAA1111"]) expect(wvOutlineURL(u), u).to.equal(u);
        expect(wvOutlineURL("  https://exam\nple.org/a\t")).to.equal("https://example.org/a");
        for (const u of ["doi.org/10.1000/xyz", "sub.example.org:8080/a?b#c", "example.org/"]) expect(wvOutlineURL(u), u).to.equal("http://" + u);
    });
    it("nothing else", () => {
        for (const u of ["file:///tmp/a.html", "file://127.0.0.1/share/a", "fi\nle:///tmp/a", "FILE:/tmp/a", "javascript:void(0)", "data:text/html,x", "chrome://zotero/content/a.xhtml", "resource://x/y", "about:config",
            "obsidian://open?x=1", "vscode://x/y", "paper.html", "../a.pdf", "docs/a.pdf", "/tmp/a.b/c", "C:/a.b/c", "example.org/a b", "\\\\127.0.0.1\\share", "https:", "https:// x", "mailto:", "", " ", null, undefined, 3, {}]) expect(wvOutlineURL(u), String(u)).to.equal(null);
    });
});

describe("lib/links — wvIsWebURL()", () => {
    it("http(s) with a host only", () => {
        expect(wvIsWebURL("https://example.org/a")).to.equal(true);
        expect(wvIsWebURL("HTTP://example.org")).to.equal(true);
        for (const u of ["file:///C:/x", "ms-settings:privacy", "https://", "https:///x", "javascript:alert(1)", "www.example.org", "", null]) {
            expect(wvIsWebURL(u), String(u)).to.equal(false);
        }
    });
});

describe("lib/links — urlLinkClass()", () => {
    it("zotero:// → wv-link-zotero", () => {
        expect(urlLinkClass("zotero://select/library/items/X")).to.equal("wv-link-zotero");
    });
    it("https:// and http:// → wv-link-http (case-insensitive)", () => {
        expect(urlLinkClass("https://x.org")).to.equal("wv-link-http");
        expect(urlLinkClass("HTTP://x.org")).to.equal("wv-link-http");
    });
    it("schemeless www. → wv-link-http", () => {
        expect(urlLinkClass("www.google.fr")).to.equal("wv-link-http");
        expect(urlLinkClass("WWW.X.ORG")).to.equal("wv-link-http");
    });
    it("everything else → wv-link-app", () => {
        expect(urlLinkClass("obsidian://open?vault=v")).to.equal("wv-link-app");
        expect(urlLinkClass("mailto:a@b.c")).to.equal("wv-link-app");
    });
    it("falsy input falls back to wv-link-http (sane default)", () => {
        expect(urlLinkClass(null)).to.equal("wv-link-http");
        expect(urlLinkClass("")).to.equal("wv-link-http");
    });
});

describe("lib/links — scheme alternation assembly", () => {
    it("schemeAltPart escapes `/` in the separator", () => {
        expect(schemeAltPart("obsidian", "://")).to.equal("obsidian:\\/\\/");
        expect(schemeAltPart("mailto", ":")).to.equal("mailto:");
    });
    it("joinSchemeAlt joins with |", () => {
        expect(joinSchemeAlt(["a", "b"])).to.equal("a|b");
    });
    it("joinSchemeAlt returns the never-matching sentinel for empty input", () => {
        const alt = joinSchemeAlt([]);
        expect(alt).to.equal("\\b\\B");
        // the whole point: a regex built from it matches NOTHING
        const re = buildUrlRegex(alt);
        expect(re.test("https://x.org")).to.equal(false);
        expect(re.test("any text at all")).to.equal(false);
    });
});

describe("lib/links — buildUrlRegex()", () => {
    const re = () => buildUrlRegex(joinSchemeAlt(["https?:\\/\\/", "zotero:\\/\\/"]));
    it("matches bare https and zotero URLs", () => {
        expect(re().test("https://doi.org/10.1017/jfm")).to.equal(true);
        expect(re().test("zotero://select/library/items/ABCD1234")).to.equal(true);
    });
    it("matches a URL embedded in surrounding text", () => {
        const m = "see https://x.org/p for details".match(re());
        expect(m && m[0]).to.equal("https://x.org/p");
    });
    it("does NOT match plain text without a scheme", () => {
        expect(re().test("no links here")).to.equal(false);
    });
    it("URL body stops at whitespace and quote characters", () => {
        const m = 'x https://x.org/a"quoted'.match(re());
        expect(m && m[0]).to.equal("https://x.org/a");
    });
});

// review140 5.1 (2026-12-22): older Elsevier DOIs and Wikipedia's addresses hold brackets, and were cut at the first ")".
describe("lib/links — brackets in an address stay while they balance", () => {
    const ALT = joinSchemeAlt(["https?:\\/\\/", "\\bwww\\.", "zotero:\\/\\/"]);
    const raw = (t: string) => Array.from(t.matchAll(new RegExp(buildUrlRegex(ALT).source, "gi")), m => m[0]);
    // As the surfaces do: the pattern, then the punctuation at its end.
    const all = (t: string) => raw(t).map((u) => wvTrimTrailing(u));
    const DOI = "https://doi.org/10.1016/0021-9991(81)90145-5", WIKI = "https://en.wikipedia.org/wiki/Drop_(liquid)";
    const TABLE: Array<[string, string, string[]]> = [
        ["an Elsevier DOI", DOI, [DOI]],
        ["in a sentence", "see " + DOI + ", and then", [DOI]],
        ["at its end", "see " + DOI + ".", [DOI]],
        ["the bracket last", "see " + WIKI + ".", [WIKI]],
        ["two of them", DOI + " " + WIKI, [DOI, WIKI]],
        ["between brackets", "(see https://example.org/a)", ["https://example.org/a"]],
        ["between brackets, a full stop", "(see https://example.org/a.)", ["https://example.org/a"]],
        ["both", "(see " + WIKI + ")", [WIKI]],
        ["both, a full stop after", "(see " + DOI + ").", [DOI]],
        ["brackets in brackets", "https://example.org/a(b(c)d)e", ["https://example.org/a(b(c)d)e"]],
        ["several", "https://example.org/S(1)(2)x(3)", ["https://example.org/S(1)(2)x(3)"]],
        ["one never closed", "https://example.org/a(b c", ["https://example.org/a(b"]],
        ["one never closed, then a closed one", "https://example.org/a(b(c) d", ["https://example.org/a(b(c"]],
        ["one never opened", "https://example.org/a)b", ["https://example.org/a"]],
        ["empty", "https://example.org/f()", ["https://example.org/f()"]],
        ["square brackets around", "[https://example.org/a]", ["https://example.org/a"]],
        ["a quote inside the brackets", "https://example.org/a(b\"c)", ["https://example.org/a(b"]],
        ["a Zotero link", "(zotero://select/library/items/ABCD1234)", ["zotero://select/library/items/ABCD1234"]],
    ];
    for (const [what, text, want] of TABLE) it(what, () => { expect(all(text)).to.deep.equal(want); });

    it("the renderers' piece of the pattern answers the same, and adds no group", () => {
        for (const [what, text] of TABLE) expect(Array.from(text.matchAll(new RegExp(urlPattern(ALT), "gi")), m => m[0]), what).to.deep.equal(raw(text));
        expect(new RegExp("(?:" + urlPattern(ALT) + ")|").exec("")!.length).to.equal(1);
    });

    it("[text](address): the address whole, the link ended by its own bracket", () => {
        const md = (t: string) => Array.from(t.matchAll(new RegExp(MD_LINK_SRC, "g")), m => [m[1], m[2], m[0]]);
        for (const u of [DOI, WIKI, "https://example.org/a", "https://example.org/a(b(c)d)e"]) {
            const link = "[the paper](" + u + ")";
            expect(md("see " + link + ", then")).to.deep.equal([["the paper", u, link]]);
            expect(md("(" + link + ")"), "between brackets").to.deep.equal([["the paper", u, link]]);
            expect(MD_REGEX.test(link)).to.equal(true);
        }
        expect(md("[t](a(b)"), "never closed: as before").to.deep.equal([["t", "a(b", "[t](a(b)"]]);
        expect(md("[a](https://example.org/a) (b) [c](https://example.org/c)").map((x) => x[1])).to.deep.equal(["https://example.org/a", "https://example.org/c"]);
    });

    it("crafted brackets scan in a moment", () => {
        const url = new RegExp(urlPattern(ALT), "g"), link = new RegExp(MD_LINK_SRC, "g");
        const runs: { [what: string]: string } = {
            "open": "https://" + "(".repeat(300000),
            "open, a letter": "https://" + "(a".repeat(150000),
            "closed, inside one never closed": "https://(" + "(y)".repeat(100000),
            "starts, each never closed": "https://(a".repeat(30000),
            "starts, a closed one in each": "https://((y)".repeat(25000),
            "links never closed": "[a](b(c)".repeat(37000),
            "links, brackets in brackets": "[a](b(c(d)".repeat(30000),
            "one link, many brackets": "[a](" + "(b)".repeat(100000),
        };
        for (const what of Object.keys(runs)) for (const re of [url, link]) {
            const t0 = Date.now();
            for (const m of runs[what].matchAll(re)) void m;
            expect(Date.now() - t0, what).to.be.below(1500);
        }
    });

    it("the trim at an address's end keeps a bracket that closes one of it", () => {
        expect(wvTrimTrailing(WIKI + ").,")).to.equal(WIKI);
        expect(wvTrimTrailing("https://example.org/a).")).to.equal("https://example.org/a");
        expect(wvTrimTrailing("(a))", ")")).to.equal("(a)");
        expect(wvTrimTrailing("a(b).;", ".,;:")).to.equal("a(b)");
        const t0 = Date.now();
        expect(wvTrimTrailing("(".repeat(200000) + ")".repeat(300000))).to.equal("(".repeat(200000) + ")".repeat(200000));
        expect(Date.now() - t0).to.be.below(500);
    });
});

// Issue #56: a namespace declaration's value is not a link.
describe("lib/links — never a link inside an xmlns value (#56)", () => {
    const ALT = joinSchemeAlt(["https?:\\/\\/", "\\bwww\\.", "zotero:\\/\\/"]);
    const all = (t: string) => Array.from(t.matchAll(new RegExp(buildUrlRegex(ALT).source, "gi")), m => m[0]);
    const viaPattern = (t: string) => Array.from(t.matchAll(new RegExp("(" + urlPattern(ALT) + ")", "g")), m => m[1]);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">\n'
        + '  <rect x="10" y="10" width="80" height="80" fill="#fed7aa"/>\n</svg>';

    it("bare SVG source: no link (nor its www. tail)", () => {
        expect(all(svg)).to.deep.equal([]);
        expect(buildUrlRegex(ALT).test(svg)).to.equal(false);
    });
    it("fenced SVG source: no link", () => {
        expect(all("```svg\n" + svg + "\n```")).to.deep.equal([]);
    });
    it("prefixed, single-quoted, spaced and unquoted declarations", () => {
        expect(all("<svg xmlns:xlink='http://www.w3.org/1999/xlink'>")).to.deep.equal([]);
        expect(all('<x xmlns = "https://example.org/ns">')).to.deep.equal([]);
        expect(all("<x xmlns=http://example.org/ns>")).to.deep.equal([]);
    });
    it("real links around and inside the same markup stay links", () => {
        expect(all(svg + "\nSee https://example.com/figure for the source."))
            .to.deep.equal(["https://example.com/figure"]);
        expect(all('<a href="https://example.com/a">x</a>')).to.deep.equal(["https://example.com/a"]);
        expect(all('<use xlink:href="https://example.com/s.svg#i"/>')).to.deep.equal(["https://example.com/s.svg#i"]);
        expect(all('<svg xmlns="http://www.w3.org/2000/svg"> www.example.org')).to.deep.equal(["www.example.org"]);
    });
    it("prose mentioning xmlns keeps its link", () => {
        expect(all("the xmlns attribute: see https://www.w3.org/TR/xml-names/"))
            .to.deep.equal(["https://www.w3.org/TR/xml-names/"]);
    });
    it("urlPattern (the renderers' tokenizer piece) follows the same rule", () => {
        expect(viaPattern(svg)).to.deep.equal([]);
        expect(viaPattern(svg + " https://example.com/x")).to.deep.equal(["https://example.com/x"]);
        // The renderers number their groups around it: it must add none.
        expect(new RegExp("(?:" + urlPattern(ALT) + ")|").exec("")!.length - 1).to.equal(0);
    });
});

describe("lib/links — MD_REGEX", () => {
    it("matches **bold**, *italic*, ~~strike~~, `code`, [label](url)", () => {
        expect(MD_REGEX.test("a **b** c")).to.equal(true);
        expect(MD_REGEX.test("a *b* c")).to.equal(true);
        expect(MD_REGEX.test("a ~~b~~ c")).to.equal(true);
        expect(MD_REGEX.test("a `b` c")).to.equal(true);
        expect(MD_REGEX.test("a [b](https://x.org) c")).to.equal(true);
    });
    it("does NOT match unmatched single asterisks or space-hugged stars", () => {
        expect(MD_REGEX.test("a * b c")).to.equal(false);
        expect(MD_REGEX.test("2 * 3 * 4")).to.equal(false);
    });
    it("does NOT match multi-line single-star italic (single-line by construction)", () => {
        expect(MD_REGEX.test("a *b\nc* d")).to.equal(false);
    });
});

describe("lib/links -- a file address with tabs or line breaks in it", () => {
    it("is read as the address parser reads it", () => {
        for (const u of ["file:///\t/server.example/share/x", "file:/\n/server.example/share/x", "fi\nle://server.example/x", "\u0001file://server.example/x", "file:\r//\t//server.example/x"]) {
            expect(new URL(u).protocol, JSON.stringify(u)).to.equal("file:");
            expect(wvRemoteFileHost(u), JSON.stringify(u)).to.equal("server.example");
            expect(wvRemoteFileTarget(u)!.host, JSON.stringify(u)).to.equal("server.example");
        }
        expect(wvRemoteFileHost("file:///home/\tx/a.pdf")).to.equal(null);
        expect(wvURLText(" \u0000 https://exam\nple.org/a b ")).to.equal("https://example.org/a b ");
        expect(wvURLText(null)).to.equal("");
    });
});

describe("lib/links -- an address as a question shows it", () => {
    it("whole, with what would not be seen as its percent code", () => {
        const long = "obsidian://open?vault=Notes&file=" + "a/".repeat(4000);
        expect(wvLinkShown(long)).to.equal(long);
        expect(wvLinkShown("obsidian://open?file=caf\u00e9%20\u4e2d")).to.equal("obsidian://open?file=caf\u00e9%20\u4e2d");
        expect(wvLinkShown("a://x\u202egpj.exe")).to.equal("a://x%E2%80%AEgpj.exe");
        expect(wvLinkShown("a://x \u00a0\n\u0000\u200b\u3164\u2800y")).to.equal("a://x%20%C2%A0%0A%00%E2%80%8B%E3%85%A4%E2%A0%80y");
        expect(wvLinkShown("a://\ud800x")).to.equal("a://%EF%BF%BDx");
        expect(wvLinkShown(null)).to.equal("");
    });
    it("the readable line: percent codes read, what would not be seen still a code, nothing when it reads the same", () => {
        expect(wvLinkReadable("obsidian://open?vault=Notes&file=Reading%2FWeekly%20list")).to.equal("obsidian://open?vault=Notes&file=Reading/Weekly list");
        expect(wvLinkReadable("a://x?t=caf%C3%A9%20%E4%B8%AD")).to.equal("a://x?t=caf\u00e9 \u4e2d");
        expect(wvLinkReadable("a://x%E2%80%AEgpj%2Fexe%0A%E3%85%A4%C2%A0y")).to.equal("a://x%E2%80%AEgpj/exe%0A%E3%85%A4%C2%A0y");
        expect(wvLinkReadable("a://x\u202e%2Fy")).to.equal("a://x%E2%80%AE/y");
        expect(wvLinkReadable("a://x%20%20%20y%20")).to.equal("a://x %20%20y%20");
        expect(wvLinkReadable("a://100%25%20of%2520")).to.equal("a://100%25 of%2520");
        for (const same of ["a://x?y=z", "a://x%0A%E2%80%AE", "a://x%FFy%zz", "a://x%20", "", null]) expect(wvLinkReadable(same), String(same)).to.equal("");
        const t0 = Date.now(), long = "a%20".repeat(100000);
        expect(wvLinkReadable(long)).to.have.length(200002);
        expect(Date.now() - t0).to.be.below(1000);
    });
    it("a name keeps its spaces, on one line", () => {
        expect(wvLinkShown("Bubble group\n\nIt is safe", true)).to.equal("Bubble group%0A%0AIt is safe");
    });
});

describe("lib/links -- wvFileURLAsRead(): a file address in its normal form", () => {
    it("a file of this computer stays as written", () => {
        const read = (u: string) => ({ spec: u.replace("file://C:", "file:///C:"), path: decodeURIComponent(u.replace(/^file:\/\/(?=\/)/, "").replace("file://C:", "/C:")) });
        for (const u of ["file:///wv-test//x.pdf", "file://C:/wv/x.pdf", "file:///home/wv/a%20b.pdf"]) expect(wvFileURLAsRead(u, read)).to.equal(u);
    });
    it("the written form is asked first; an address Zotero cannot read, and no file address, stay as written", () => {
        const asked: string[] = [], none = (u: string) => { asked.push(u); throw new Error("not read"); };
        for (const u of ["file://srv.invalid/share", "file:////srv.invalid/share/x.pdf", "https://example.org/a/../b"]) expect(wvFileURLAsRead(u, none)).to.equal(u);
        expect(asked).to.deep.equal([]);
        expect(wvFileURLAsRead("file:///a/x.pdf", none)).to.equal("file:///a/x.pdf");
        expect(asked).to.deep.equal(["file:///a/x.pdf"]);
    });
});

describe("lib/links -- a label that is a DOI address without its https", () => {
    it("is read as the DOI alone is", () => {
        for (const l of ["doi.org/10.5555/x", "dx.doi.org/10.5555/x"]) {
            expect(wvLabelMisleads(l, "https://example.org/a"), l).to.equal(true);
            expect(wvLabelMisleads(l, "https://doi.org/10.5555/x"), l).to.equal(false);
        }
        expect(wvLabelMisleads("doi.org is down", "https://example.org/a")).to.equal(false);
    });
});

describe("lib/links — the link colours", () => {
    it("as variables, as rules and one by one", () => {
        expect(wvLinkVars("light")).to.equal("--wv-link-http: #1a73e8; --wv-link-zotero: #8b4513; --wv-link-app: #9333ea;");
        expect(wvLinkVarsByScheme()).to.equal(":root { " + wvLinkVars("light") + " } @media (prefers-color-scheme: dark) { :root { " + wvLinkVars("dark") + " } }");
        expect([wvLinkColor("zotero", false), wvLinkColor("zotero", true)]).to.deep.equal(["#8b4513", "#cd853f"]);
        const rules = wvLinkClassRules("a");
        expect(rules).to.have.length(8);
        expect(rules[0]).to.equal("a.wv-link-http{color:#1a73e8;}");
        expect(rules[4]).to.equal(" a.wv-link-http{color:#8ab4f8;}");
    });
});
