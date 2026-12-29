/* global describe, it, before, after, assert, Zotero, wvT */

// The reference card's bibliography entry is Zotero's CSL output, which wraps
// the URL and DOI fields in <a href> (security review 2026-11-22). Its links go
// through Weavero's launcher, like every other link Weavero draws: no anchor
// keeps an href a click would follow in the document it sits in (the reader's
// page, a chrome popup), as the item pane's header does it (itemPaneHeader.js).

describe("Weavero — the reference card's entry opens its links through the launcher", function () {
    this.timeout(60000);
    let wv, item;

    before(async function () {
        wv = wvT.plugin();
        wvT.method("_wvRefsCardBib");
        const S = /** @type {any} */ (Zotero).Styles;
        if (S && typeof S.init === "function") { try { await S.init(); } catch (e) {} }
        item = new Zotero.Item("journalArticle");
        item.setField("title", "WV-TEST card links");
        item.setField("url", "https://evil.example/login");
        item.setField("DOI", "10.1000/wv-test");
        item.setField("date", "2020");
        item.setCreators([{ firstName: "Ada", lastName: "Tester", creatorType: "author" }]);
        await item.saveTx();
    });
    after(async () => { try { await item.eraseTx(); } catch (e) {} delete wv._launchURL; });

    /** The entry, once Zotero's styles are loaded. */
    async function drawn(doc, it) {
        let box = null;
        for (let i = 0; i < 20 && !box; i++) { box = wv._wvRefsCardBib(doc, it); if (!box) await wvT.sleep(250); }
        return box;
    }

    // The markup is the style's; anything else in the formatted text -- here from the item's fields and from a
    // stand-in for the style's output -- stays out of the window's document.
    it("only the markup a citation style writes is imported", async () => {
        const doc = wvT.win().document;
        const C = /** @type {any} */ (Zotero).Cite, orig = C.makeFormattedBibliographyOrCitationList;
        const html = '<div class="csl-bib-body" id="x" style="line-height: 2" onclick="1">'
            + '<div class="csl-entry wv-other" style="padding-left: 1em; background: url(https://example.org/a.png)" data-x="1">'
            + 'Tester, <i class="k" onmouseover="1">A <b>title</b></i> <span style="font-variant:small-caps;">caps</span> H<sub>2</sub>O '
            + '<a href="https://example.org/a" onmouseover="1" style="position:fixed" title="t">link</a> '
            + '<img src="https://example.org/b.png" onerror="1"><script>1</scr' + 'ipt><svg><a href="x"><text>drawn</text></a></svg><iframe src="https://example.org/"></iframe>'
            + '<section tabindex="0"><marquee>kept <em onfocus="1">text</em></marquee></section></div></div>';
        let box = null;
        try {
            C.makeFormattedBibliographyOrCitationList = () => html;
            // The entry is kept per item and date: a stand-in item with its own id.
            const other = new Proxy(item, { get: (t, k) => (k === "id" ? -987654 : k === "dateModified" ? "wv-test" : Reflect.get(t, k, t)) });
            box = await drawn(doc, other);
        }
        finally { C.makeFormattedBibliographyOrCitationList = orig; }
        assert.isOk(box, "drawn");
        const names = Array.from(new Set(Array.from(box.querySelectorAll("*")).map((e) => e.localName))).sort();
        assert.deepEqual(names, ["a", "b", "div", "em", "i", "span", "sub"]);
        for (const e of box.querySelectorAll("*")) {
            for (const a of e.attributes) {
                assert.include(e.localName === "a" ? ["class", "title", "data-wv-url"] : ["class", "style"], a.name, e.localName + " " + a.name);
                assert.notMatch(a.value, /url\(|fixed/, e.localName + " " + a.name);
            }
        }
        const entry = box.querySelector(".csl-entry");
        assert.equal(entry.className, "csl-entry");
        assert.equal(entry.style.paddingLeft, "1em", "the style's own layout stays");
        assert.equal(box.querySelector("span").style.fontVariant, "small-caps");
        assert.equal(box.querySelector("a").getAttribute("data-wv-url"), "https://example.org/a");
        assert.match(box.textContent.replace(/\s+/g, " "), /^\s*Tester, A title caps H2O link kept text\s*$/, "the words of an unknown element stay, a picture's and a script's do not");
    });

    it("no anchor keeps an href, and a click goes to _launchURL", async () => {
        const doc = wvT.win().document;
        const box = await drawn(doc, item);
        assert.isOk(box, "the entry is drawn (Zotero's styles loaded)");
        const anchors = Array.from(box.querySelectorAll("a"));
        assert.isAbove(anchors.length, 0, "the style wrote links for the URL or the DOI");
        assert.lengthOf(box.querySelectorAll("a[href]"), 0, "no href left to follow");
        const urls = anchors.map((a) => a.getAttribute("data-wv-url"));
        assert.isTrue(urls.every(Boolean), "each link keeps its address for the launcher");
        const calls = [];
        wv._launchURL = (u) => { calls.push(u); };
        try {
            doc.documentElement.appendChild(box);
            anchors[0].click();
        }
        finally { box.remove(); delete wv._launchURL; }
        assert.deepEqual(calls, [urls[0]], "the click opened it through the launcher");
    });

    // citeproc-js escapes the DOI in the link it writes, and Zotero hands it one already escaped: "%2523" for "#",
    // which doi.org does not find (old Wiley DOIs; 2026-12-28).
    it("a DOI with signs an address escapes: its link holds them escaped once", async () => {
        const doi = "10.1002/(SICI)1097-0363(19990815)30:7<921::AID-FLD872>3.0.CO;2-#";
        const it = new Zotero.Item("journalArticle");
        it.setField("title", "WV-TEST card DOI");
        it.setField("DOI", doi);
        await it.saveTx();
        try {
            const box = await drawn(wvT.win().document, it);
            assert.isOk(box, "drawn");
            const urls = Array.from(box.querySelectorAll("a")).map((a) => a.getAttribute("data-wv-url")).filter((u) => /doi\.org/.test(u || ""));
            assert.isAbove(urls.length, 0, "the style wrote the DOI's link");
            for (const u of urls) {
                assert.notMatch(u, /%25/, "escaped once");
                assert.notInclude(u, "#");
                assert.strictEqual(decodeURIComponent(u.replace(/^https?:\/\/doi\.org\//, "")).toLowerCase(), doi.toLowerCase());
            }
        }
        finally { await it.eraseTx(); }
    });
});
