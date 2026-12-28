// Node-tier unit tests for counts140: the citation alerts and the watched papers count in the
// Feeds ranking, its reasons and its related papers, as the followed researchers do, by default
// (MJT 2026-12-19 22:10, voice, relayed: "Tu peux faire par defaut que ca compte de partout").
// One person, one paper, counts once.
import { expect } from "chai";
import { wvFdCitedIn } from "../../src/lib/feeds-follow";
import { wvFdExportDoc, wvFdNameParse, wvFdScore, WV_FD_WEIGHTS, wvFdWatchedIs, wvFdWatchedKeys, wvFdWatchedUnique, wvFdWatchedAt, wvFdWatchedWithout, WV_FD_MIN_COSINE } from "../../src/lib/feed-score";

const names = (...a: string[]) => a.map(wvFdNameParse);
const fol = (name: string, forms: string[] = []) => ({ name, forms });

describe("counts140 -- the citation alerts among a feed item's authors (wvFdCitedIn)", () => {
    it("an author on a citation alert is named, as typed", () => {
        expect(wvFdCitedIn(["Villerond, Emeric"], [], names("E. Villerond", "J. Eggerlin"))).to.deep.equal(["Villerond, Emeric"]);
    });

    it("nobody on a citation alert, or no author on one: nothing", () => {
        expect(wvFdCitedIn([], [], names("E. Villerond"))).to.deep.equal([]);
        expect(wvFdCitedIn(["Lostrel, Dorvin"], [], names("E. Villerond"))).to.deep.equal([]);
        expect(wvFdCitedIn(["   "], [], names("E. Villerond"))).to.deep.equal([]);
    });

    it("an author a follow already counts is not counted again (one person once)", () => {
        expect(wvFdCitedIn(["Villerond, Emeric"], [fol("Villerond, Emeric")], names("E. Villerond"))).to.deep.equal([]);
        // Followed under another form of the record: still the same person.
        expect(wvFdCitedIn(["Villerond, E."], [fol("Villerond, Emeric", ["E. Villerond"])], names("Emeric Villerond"))).to.deep.equal([]);
        // Another author of the same item is still counted.
        expect(wvFdCitedIn(["Eggerlin, Jorn"], [fol("Villerond, Emeric")], names("E. Villerond", "J. Eggerlin"))).to.deep.equal(["Eggerlin, Jorn"]);
    });

    it("two spellings of one person on the list, or one name that fits two authors: one entry", () => {
        expect(wvFdCitedIn(["Eggerlin, Jorn", "J. Eggerlin"], [], names("Jorn Eggerlin"))).to.deep.equal(["Eggerlin, Jorn"]);
        expect(wvFdCitedIn(["Smith, J."], [], names("John Smith", "Jane Smith"))).to.deep.equal(["Smith, J."]);
    });

    it("two different people on the list, both authors: both, in the authors' order", () => {
        expect(wvFdCitedIn(["Lostrel, Dorvin", "Eggerlin, Jorn"], [], names("J. Eggerlin", "D. Lostrel"))).to.deep.equal(["Eggerlin, Jorn", "Lostrel, Dorvin"]);
    });
});

describe("counts140 -- the score of the citation alerts", () => {
    const W = WV_FD_WEIGHTS;

    it("a citation alert alone weighs a follow: cited, then followedExtra per other person", () => {
        expect(wvFdScore({ cited: ["A"] }).raw).to.equal(W.cited);
        expect(wvFdScore({ cited: ["A", "B"] }).raw).to.equal(W.cited + W.followedExtra);
        expect(wvFdScore({ cited: ["A"] }).reasons.map((r) => r.k)).to.deep.equal(["cited"]);
        expect(wvFdScore({ cited: ["A"] }).reasons[0].names).to.deep.equal(["A"]);
    });

    it("followed and cited people are one group: never a second full weight", () => {
        // 40 + 10 for the second followed, + 10 for the one cited = 60 = three followed people.
        const both = wvFdScore({ followed: ["A", "B"], cited: ["C"] });
        expect(both.raw).to.equal(wvFdScore({ followed: ["A", "B", "C"] }).raw);
        expect(both.reasons.map((r) => r.k)).to.deep.equal(["followed", "cited"]);
        expect(wvFdScore({ followed: ["A"], cited: ["B"] }).raw).to.equal(W.followed + W.followedExtra);
    });

    it("no citation alert: the score is what it was", () => {
        const a = wvFdScore({ own: { s: 0.3, id: 1 }, followed: ["A"], alerts: ["x"] });
        const b = wvFdScore({ own: { s: 0.3, id: 1 }, followed: ["A"], alerts: ["x"], cited: [] });
        expect(b).to.deep.equal(a);
    });
});

