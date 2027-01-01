/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT, Services */

// Add to My Library asks doi.org once for a DOI's record and hands the answer to Zotero's own lookup (lib/crossref-lookup.ts;
// 2026-12-28): the item is the one Zotero alone would have made, whatever the agency; what
// goes wrong goes as with Zotero alone; the user's own translators are the ones that run; no observer of Zotero's network is registered.
// The answers were recorded from doi.org on 2026-12-28 (long lists and texts cut short, the people's names invented), but for the ones said to be invented whole. Zotero's
// lookup and its translators are the real ones; Zotero.HTTP.request answers from here: nothing goes online. The redirect to Crossref,
// refusals and silences go over a real connection in test/add-crossref.spec.js.

describe("Weavero — Add, a DOI's record is the one Zotero alone makes", function () {
    this.timeout(60000);
    const DOI = (k) => "10.5555/wv.same." + k;
    const ACCEPT = "application/vnd.datacite.datacite+json, application/vnd.crossref.unixref+xml, application/vnd.citationstyles.csl+json";

    /** An article, 10.7336/academicus.2014.09.05. */
    const ARTICLE = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<doi_records>
  <doi_record owner="10.7336" timestamp="2024-10-03 05:52:44">
    <crossref>
      <journal>
        <journal_metadata>
          <full_title>Academicus International Scientific Journal</full_title>
          <issn media_type="print">20793715</issn>
          <issn media_type="electronic">23091088</issn>
        </journal_metadata>
        <journal_issue>
          <publication_date>
            <month>01</month>
            <year>2014</year>
          </publication_date>
          <journal_volume>
            <volume>9</volume>
          </journal_volume>
        </journal_issue>
        <journal_article language="en">
          <titles>
            <title>Second world war, communism and post-communism in Albania, an equilateral triangle of a tragic trans-Adriatic story. The Eftimiadi’s Saga</title>
          </titles>
          <contributors>
            <person_name contributor_role="author" sequence="first">
              <given_name>Pablo</given_name>
              <surname>Adderley</surname>
              <affiliation>Albanologist Former Captain of the Italian Coast Guard, Trieste, Italy</affiliation>
            </person_name>
          </contributors>
          <abstract>
            <p>The complicated, troubled and tragic events of a wealthy family from Vlorë, Albania, which a century ago expanded its business to Italy, in Brindisi and Trieste</p>
          </abstract>
          <publication_date>
            <month>01</month>
            <year>2014</year>
          </publication_date>
          <pages>
            <first_page>69</first_page>
            <last_page>78</last_page>
          </pages>
          <program name="AccessIndicators">
            <free_to_read />
            <license_ref>https://creativecommons.org/licenses/by-nc-nd/4.0/</license_ref>
          </program>
          <doi_data>
            <doi>10.7336/academicus.2014.09.05</doi>
            <resource>https://www.medra.org/servlet/MRService?lang=eng&amp;hdl=10.7336/ACADEMICUS.2014.09.05</resource>
            <collection property="crawler-based">
              <item crawler="iParadigms">
                <resource>https://academicus.edu.al/nr9/Academicus-MMXIV-9-069-078.html</resource>
              </item>
            </collection>
          </doi_data>
        </journal_article>
      </journal>
    </crossref>
  </doi_record>
</doi_records>`;
    /** A book's chapter, 10.1057/9780230391116.0016: its dash is spoilt at Crossref, and stays so. */
    const CHAPTER = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<doi_records>
  <doi_record owner="10.1057" timestamp="2013-08-16 04:54:40">
    <crossref>
      <book book_type="edited_book">
        <book_metadata language="en">
          <contributors>
            <person_name contributor_role="editor" sequence="first">
              <given_name>Karl-Ludwig W.</given_name>
              <surname>Brackwell</surname>
            </person_name>
            <person_name contributor_role="editor" sequence="first">
              <given_name>Marthe</given_name>
              <surname>Ashgrove</surname>
            </person_name>
          </contributors>
          <titles>
            <title>Heimat, Region, and Empire</title>
          </titles>
          <publication_date media_type="print">
            <month>10</month>
            <day>17</day>
            <year>2012</year>
          </publication_date>
          <isbn>9780230391116</isbn>
          <publisher>
            <publisher_name>Palgrave Macmillan</publisher_name>
          </publisher>
          <doi_data>
            <doi>10.1057/9780230391116</doi>
            <resource>http://www.palgraveconnect.com/doifinder/10.1057/9780230391116</resource>
          </doi_data>
        </book_metadata>
        <content_item component_type="chapter">
          <contributors>
            <person_name contributor_role="author" sequence="first">
              <given_name>Osbert</given_name>
              <surname>Wexcombe</surname>
            </person_name>
          </contributors>
          <titles>
            <title>Conceptions, Competences and Limits of German Regional Planning during the Four Year Plan, 1936@C1@1940</title>
          </titles>
          <doi_data>
            <doi>10.1057/9780230391116.0016</doi>
            <resource>http://www.palgraveconnect.com/doifinder/10.1057/9780230391116.0016</resource>
          </doi_data>
        </content_item>
      </book>
    </crossref>
  </doi_record>
</doi_records>`.replace("@C1@", "\u00e2\u0080\u0093");
    /** DataCite: arXiv's 10.48550/arXiv.1706.03762, and a report, 10.12763/ONA1045. */
    const ARXIV = String.raw`{
 "id": "https://doi.org/10.48550/arxiv.1706.03762",
 "doi": "10.48550/ARXIV.1706.03762",
 "url": "https://arxiv.org/abs/1706.03762",
 "types": {
  "ris": "GEN",
  "bibtex": "misc",
  "citeproc": "article",
  "schemaOrg": "CreativeWork",
  "resourceType": "Article",
  "resourceTypeGeneral": "Preprint"
 },
 "creators": [
  {
   "name": "Copperfeld, Alban",
   "nameType": "Personal",
   "givenName": "Alban",
   "familyName": "Copperfeld"
  },
  {
   "name": "Dunmarsh, Nils",
   "nameType": "Personal",
   "givenName": "Nils",
   "familyName": "Dunmarsh"
  },
  {
   "name": "Elmsworth, Nora",
   "nameType": "Personal",
   "givenName": "Nora",
   "familyName": "Elmsworth"
  }
 ],
 "titles": [
  {
   "title": "Attention Is All You Need"
  }
 ],
 "publisher": {
  "name": "arXiv"
 },
 "container": {},
 "subjects": [
  {
   "lang": "en",
   "subject": "Computation and Language (cs.CL)",
   "subjectScheme": "arXiv"
  },
  {
   "lang": "en",
   "subject": "Machine Learning (cs.LG)",
   "subjectScheme": "arXiv"
  },
  {
   "subject": "FOS: Computer and information sciences",
   "subjectScheme": "Fields of Science and Technology (FOS)"
  },
  {
   "subject": "FOS: Computer and information sciences",
   "schemeUri": "http://www.oecd.org/science/inno/38235147.pdf",
   "subjectScheme": "Fields of Science and Technology (FOS)"
  }
 ],
 "contributors": [],
 "dates": [
  {
   "date": "2017-06-12T17:57:34Z",
   "dateType": "Submitted",
   "dateInformation": "v1"
  },
  {
   "date": "2017-06-13T00:13:31Z",
   "dateType": "Updated",
   "dateInformation": "v1"
  },
  {
   "date": "2017-06",
   "dateType": "Available",
   "dateInformation": "v1"
  },
  {
   "date": "2017",
   "dateType": "Issued"
  }
 ],
 "publicationYear": 2017,
 "identifiers": [
  {
   "identifier": "1706.03762",
   "identifierType": "arXiv"
  }
 ],
 "sizes": [],
 "formats": [],
 "version": "7",
 "rightsList": [
  {
   "rights": "arXiv.org perpetual, non-exclusive license",
   "rightsUri": "http://arxiv.org/licenses/nonexclusive-distrib/1.0/"
  }
 ],
 "descriptions": [
  {
   "description": "The dominant sequence transduction models are based on complex recurrent or convolutional neural networks in an encoder-decoder configuration. The best performi",
   "descriptionType": "Abstract"
  },
  {
   "description": "15 pages, 5 figures",
   "descriptionType": "Other"
  }
 ],
 "geoLocations": [],
 "fundingReferences": [],
 "relatedIdentifiers": [],
 "relatedItems": [],
 "schemaVersion": "http://datacite.org/schema/kernel-4",
 "providerId": "arxiv",
 "clientId": "arxiv.content",
 "agency": "datacite",
 "state": "findable"
}`;
    const REPORT = String.raw`{
  "id": "https://doi.org/10.12763/ona1045",
  "doi": "10.12763/ONA1045",
  "url": "http://docnum.univ-lorraine.fr/pulsar/RCR_543952102_NA1045.pdf",
  "types": {
    "ris": "RPRT",
    "bibtex": "article",
    "citeproc": "article-journal",
    "schemaOrg": "ScholarlyArticle",
    "resourceType": "Monographie",
    "resourceTypeGeneral": "Text"
  },
  "creators": [
    {
      "name": "Heiliges Römisches Reich Deutscher Nation",
      "affiliation": []
    }
  ],
  "titles": [
    {
      "title": "Code criminel de l'empereur Charles V vulgairement appellé la Caroline contenant les loix qui sont suivies dans les jurisdictions criminelles de l'Empire et à l'usage des conseils de guerre des troupes suisses."
    }
  ],
  "publisher": {
    "name": "de l'imprimerie de Claude Simon (A Paris)"
  },
  "container": {},
  "subjects": [
    {
      "subject": "Droit",
      "subjectScheme": "Domaine"
    }
  ],
  "contributors": [
    {
      "name": "Fernside, Felix Anton. Éditeur Scientifique",
      "nameType": "Personal",
      "givenName": "Felix Anton. Éditeur Scientifique",
      "familyName": "Fernside",
      "affiliation": [],
      "contributorType": "RelatedPerson"
    },
    {
      "name": "Simon, Claude (167.?-1752). Éditeur Commercial",
      "nameType": "Personal",
      "affiliation": [],
      "contributorType": "RelatedPerson"
    },
    {
      "name": "Université De Lorraine-Direction De La Documentation Et De L'Edition",
      "affiliation": []
    }
  ],
  "dates": [
    {
      "date": "1734",
      "dateType": "Issued"
    }
  ],
  "publicationYear": 1734,
  "language": "fr",
  "identifiers": [],
  "sizes": [
    "39.79 MB",
    "402 pages"
  ],
  "formats": [
    "PDF"
  ],
  "rightsList": [],
  "descriptions": [
    {
      "description": "Le code est accompagné de commentaires de F. A. Fernside, qui signe l'épitre dédicatoire",
      "descriptionType": "Other"
    },
    {
      "description": "Reliure 18è siècle",
      "descriptionType": "Other"
    },
    {
      "description": "Ex-libris manuscrit \"Ex libris Dufour\"",
      "descriptionType": "Other"
    }
  ],
  "geoLocations": [],
  "fundingReferences": [],
  "relatedIdentifiers": [
    {
      "relationType": "Cites",
      "relatedIdentifier": "http://pulsar-bu.univ-lorraine.fr/items/show/id/12",
      "relatedIdentifierType": "URL"
    },
    {
      "relationType": "Cites",
      "relatedIdentifier": "http://docnum.univ-lorraine.fr/pulsar/RCR_543952102_ONA1045.pdf",
      "relatedIdentifierType": "URL"
    }
  ],
  "providerId": "ulor",
  "clientId": "inist.dde",
  "agency": "datacite",
  "state": "findable"
}`;
    /** mEDRA, 10.1430/8105; JaLC, 10.11467/isss2003.7.1_11. */
    const MEDRA = String.raw`{"type":"article-journal","language":"ita","author":[{"literal":"Renzo Pradelli"}],"issued":{"date-parts":[[2002]]},"container-title":"L'industria","DOI":"10.1430\/8105","ISSN":"0019-7416","issue":"4","medium":"JB","page":"559–566","publisher":"Società Editrice Il Mulino","publisher-place":"IT","title":"L'industria dopo l'euro","URL":"https:\/\/doi.org\/10.1430\/8105"}`;
    const JALC = String.raw`{"DOI": "10.11467/isss2003.7.1_11", "URL": "https://doi.org/10.11467/isss2003.7.1_11", "language": "ja", "title": "大学におけるWebメールとターミナルサービスの研究", "author": [{"given": "一", "family": "甲野"}, {"given": "二", "family": "乙川"}, {"given": "三", "family": "丙田"}, {"given": "四", "family": "丁山"}], "publisher": "標準化研究学会", "issued": {"date-parts": [[2009]]}, "volume": "7", "number": "1", "page": "11-20", "ISSN": ["13481320", "21866139"], "container-title": "Society for Standardization Studies"}`;
    /** Invented: accents, markup and a colon in the title of an article; a CSL record whose dash is spoilt; a kind of work no translator knows. */
    const MARKUP = ARTICLE.replace(/<title>[^<]*<\/title>/, "<title>Écoulement <i>in vacuo</i> of H<sub>2</sub>O &amp; “gouttes”: l’étude de Müller–Żółć &lt; 1 mm? No</title>");
    const SPOILT = JSON.stringify({ type: "article-journal", title: "Drops, 1936\u00e2\u0080\u00931940", DOI: DOI("spoilt"), author: [{ family: "Adder", given: "Ada" }], issued: { "date-parts": [[2020]] }, "container-title": "Invented Letters" });
    const UNHEARD = JSON.stringify({ type: "unheard-of", title: "A thing of a new kind", DOI: DOI("unheard"), author: [{ family: "Adder", given: "Ada" }] });

    let wv, win, MY, origRequest, origFind, origGet;
    /** DOI => what doi.org answers; every request asked: its address and options; run while one is under way. */
    let answers = {}, asked = [], during = null;
    const made = [];

    class Refused extends Error { constructor(status) { super("HTTP " + status); this.status = status; this.xmlhttp = { status, getResponseHeader: () => null }; } }

    before(async function () {
        wv = wvT.plugin();
        win = Zotero.getMainWindow();
        MY = Zotero.Libraries.userLibraryID;
        await Zotero.Translators.init();
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async () => false;
        origRequest = Zotero.HTTP.request;
        origGet = Zotero.Translate.Search.prototype.getTranslators;
        Zotero.HTTP.request = async (method, url, options = {}) => {
            // The runner's own report of each case goes to this computer.
            if (!/^https:/.test(url)) return origRequest.call(Zotero.HTTP, method, url, options);
            if (Services.io.offline) throw new /** @type {any} */ (Zotero.HTTP).BrowserOfflineException();
            asked.push({ url, options: { ...options } });
            const a = answers[decodeURIComponent(url.replace(/^https:\/\/doi\.org\//, ""))];
            if (during) await during();
            if (typeof a !== "string") throw new Refused(a || 404);
            return { status: 200, response: a, responseText: a, responseURL: url, getResponseHeader: () => null, getAllResponseHeaders: () => "" };
        };
        await win.ZoteroPane.collectionsView.selectLibrary(MY);
    });
    beforeEach(function () { answers = {}; asked = []; during = null; wv._wvAmCrForget(); });
    afterEach(async function () {
        Zotero.Translate.Search.prototype.getTranslators = origGet;
        const p = win.document.getElementById("wv-am-panel");
        if (p) { p.hidePopup(); p.remove(); }
        for (const it of made.splice(0)) if (it && Zotero.Items.get(it.id)) await it.eraseTx();
        wv._wvAmFoldReset();
    });
    after(function () {
        Zotero.HTTP.request = origRequest;
        Zotero.Attachments.addAvailableFile = origFind;
    });

    /** What an item holds, but for what no two items share. */
    const holds = (it) => {
        const j = it.toJSON();
        for (const k of ["key", "version", "dateAdded", "dateModified"]) delete j[k];
        if (j.accessDate) j.accessDate = String(j.accessDate).slice(0, 10);
        return j;
    };
    const notes = (it) => it.getNotes().map((id) => { const n = /** @type {any} */ (Zotero.Items.get(id)); made.push(n); return n.getNote(); });
    const add = async (doi, w) => { const job = await wv._wvAmAdd(w || win, { doi, arxiv: "" }, "", { libraryID: MY, collectionID: null }); if (job.item) made.push(job.item); return job; };
    /** Zotero's own lookup of `doi`, no hand of ours in its request. */
    const alone = async (doi) => { const r = await wv._wvAmLookup({ key: "DOI", value: doi }, { libraryID: MY, collectionID: null }); made.push(...r); return r; };
    /** Sent by Weavero: once, whatever the answer. */
    const ours = (r) => r.options.errorDelayMax === 0 && r.options.noRetryOnThrottle === true;

    /** `doi` added, and looked up by Zotero alone: the same item. The item. */
    async function same(doi) {
        const job = await add(doi);
        assert.equal(job.state, "saved", job.error);
        assert.lengthOf(asked, 1, "one request");
        assert.isTrue(ours(asked[0]), "ours");
        assert.equal(asked[0].url, "https://doi.org/" + encodeURIComponent(doi));
        assert.equal(asked[0].options.headers.Accept, ACCEPT, "with what the translator asked for");
        const mine = holds(job.item), mineNotes = notes(job.item);
        const [it] = await alone(doi);
        assert.lengthOf(asked, 2);
        assert.isFalse(ours(asked[1]), "fixture: Zotero's own");
        assert.deepEqual(mine, holds(it));
        assert.deepEqual(mineNotes, notes(it));
        return mine;
    }

    it("an article and a chapter of Crossref", async function () {
        answers = { [DOI("article")]: ARTICLE, [DOI("chapter")]: CHAPTER };
        const a = await same(DOI("article"));
        assert.equal(a.itemType, "journalArticle");
        assert.equal(a.libraryCatalog, "DOI.org (Crossref)");
        assert.equal(a.creators[0].lastName, "Adderley");
        asked = [];
        const c = await same(DOI("chapter"));
        assert.equal(c.itemType, "bookSection");
        assert.equal(c.bookTitle, "Heimat, Region, and Empire");
        assert.equal(c.ISBN, "978-0-230-39111-6");
    });

    it("DataCite: a preprint and a report", async function () {
        answers = { [DOI("arxiv")]: ARXIV, [DOI("report")]: REPORT };
        const p = await same(DOI("arxiv"));
        assert.equal(p.itemType, "preprint");
        assert.equal(p.libraryCatalog, "DOI.org (Datacite)");
        assert.isOk(p.tags.length, "its subjects");
        asked = [];
        assert.equal((await same(DOI("report"))).language, "fr");
    });

    it("mEDRA and JaLC, by their CSL record", async function () {
        answers = { [DOI("medra")]: MEDRA, [DOI("jalc")]: JALC };
        const m = await same(DOI("medra"));
        assert.equal(m.title, "L'industria dopo l'euro");
        assert.equal(m.libraryCatalog, "DOI.org (CSL JSON)");
        asked = [];
        assert.equal((await same(DOI("jalc"))).creators[0].lastName, "甲野");
    });

    it("accents and markup in a title, its short title, a spoilt dash, a kind of work nobody knows", async function () {
        answers = { [DOI("markup")]: MARKUP, [DOI("spoilt")]: SPOILT, [DOI("unheard")]: UNHEARD };
        const m = await same(DOI("markup"));
        assert.include(m.title, "Müller–Żółć");
        assert.include(m.title, "<i>in vacuo</i>");
        assert.match(m.shortTitle, /“gouttes”$/);
        asked = [];
        assert.equal((await same(DOI("spoilt"))).title, "Drops, 1936–1940", "repaired by Zotero's translator");
        asked = [];
        await same(DOI("unheard"));
    });

    // ---- what goes wrong ------------------------------------------------------------------------------------------------
    it("an empty answer, a web page, a broken record: nothing is added, as with Zotero alone", async function () {
        const bad = { empty: "", page: "<html><body>Sorry</body></html>", broken: "<doi_records><crossref><journal>", json: "{\"type\":" };
        for (const [k, body] of Object.entries(bad)) {
            answers = { [DOI(k)]: body };
            asked = [];
            const job = await add(DOI(k));
            let r = [], thrown = false;
            try { r = await alone(DOI(k)); } catch (e) { thrown = true; }
            assert.lengthOf(r, 0, k + ": fixture, Zotero alone finds nothing");
            assert.equal(job.state, "failed", k);
            assert.match(job.error.replace(/[⁨⁩]/g, ""), /^Zotero could not save DOI /, k + (thrown ? " (thrown)" : ""));
            assert.isNotOk(job.item, k);
            assert.lengthOf(asked, 2, k + ": once each");
        }
    });

    it("Zotero set offline: said in Zotero's words, for a DOI, an arXiv ID and a reference without either; Try Again adds the paper once it is back", async function () {
        answers = { [DOI("article")]: ARTICLE };
        const was = Services.io.offline, words = Zotero.getString("general.browserIsOffline", Zotero.appName), to = { libraryID: MY, collectionID: null }, jobs = [];
        assert.include(words, Zotero.appName, "fixture: Zotero's sentence");
        Services.io.offline = true;
        try {
            for (const ids of [{ doi: DOI("article"), arxiv: "" }, { doi: "", arxiv: "2101.00031" },
                { doi: "", arxiv: "", ref: "Rivera NK, Zhang Y, Okafor A. 2011. Effect of chamber pressure on the breakup of a liquid sheet. Exp. Fluids 51:483-91" }]) jobs.push(await wv._wvAmAdd(win, ids, "", to));
        }
        finally { Services.io.offline = was; }
        assert.deepEqual(jobs.map((j) => [j.error, !!j.retry]), jobs.map(() => [words, true]));
        assert.lengthOf(asked, 0);
        await wv._wvAmAgain(jobs[0]);
        if (jobs[0].item) made.push(jobs[0].item);
        assert.equal(jobs[0].state, "saved", jobs[0].error);
    });

    it("a fault of ours in the asking: Zotero asks by itself, and the paper is added", async function () {
        answers = { [DOI("fault")]: ARTICLE };
        const at = Zotero.HTTP.request;
        Zotero.HTTP.request = async (method, url, /** @type {any} */ options) => { if (options && options.notificationCallbacks) throw new TypeError("WV-TEST: the asking failed"); return at.call(Zotero.HTTP, method, url, options); };
        try { assert.equal((await add(DOI("fault"))).state, "saved"); }
        finally { Zotero.HTTP.request = at; }
        assert.lengthOf(asked, 1);
        assert.isFalse(ours(asked[0]), "Zotero's own request");
    });

    // ---- the user's translators -----------------------------------------------------------------------------------------
    const found = (list) => { Zotero.Translate.Search.prototype.getTranslators = async () => list; };
    const theDoi = () => Zotero.Translators.get("b28d0d42-8549-4c6d-83fc-8382874a5cb9");
    const own = (code, was) => ({ ...was, translatorID: "00000000-0000-4000-8000-0000000000aa", label: "WV-TEST own", translatorType: 8, priority: 50, code });

    it("another translator of the user's, before Zotero's: its record, and doi.org is not asked", async function () {
        answers = { "https://elsewhere.example/r": "WV-TEST of its own" };
        const info = JSON.stringify({ translatorID: "00000000-0000-4000-8000-0000000000aa", label: "WV-TEST own", translatorType: 8 });
        found([own(info + "\nfunction detectSearch() { return true; }\nasync function doSearch() { let t = await requestText('https://elsewhere.example/r', { headers: { Accept: 'text/own' } }); let i = new Zotero.Item('book'); i.title = t; i.complete(); }", {}), theDoi()]);
        const job = await add(DOI("own"));
        assert.equal(job.state, "saved", job.error);
        assert.equal(job.item.getField("title"), "WV-TEST of its own");
        assert.equal(Zotero.ItemTypes.getName(job.item.itemTypeID), "book");
        assert.deepEqual(asked.map((r) => r.url), ["https://elsewhere.example/r"]);
        assert.isFalse(ours(asked[0]), "asked by Zotero");
    });

    it("Zotero's DOI translator changed by the user, or gone: the change counts, and what is not there finds nothing", async function () {
        answers = { [DOI("changed")]: ARTICLE };
        const code = await Zotero.Translators.getCodeForTranslator(theDoi());
        const changed = code.replace("item.libraryCatalog = \"DOI.org (Crossref)\"", "item.libraryCatalog = \"WV-TEST changed\"");
        assert.notEqual(changed, code, "fixture");
        found([own(changed, theDoi())]);
        assert.equal((await add(DOI("changed"))).item.getField("libraryCatalog"), "WV-TEST changed");
        found([]);
        asked = [];
        assert.equal((await add(DOI("gone"))).state, "failed");
        assert.lengthOf(asked, 0);
    });

    it("another lookup of the same DOI at the same time, the magic wand's or another plugin's, sees nothing of it; nothing shared is changed", async function () {
        answers = { [DOI("two")]: ARTICLE };
        const P = Zotero.Translate.Search.prototype, B = Zotero.Translate.Base.prototype, U = /** @type {any} */ (Zotero.Utilities).Translate.prototype, was = [P._generateSandbox, B._generateSandbox, U.requestText, Zotero.HTTP.request];
        let open;
        const held = new Promise((r) => { open = r; });
        during = () => held;
        const mine = add(DOI("two"));
        try {
            assert.ok(await wvT.waitFor(() => asked.length === 1, 8000, 20), "ours is asked");
            const other = /** @type {any} */ (new Zotero.Translate.Search());
            other.setIdentifier({ DOI: DOI("two") });
            other.setTranslator(await other.getTranslators());
            const theirs = other.translate({ libraryID: false });
            assert.ok(await wvT.waitFor(() => asked.length === 2, 8000, 20), "theirs is asked, while ours is");
            assert.deepEqual(asked.map(ours), [true, false]);
            assert.isFalse(Object.prototype.hasOwnProperty.call(other, "_generateSandbox"));
            assert.deepEqual([P._generateSandbox, B._generateSandbox, U.requestText, Zotero.HTTP.request], was);
            open();
            assert.equal((await mine).state, "saved");
            assert.lengthOf(await theirs, 1);
        }
        finally { open(); }
    });

    // ---- no eye on Zotero's network, and the end of things --------------------------------------------------------------
    const TOPICS = ["http-on-opening-request", "http-on-modify-request", "http-on-before-connect", "http-on-examine-response", "http-on-examine-cached-response", "http-on-examine-merged-response", "http-on-stop-request"];
    const eyes = () => TOPICS.map((t) => { const e = Services.obs.enumerateObservers(t); let n = 0; while (e.hasMoreElements()) { e.getNext(); n++; } return t + " " + n; });

    it("no observer of the network is registered during an Add, of a DOI or of an arXiv ID", async function () {
        answers = { [DOI("eyes")]: ARTICLE };
        const was = eyes(), seen = [];
        during = async () => { seen.push(eyes()); };
        assert.equal((await add(DOI("eyes"))).state, "saved");
        await wv._wvAmAdd(win, { doi: "", arxiv: "2101.00001" }, "", { libraryID: MY, collectionID: null });
        assert.isAtLeast(seen.length, 2, "looked at while each was asked: " + asked.map((r) => r.url));
        for (const s of seen) assert.deepEqual(s, was);
        assert.deepEqual(eyes(), was);
    });

    it("the window closed while doi.org is asked: the paper under way is saved once, as with Cancel, and nothing more is asked", async function () {
        answers = { [DOI("window")]: ARTICLE };
        const keep = Zotero.getMainWindows(), B = await wvT.openMainWindow();
        assert.isOk(B, "fixture: a second main window");
        let open;
        const held = new Promise((r) => { open = r; });
        try {
            during = () => held;
            const p = add(DOI("window"), B);
            assert.ok(await wvT.waitFor(() => asked.length === 1, 8000, 20), "asked");
            await wvT.closeMainWindowsBut(keep);
            open();
            const job = await p;
            assert.equal(job.state, "saved", job.error);
            assert.lengthOf(asked, 1);
        }
        finally { open(); await wvT.closeMainWindowsBut(keep); }
    });
});
