// Which journal articles are taken for reviews, by their title or their journal (src/lib/libover-review.ts). Invented titles.
import { expect } from "chai";
import { wvLoReviewJournal, wvLoReviewTitle } from "../../src/lib/libover-review";

describe("Library Overview: reviews, by the signs that need no network", () => {
    it("titles that call the article a review", () => {
        for (const t of ["Slow gels: a review", "Slow gels - A Review", "Slow gels\u2014Review", "Slow gels (review)", "A review of slow gels", "Review of slow gels", "Review: slow gels", "Review article: slow gels", "Gels and foams: a critical review and new measurements",
            "A systematic review and meta-analysis of gels", "Theoretical Review and Illustrations of Gels", "Reviews on slow gels", "Gels: an invited review", "Slow-gels-review", "Les gels lents : une revue", "Langsame Gele: ein \u00dcbersichtsartikel", "\u00dcbersichtsartikel", "Langsame Gele: ein U\u0308bersichtsartikel", "Heat exchanger design: review and perspectives", "Diseases of the tomato: review", "Slow gels in Toronto review", "Revue de la litt\u00e9rature sur les gels", "\u51dd\u80f6\u7814\u7a76\u7efc\u8ff0"]) expect(wvLoReviewTitle(t), t).to.equal(true);
    });
    it("titles that say the word of something else", () => {
        for (const t of ["PHYSICAL REVIEW Q 5, 054003 Slow gels", "The peer review of gels", "Acknowledgment to Reviewers of Gels", "Editorial: Review changes", "Some opinions on the review process", "Erratum: Slow gels: a review", "Reply to \u201cSlow gels: a review\u201d", "Reviewing gels", "Gels under review", "Review of \u201cGelpad\u201d",
            "How to review gels", "The design review of gels", "Slow gels under  review", "Many reviews of gels", "Slow gels", "A preview of gels", "The gel's revue theater"]) expect(wvLoReviewTitle(t), t).to.equal(false);
    });
    it("journals of reviews; the Physical Review family is none", () => {
        for (const j of ["Annual Review of Fluid Mechanics", "Annual Reviews of Fluid Mechanics", "Chemical Reviews", "Reviews of Modern Physics", "Nature Reviews Materials", "Earth-Science Reviews", "Current Opinion in Colloid & Interface Science", "Current Opinion in Colloid &amp; Interface Science", "Reports on Progress in Physics", "Physics Reports",
            "Progress in Aerospace Sciences", "Advances in Colloid and Interface Science", "Trends in Biotechnology", "TrAC Trends in Analytical Chemistry"]) expect(wvLoReviewJournal(j), j).to.equal(true);
        for (const j of ["Physical Review Letters", "Physical Review E", "Physical Review", "Review of Scientific Instruments", "SIAM Review", "Monthly Weather Review", "Scientific Reports", "Advances in Mechanical Engineering", "Progress in Turbulence", "Trends in Applied Sciences Research", "Advances in Space Research", "Biophysical Reviews and Letters", "Harvard Law Review", ""]) expect(wvLoReviewJournal(j), j).to.equal(false);
    });
});