describe("counts140 -- the feed paper IS a watched paper (wvFdWatchedIs)", () => {
    const T = "Drop splashing on a dry smooth surface";
    const lines = ["10.1103/PhysRevLett.94.184505 " + T, "Bubble entrapment under an impacting drop"];

    it("the same DOI, written any way", () => {
        expect(wvFdWatchedIs(lines, "10.1103/physrevlett.94.184505", "")).to.equal(lines[0]);
        expect(wvFdWatchedIs(lines, "https://doi.org/10.1103/PhysRevLett.94.184505", "Another title")).to.equal(lines[0]);
    });

    it("the same title when one side has no DOI (case, punctuation and spaces aside)", () => {
        expect(wvFdWatchedIs(lines, "", "Drop  splashing on a dry, smooth surface.")).to.equal(lines[0]);
        expect(wvFdWatchedIs(lines, "10.1017/jfm.2020.1", "Bubble entrapment under an impacting drop")).to.equal(lines[1]);
    });

    it("two DOIs that differ are two papers, even with one title (feeds-11's rule)", () => {
        expect(wvFdWatchedIs(lines, "10.48550/arXiv.2401.00001", T)).to.equal(null);
    });

    it("a short title names nothing; nothing watched, nothing matched", () => {
        expect(wvFdWatchedIs(["Editorial"], "", "Editorial")).to.equal(null);
        expect(wvFdWatchedIs([], "10.1/x", T)).to.equal(null);
        expect(wvFdWatchedIs(lines, "", "")).to.equal(null);
    });

    it("two lines of one paper: the first one, once", () => {
        expect(wvFdWatchedIs(["10.1103/PhysRevLett.94.184505", "10.1103/PhysRevLett.94.184505 " + T], "10.1103/PhysRevLett.94.184505", T))
            .to.equal("10.1103/PhysRevLett.94.184505");
    });

    it("a line's keys: its DOI cleaned and its title compacted", () => {
        const k = wvFdWatchedKeys(lines[0]);
        expect(k.doi).to.equal("10.1103/physrevlett.94.184505");
        expect(k.title).to.equal(wvFdWatchedKeys(T).title);
        expect(wvFdWatchedKeys(T).doi).to.equal("");
    });
});

describe("counts140 -- one watched paper, one line (wvFdWatchedUnique)", () => {
    it("a DOI line and a DOI + title line of one paper: one line, with the title", () => {
        expect(wvFdWatchedUnique(["10.1234/abc", "10.1234/ABC Drop splashing on a dry smooth surface"])).to.deep.equal(["10.1234/abc Drop splashing on a dry smooth surface"]);
    });

    it("a title line and the same title with a DOI: one line, with the DOI (review 2026-12-27)", () => {
        const T = "Drop splashing on a dry smooth surface";
        expect(wvFdWatchedUnique([T, "10.1234/abc " + T])).to.deep.equal(["10.1234/abc " + T]);
    });

    it("the alerts file keeps the DOI of a paper whose title line comes first", () => {
        const T = "Drop splashing on a dry smooth surface";
        const doc = wvFdExportDoc({ myNames: [], followed: [], citedPersons: [], watched: [T, "10.1234/abc " + T], alerts: [] } as any, new Date("2026-12-27T12:00:00Z")) as any;
        expect(doc.watched_works).to.deep.equal([{ doi: "10.1234/abc", label: T, enabled: true }]);
    });

    it("a DOI line and a title line that a later line joins become one, in the first one's place (2026-12-27)", () => {
        const T = "Drop splashing on a dry smooth surface", all = "10.1234/abc " + T, other = "10.9/z Another paper with a long title";
        for (const l of [["10.1234/abc", other, T, all], [T, other, "10.1234/abc", all]]) expect(wvFdWatchedUnique(l)).to.deep.equal([all, other]);
    });

    it("different papers all kept, in order", () => {
        const l = ["10.1234/a First paper with a long enough title", "10.1234/b Second paper with a long enough title", "A third paper known by its title"];
        expect(wvFdWatchedUnique(l)).to.deep.equal(l);
    });
    it("a line that has its title keeps it, whatever a later line of the same DOI says", () => {
        const first = "10.1234/abc Drop splashing on a dry smooth surface";
        expect(wvFdWatchedUnique([first, "10.1234/abc Another wording of the title"])).to.deep.equal([first]);
        expect(wvFdWatchedUnique([first, "10.1234/abc"])).to.deep.equal([first]);
    });
});

