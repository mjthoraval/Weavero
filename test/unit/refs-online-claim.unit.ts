// What goes online for References is said ONCE, in the guide, and Settings never contradicts it.
//
// History. safety-1 (code review 2026-12-02): Settings' References description said "nothing
// goes online" while Open in Browser (and the globe / gray ring of a reference you do not have)
// sends the entry's text to Crossref (lib/ref-web.ts wvRefWebCrossrefUrl, query.bibliographic)
// or opens a Google Scholar search; the description then named the lookup in every locale.
// refmulti140 cut 4 (master 2026-12-20 23:20): Add asks Crossref too, for a reference that
// writes no DOI, so the sentence named both buttons -- which made the Settings line two to three
// lines, against the one-line rule (MJT 2026-12-20 16:45, DEC-41: "Any explanation should not be
// longer than one line. Anything else should move to the online documentation").
// Decision (MJT 2026-12-22 07:21, "One line, guide (Recommended)"): the Settings line is one
// sentence; the statement -- nothing goes online unless you click Add or Open in Browser, and
// what those ask (Crossref, else a Google Scholar search) -- lives in the guide,
// docs/features/references.md "What goes online" {#online}, once. These checks hold both sides:
// the guide says it, and no locale's Settings line claims, unconditionally, that nothing goes
// online.
// citehead140 part 2 (MJT 2026-12-22 15:47, 1.4.0): Citing Papers asks OpenAlex by itself while its section is open and in
// view, with the item's DOI. Its Settings line said "found offline", the guide "Nothing goes through the Internet" and
// "Everything is found offline": the checks below hold Settings and the guide to what the code does.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node
// (as features.unit.ts).
// @ts-ignore
import { readFileSync, readdirSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LOC = join(ROOT, "src", "locale");
const GUIDE = join(ROOT, "docs", "features", "references.md");

function message(loc: string, id: string): string {
    const ftl: string = readFileSync(join(LOC, loc, "weavero.ftl"), "utf8");
    const line = ftl.split(/\r?\n/).find((l) => l.startsWith(id + " = "));
    return line ? line.slice(id.length + 3) : "";
}

/** The guide's "What goes online" section: from its heading to the next heading. */
function wvOnlineSection(md: string): string {
    const m = /^###\s+What goes online\s*\{#online\}\s*$/m.exec(md);
    if (!m) return "";
    const rest = md.slice(m.index + m[0].length);
    const next = /^#{1,3}\s/m.exec(rest);
    return next ? rest.slice(0, next.index) : rest;
}

/** Its one list of what is asked while the switch is ticked: from that line to the one that says what unticking it stops; "" without it. */
function wvByItself(md: string): string {
    const ftl: string = readFileSync(join(LOC, "en-US", "weavero.ftl"), "utf8"), label = /^weavero-pref-relations-references-citedby-auto =\r?\n\s+\.label = (.+)$/m.exec(ftl)![1];
    const sec = wvOnlineSection(md), i = sec.indexOf("**By itself, while *" + label + "* is ticked**"), j = sec.indexOf("Untick it, and none of these is sent any more without a click, also after a choice you made before.");
    return i >= 0 && j > i ? sec.slice(i, j) : "";
}

/** Each locale's way of saying "nothing goes online", as its References line said it until
 *  2026-12-22 (the safety-1 wording): found in a Settings line without the condition (Crossref
 *  named), it is the unconditional claim safety-1 removed. */
const WV_NOTHING_ONLINE: Record<string, RegExp> = {
    "en-US": /nothing goes online/i,
    de: /nichts geht online/i,
    "es-ES": /nada sale a internet/i,
    "fr-FR": /rien ne passe par internet/i,
    "it-IT": /nulla passa da internet/i,
    "zh-CN": /不会联网/,
};

/** True when `line` (a Settings description in `loc`) says nothing goes online without naming
 *  the condition. A locale with no phrase listed fails closed: it must be added above. */
function wvClaimsOffline(loc: string, line: string): boolean {
    const re = WV_NOTHING_ONLINE[loc];
    if (!re) throw new Error(loc + ": no 'nothing goes online' phrase listed");
    return re.test(line) && !/Crossref/.test(line);
}

describe("References: what goes online is said once, in the guide (safety-1; MJT 2026-12-22 07:21)", () => {
    const locales: string[] = readdirSync(LOC).filter((d: string) => !d.startsWith("."));
    const guide: string = readFileSync(GUIDE, "utf8");

    it("the guide's What goes online section names the condition and the lookups: Add, Open in Browser or Get the References from Crossref; Crossref, Google Scholar", () => {
        const sec = wvOnlineSection(guide);
        expect(sec, "a '### What goes online {#online}' section in docs/features/references.md").to.not.equal("");
        expect(sec).to.match(/For your references, nothing goes online unless you click \*\*Add\*\*, \*\*Open in Browser\*\* \([^()]*\) or \*\*Get the References from Crossref\*\*/);
        expect(sec).to.contain("Crossref");
        expect(sec).to.contain("Google Scholar");
    });

    it("the guide says it once: one 'nothing goes online unless', the other places link to #online", () => {
        expect((guide.match(/nothing goes online unless/gi) || []).length).to.equal(1);
        expect(guide).to.contain("](#online)");
    });

    // retract146, pubver146 (2026-12-26): the two questions asked without a click.
    // online357 (2026-12-27; the master: "one short list in one place", the other pages point to it).
    it("one list says all that is asked without a click while the switch is ticked, and what only a click sends; the other pages lead to it", () => {
        const auto = wvByItself(guide), sec = wvOnlineSection(guide), ftl: string = readFileSync(join(LOC, "en-US", "weavero.ftl"), "utf8");
        expect(auto.match(/^- \*[^*]+\*:/gm)).to.deep.equal(["- *The papers that cite an item*:", "- *Its similar papers*:", "- *The references of your papers without a PDF*:", "- *How often papers are cited*:", "- *The published versions of preprints*:"]);
        for (const where of ["**Citing Papers** section", "**Connections** section", "**Connections** window", "after you restart Zotero", "**Suggested**"]) expect(auto).to.contain(where);
        const click = sec.slice(sec.indexOf("**Only when you click**"));
        for (const id of ["weavero-citedby-online-find", "weavero-conn-similar-show", "weavero-refs-online-get", "weavero-conn-refs-dois"]) expect(click, id).to.contain("*" + message("en-US", id) + "*");
        for (const way of ["citing", "near"]) expect(click).to.contain("*" + new RegExp("^weavero-suggested-ask-way =[\\s\\S]*?\\[" + way + "\\] (.+)$", "m").exec(ftl)![1] + "*");
        for (const page of [["researchers.md"], ["suggested.md"], ["connections.md"], ["..", "philosophy.md"]]) expect(readFileSync(join(ROOT, "docs", "features", ...page), "utf8"), page.join("/")).to.contain("references.md#online)");
    });

    // 2026-12-30: the user's own key goes with the requests; the menu's tooltip said that only DOIs and identifiers do.
    it("what Ask OpenAlex sends: its two entries name the key too, in every language", () => {
        const KEY: Record<string, RegExp> = { "en-US": /your OpenAlex key/, de: /OpenAlex-Schlüssel/, "es-ES": /clave de OpenAlex/, "fr-FR": /clé OpenAlex/, "it-IT": /chiave OpenAlex/, "zh-CN": /OpenAlex 密钥/ };
        for (const loc of locales) {
            const m = /^weavero-suggested-ask-way-tip =[\s\S]*?^ {4}\}/m.exec(readFileSync(join(LOC, loc, "weavero.ftl"), "utf8"))![0];
            for (const way of ["citing", "near"]) expect(m.split(/\r?\n/).find((l) => l.includes("[" + way + "]")), loc + " " + way).to.match(KEY[loc]);
        }
    });

    it("the guide names the check for retracted papers, and says what is sent and to whom", () => {
        const sec = wvOnlineSection(guide);
        expect(sec).to.contain("**By itself, whatever that switch says**: the check for [retracted papers](#retracted)");
        const p = sec.split(/\r?\n/).find((l) => l.startsWith("**Retracted papers**")) || "";
        expect(p).to.contain("Zotero's server");
        expect(p).to.contain("five characters only, never the DOI or the title");
        expect(p).to.contain("extensions.zotero.retractions.enabled");
    });

    it("the published versions of preprints: when, what is sent, its switch in Settings' own words", () => {
        const p = wvOnlineSection(guide).split(/\r?\n/).find((l) => l.startsWith("**Published versions of preprints**")) || "";
        expect(p).to.contain("the DOIs of the preprints it cites are sent, all in one request");
        expect(p, "Suggested's own").to.contain("with the switch unticked it is not sent");
        expect(wvByItself(guide)).to.contain("- *The published versions of preprints*: the DOIs of the preprints.");
    });

    // counts150 (2026-12-26): the third.
    it("the references of the papers without a PDF: when, what is sent, how many requests, its switch", async () => {
        const p = wvOnlineSection(guide).split(/\r?\n/).find((l) => l.startsWith("**References of your papers without a PDF**")) || "";
        expect(p).to.contain("the DOIs of your own papers around the one in the center whose references Weavero has not read are sent, up to 100 in one request");
        const code: string = readFileSync(join(ROOT, "src", "modules", "online-lists.ts"), "utf8");
        expect(p).to.contain("**Connections** window");
        expect(wvByItself(guide)).to.contain("whose references Weavero has not read, then the numbers of these references. While the Connections window is open.");
        expect(p, "as many as the code allows").to.contain(/const REQUESTS = (\d+)/.exec(code)![1] + " requests at most");
        const rest = /const REST_MS = (\d+), REST_MOST = (\d+)/.exec(code)!;
        expect(p, "and at rest").to.contain(`one request every ${Number(rest[1]) / 1000} seconds and ${rest[2]} more at most`);
    });

    // bandrefs354 (2026-12-27): the presses in the list of the papers whose references are not known, in the interface's words.
    it("the guide names the two presses of that list and the one that writes a DOI, and what each sends", () => {
        const sec = wvOnlineSection(guide), ftl: string = readFileSync(join(LOC, "en-US", "weavero.ftl"), "utf8"), get = /^weavero-conn-refs-go =[\s\S]*?\*\[get\] (.+)$/m.exec(ftl)![1], ask: string = readFileSync(join(ROOT, "src", "lib", "band-refs.ts"), "utf8");
        expect(sec).to.contain("**" + get + "** sends their DOIs to Crossref, then, for those Crossref has no list of or does not answer for, to OpenAlex");
        expect(sec).to.contain("**" + message("en-US", "weavero-conn-refs-dois") + "**, for the papers without one, sends Crossref the title, first author and year of each");
        expect(sec).to.contain("only **" + message("en-US", "weavero-conn-refs-doi-add") + "** writes it to your item");
        expect(sec).to.contain("a click that sends " + /WV_BR_ASK_FROM = (\d+)/.exec(ask)![1] + " or more asks you first");
    });

    // refsonline141 (2026-12-23): a third click, in the words of the interface.
    it("the guide names the press that gets an item's references, in the interface's words, and says what it sends", () => {
        const label = message("en-US", "weavero-refs-online-get");
        expect(label).to.not.equal("");
        const sec = wvOnlineSection(guide);
        expect(sec).to.contain("**" + label + "**");
        expect(sec).to.contain(label + " sends the item's DOI, then, in one more request, the DOIs of its references, for their titles and authors (200 at most)");
        expect(guide.slice(guide.indexOf("### An item without a PDF {#no-pdf}"))).to.contain("Nothing is asked before you click.");
    });

    it("no locale's References line in Settings claims, unconditionally, that nothing goes online", () => {
        expect(locales).to.include("en-US");
        for (const loc of locales) {
            const m = message(loc, "weavero-pref-relations-references-desc");
            expect(m, loc + ": the message").to.not.equal("");
            expect(wvClaimsOffline(loc, m), loc + ": " + m).to.equal(false);
        }
    });

    it("Citing Papers: the guide says it asks OpenAlex, when, and what is sent", () => {
        const sec = wvOnlineSection(guide);
        const p = sec.split(/\r?\n/).find((l) => l.startsWith("**Citing Papers**: ")) || "";
        expect(p).to.contain("OpenAlex");
        expect(wvByItself(guide), "when").to.contain("When its **Citing Papers** section is open and in view, when the line of the citing papers is unfolded and in view in its open **Connections** section, and when the **Connections** window opens on it.");
        expect(p, "what").to.contain("the item's DOI is sent to OpenAlex");
    });

    it("Citing Papers: the guide claims nowhere that it works offline alone", () => {
        expect(guide).to.not.match(/everything is found offline/i);
        expect(guide).to.not.match(/nothing goes through the internet/i);
        const i = guide.indexOf("### Citing Papers {#settings-citedby}");
        expect(i).to.be.greaterThan(0);
        const set = guide.slice(i, guide.indexOf("\n### ", i + 5));
        expect(set).to.match(/asks OpenAlex for the papers citing it that you do not have/);
        expect(set).to.contain("](#online)");
    });

    it("Citing Papers: every locale's Settings line names OpenAlex and the DOI, and none says it works offline", () => {
        const OFFLINE = /offline|hors ligne|sin conexi[oó]n|离线/i;
        for (const loc of locales) {
            const m = message(loc, "weavero-pref-relations-references-citedby-desc");
            expect(m, loc + ": the message").to.not.equal("");
            expect(m, loc).to.contain("OpenAlex");
            expect(m, loc).to.contain("DOI");
            expect(OFFLINE.test(m), loc + ": " + m).to.equal(false);
        }
        // The line until 2026-12-22 is caught.
        expect(OFFLINE.test("Your papers that cite the item, found offline.")).to.equal(true);
    });

    // netgate140 (MJT 2026-12-22 18:29, "Automatic, with a visible switch").
    it("Citing Papers: the guide names the switch that stops the automatic question, in What goes online and in Settings, in Settings' own words", () => {
        const ftl: string = readFileSync(join(LOC, "en-US", "weavero.ftl"), "utf8");
        const m = /^weavero-pref-relations-references-citedby-auto =\r?\n\s+\.label = (.+)$/m.exec(ftl);
        expect(m, "the switch's label").to.not.equal(null);
        const label = "**" + m![1] + "**";
        expect(wvOnlineSection(guide)).to.contain(label);
        const i = guide.indexOf("### Citing Papers {#settings-citedby}");
        expect(guide.slice(i, guide.indexOf("\n### ", i + 5))).to.contain("- " + label);
        expect(guide, "no note to self left").to.not.match(/<!-- TODO/);
    });

    it("the switch's own line, in every language, names OpenAlex", () => {
        for (const loc of locales) expect(message(loc, "weavero-pref-relations-references-citedby-auto-desc"), loc).to.contain("OpenAlex");
    });

    it("the check has teeth: the old unconditional wording and a guide without its section are caught", () => {
        // safety-1's original en-US line, and the same claim in each locale's wording.
        expect(wvClaimsOffline("en-US", "Marks the references you have; nothing goes online, everything is local.")).to.equal(true);
        expect(wvClaimsOffline("fr-FR", "Marque les références présentes. Rien ne passe par Internet.")).to.equal(true);
        expect(wvClaimsOffline("zh-CN", "标出您已有的参考文献。不会联网。")).to.equal(true);
        // The conditional wording (the line before 2026-12-22) is not the claim.
        expect(wvClaimsOffline("en-US", "Nothing goes online unless you click Add or Open in Browser (Crossref, else Google Scholar).")).to.equal(false);
        expect(() => wvClaimsOffline("xx-XX", "anything")).to.throw(/no 'nothing goes online' phrase/);
        expect(wvOnlineSection("# References\n\n### A reference you do not have\n\nText.\n")).to.equal("");
        const noScholar = wvOnlineSection("### What goes online {#online}\n\nFor your references, nothing goes online unless you click **Add** or **Open in Browser**: Crossref.\n\n### Next\n\nGoogle Scholar.\n");
        expect(noScholar).to.contain("Crossref");
        expect(noScholar, "the section ends at the next heading").to.not.contain("Google Scholar");
    });

    // docsmap140 (2026-12-27): a source on trial is asked in a development build alone, so a public page that named it would speak of
    // something a user cannot find; the day it is switched on, the pages on what goes online must name it. Its texts wait on the
    // branch docsmap140-scix, to be merged with the change of WV_AD_ON.
    it("SciX (NASA ADS): the pages on what goes online name it when a release asks it, and only then", async () => {
        const { WV_AD_ON } = await import("../../src/lib/ads");
        const page = (f: string): string => readFileSync(join(ROOT, "docs", f), "utf8");
        const texts: Record<string, string> = { "references.md, What goes online": wvOnlineSection(guide), "researchers.md": page("features/researchers.md"), "philosophy.md": page("philosophy.md") };
        for (const [where, text] of Object.entries(texts)) expect(/SciX|NASA ADS/.test(text), where + ", with WV_AD_ON " + WV_AD_ON).to.equal(WV_AD_ON);
    });

    it("the lookup it names is the one the code makes", async () => {
        const { wvRefWebCrossrefUrl, wvRefWebScholarUrl } = await import("../../src/lib/ref-web");
        const entry = "[3] Rein M. 1993 Phenomena of liquid drop impact on solid surfaces. Fluid Dyn. Res. 12, 61-93.";
        expect(wvRefWebCrossrefUrl(entry)).to.match(/^https:\/\/api\.crossref\.org\/works\?query\.bibliographic=/);
        expect(wvRefWebScholarUrl(entry)).to.match(/^https:\/\/scholar\.google\.com\/scholar\?q=/);
    });
});