describe("review 2026-12-27 -- Watch for Citations unticked (wvFdWatchedWithout)", () => {
    const T = "Drop splashing on a dry smooth surface";
    it("every line that names the paper goes, the others stay in order", () => {
        const l = ["10.1234/a First paper with a long enough title", "10.1234/abc " + T, T, "A third paper known by its title"];
        const left = wvFdWatchedWithout(l, "10.1234/abc", T);
        expect(left).to.deep.equal([l[0], l[3]]);
        expect(wvFdWatchedAt(left, "10.1234/abc", T)).to.equal(-1);
    });
    it("the title line in other punctuation goes too", () => {
        expect(wvFdWatchedWithout(["10.1234/abc", "Drop splashing on a dry, smooth surface."], "10.1234/abc", T)).to.deep.equal([]);
    });
    it("a line of the same title with another DOI is another paper", () => {
        const l = ["10.48550/arXiv.9 " + T, "10.1234/abc " + T];
        expect(wvFdWatchedWithout(l, "10.1234/abc", T)).to.deep.equal([l[0]]);
    });
});

describe("counts140 -- the score of the watched papers", () => {
    const W = WV_FD_WEIGHTS;

    it("the feed paper is a watched one: `watched`, once, with its line", () => {
        const r = wvFdScore({ watched: "10.1/abc" });
        expect(r.raw).to.equal(W.watched);
        expect(r.reasons.map((x) => x.k)).to.deep.equal(["watched"]);
        expect(r.reasons[0].q).to.deep.equal(["10.1/abc"]);
    });

    it("close to a watched paper: textWatched x the closeness, pointing at it", () => {
        const r = wvFdScore({ watchedNear: { s: 0.25, id: 7 } });
        expect(r.raw).to.be.closeTo(W.textWatched * 0.25, 1e-9);
        expect(r.reasons[0]).to.include({ k: "watchedNear", id: 7 });
    });

    it("under the minimum closeness: nothing", () => {
        expect(wvFdScore({ watchedNear: { s: WV_FD_MIN_COSINE - 0.001, id: 7 } }).raw).to.equal(0);
    });

    it("the user's own paper that is also watched counts once, as their own", () => {
        const both = wvFdScore({ own: { s: 0.3, id: 7 }, watchedNear: { s: 0.3, id: 7 } });
        expect(both.raw).to.be.closeTo(W.textOwn * 0.3, 1e-9);
        expect(both.reasons.map((x) => x.k)).to.deep.equal(["own"]);
        // Another watched paper still counts beside the own one.
        const two = wvFdScore({ own: { s: 0.3, id: 7 }, watchedNear: { s: 0.2, id: 8 } });
        expect(two.reasons.map((x) => x.k)).to.deep.equal(["own", "watchedNear"]);
    });

    it("nothing watched: the score is what it was", () => {
        const a = wvFdScore({ own: { s: 0.3, id: 1 }, followed: ["A"] });
        expect(wvFdScore({ own: { s: 0.3, id: 1 }, followed: ["A"], watched: null, watchedNear: null })).to.deep.equal(a);
    });
});

describe("counts140 -- the alerts file names one person, one paper, once", () => {
    const now = new Date("2026-12-19T23:00:00Z");
    const lists = (o: Partial<{ followed: string[]; citedPersons: string[]; watched: string[] }>) =>
        Object.assign({ myNames: [], followed: [], alerts: [], watched: [], citedPersons: [] }, o);

    it("a DOI line and a DOI + title line of one paper: one watched work, with its title", () => {
        const doc = wvFdExportDoc(lists({ watched: ["10.1017/JFM.2023.13", "10.1017/jfm.2023.13 Drop impact on films"] }), now);
        expect(doc.watched_works).to.deep.equal([{ doi: "10.1017/jfm.2023.13", label: "Drop impact on films", enabled: true }]);
    });

    it("two spellings of one person: one entry, the first spelling", () => {
        const doc = wvFdExportDoc(lists({ citedPersons: ["Eggerlin, Jorn", "J. Eggerlin"], followed: ["Villerond, Emeric", "E. Villerond"] }), now);
        expect(doc.cited_people.map((e: { name: string }) => e.name)).to.deep.equal(["Eggerlin, Jorn"]);
        expect(doc.followed_authors.map((e: { name: string }) => e.name)).to.deep.equal(["Villerond, Emeric"]);
    });

    it("two people who only share a surname and an initial stay two", () => {
        const doc = wvFdExportDoc(lists({ citedPersons: ["Gao, Tian-Ying", "Gao, Tian"] }), now);
        expect(doc.cited_people.map((e: { name: string }) => e.name)).to.deep.equal(["Gao, Tian-Ying", "Gao, Tian"]);
    });

    it("a person both followed and on a citation alert is in both lists: two different alerts for the tool", () => {
        const doc = wvFdExportDoc(lists({ citedPersons: ["Eggerlin, Jorn"], followed: ["Eggerlin, Jorn"] }), now);
        expect(doc.followed_authors.length).to.equal(1);
        expect(doc.cited_people.length).to.equal(1);
    });
});
