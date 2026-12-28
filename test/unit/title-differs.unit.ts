// lib/title-differs.ts: two titles that name two works, and the same title written in two ways. The pairs are a second reader's (2026-12-27), all invented.
import { expect } from "chai";
import { wvTitleAfter, wvTitleBefore, wvTitleDiffers, wvTitleNotice, wvTitleWordDiffers, type WvTitleWhy } from "../../src/lib/title-differs";

const DR = "Drops on hot inclined plates", CR = "Learning to fold paper cranes";

const TWO: Array<[WvTitleWhy, string, string]> = [
    ["part", DR + ". Part 2. Long times", DR],
    ["part", DR + ". II. The boiling regime", DR],
    ["part", DR + ". Part II", DR],
    ["part", DR + ": Part 2", DR + ": Part 1"],
    ["part", DR + ". Part 2. Long times", DR + ". Part 1. Short times"],
    ["part", DR + " II", DR + " III"],
    ["longer", CR + ". The role of touch", CR],
    ["longer", "Do robots need sleep? The case of legged machines", "Do robots need sleep?"],
    ["longer", "Do robots need sleep? A study of battery wear, memory and joint heat", "Do robots need sleep? A study of battery wear"],
    ["longer", "Mind the sensor gap! Transfer for legged machines", "Mind the sensor gap!"],
    ["longer", CR, CR + " quickly"],
    ["longer", CR, CR + ": a second look"],
    ["longer", "“" + DR + "” revisited", DR],
    ["longer", "Beyond “learning to see in the dark”: cameras at sea", "Learning to see in the dark"],
    ["longer", "Findings of the 2019 Broken Plate Challenge", "Broken Plate Challenge"],
    ["number", "Technical report on Orvane 2.5", "Technical report on Orvane 2"],
    ["number", "Open weights language model Orvane 2.5 with tools", "Open weights language model Orvane 2"],
    ["number", "Technical report on Orvane 3", "Technical report on Orvane 2"],
    ["number", "Stability of plates at aspect ratio 1.5", "Stability of plates at aspect ratio 15"],
    ["number", "Tracking 2D hands in the wild", "Tracking 3D hands in the wild"],
    ["number", "Collision of two drops on a plate", "Collision of three drops on a plate"],
    ["sign", "Regularity of the flow for p 5", "Regularity of the flow for p < 2 and q > 5"],
    ["number", "Pumping in Type II cranes at sea", "Pumping in Type I cranes at sea"],
    ["sign", "Fast parsing of C++ programs", "Fast parsing of C programs"],
    ["sign", "Fast parsing of C++ programs", "Fast parsing of C# programs"],
    ["sign", "Regularity of the porous flow for p > 1", "Regularity of the porous flow for p < 1"],
    ["sign", "Percolation on random maps in dimension d ≥ 3", "Percolation on random maps in dimension d = 3"],
    ["sign", "Search for rare decays of the B+ meson", "Search for rare decays of the B- meson"],
    ["sign", "Kana study か き く reading", "Kana study が ぎ ぐ reading"],
    ...([["the Z′ boson", "the Z boson"], ["the Z' boson", "the Z boson"], ["the B- meson", "the B meson"], ["the η′ meson", "the η meson"], ["the π- meson", "the π+ meson"], ["cranes at -5 °C", "cranes at 5 °C"], ["decay as t^-3 at sea", "decay as t^3 at sea"], ["√2 folds of cranes", "2 folds of cranes"], ["the n! folds", "the n folds"],
        ["5 % of cranes", "5 ‰ of cranes"], ["cranes → boats", "cranes ← boats"], ["cranes ∪ boats", "cranes ∩ boats"], ["cranes ≫ boats", "cranes ≪ boats"], ["folds in F♯", "folds in F♭"], ["cranes ∈ boats", "cranes ∉ boats"]].map(([a, b]) => ["sign", "Search for " + a, "Search for " + b]) as Array<[WvTitleWhy, string, string]>),
    ["number", "Mixing at a ratio of 1:5 in cranes", "Mixing at a ratio of 15 in cranes"], ["number", "Drops at 1/2 filling of cranes", "Drops at 12 filling of cranes"], ["number", "Cranes of 3–5 folds at sea", "Cranes of 35 folds at sea"],
    ["notice", "Addendum to “" + DR + "”", DR],
    ["notice", "Retraction: “" + DR + "”", DR],
    ["notice", "Supplementary material for “" + DR + "”", DR],
    ["notice", "Rejoinder: “" + DR + "”", DR],
    ["notice", "Erratum: Drop Lett. 2, 11 (2018), “" + DR + "”", DR],
    ["notice", DR + " (Erratum)", DR],
    ["notice", "Publisher's Note: " + DR, DR + " (Erratum)"],
    ["notice", "Author Correction: " + DR, DR],
    ["notice", "Comment on ‘" + DR + "’", DR],
    ["notice", "Reply to the remarks made by Tosk and Umbral about “" + DR + "”", DR],
    ["notice", "Réponse au commentaire sur “" + DR + "”", DR],
    ["notice", "Comment on “" + DR + "”", "Reply to “Comment on ‘" + DR + "’”"],
    ...[["Hepatitis B in cranes", "Hepatitis C in cranes"], ["The α phase of paper", "The γ phase of paper"], ["Folding in C#", "Folding in F#"], ["Cranes on plates: A", "Cranes on plates: B"], ["Twenty cranes on a plate", "Thirty cranes on a plate"], ["Cranes in the thirteenth century", "Cranes in the fourteenth century"],
        ["Cranes in 1.5 s", "Cranes in 15 s"], ["A book on cranes, 2nd edition", "A book on cranes, 3rd edition"]].map(([a, b]) => ["number", a, b] as [WvTitleWhy, string, string]),
    ["part", "液滴撞击(一)", "液滴撞击(二)"], ["part", DR + ". XVI. Salt", DR + ". XVII. Salt"], ["longer", DR, DR + " (a second look)"],
    ...[["Viscous drops on plates", "Inviscid drops on plates"], ["Horizontal plates in air", "Vertical plates in air"], ["Subsonic jets in air", "Supersonic jets in air"], ["Mixed flames in air", "Premixed flames in air"]].map(([a, b]) => ["opposite", a, b] as [WvTitleWhy, string, string]),
    ["opposite", "Bounded gaps in sparse sums are possible", "Bounded gaps in sparse sums are impossible"],
    ["opposite", "Supervised parsing of old maps", "Unsupervised parsing of old maps"],
    ["opposite", "Folding cranes with glue", "Folding cranes without glue"],
    ["opposite", "Drops at high speed on plates", "Drops at low speed on plates"],
    ["opposite", "Linear waves on thin plates", "Non-linear waves on thin plates"],
    ["opposite", "Cranes do not need any glue", "Cranes do need any glue"],
    ["opposite", "The effect of glue on paper", "The effect of paper on glue"],
];

const ONE: Array<[string, string]> = [
    [CR, "Learning to Fold Paper Cranes."], [CR, "Learn- ing to fold paper cranes"], ["The folding of cranes", "Folding of cranes"],
    ["Eﬃcient ﬂat folds of paper cranes", "Efficient flat folds of paper cranes"], ["Mobius folds of large cranes", "Möbius folds of large cranes"],
    ["Folds of α-cranes at low heat", "Folds of $\\alpha$-cranes at low heat"], ["Folds of MoS2 sheets at low heat", "Folds of MoS$_2$ sheets at low heat"],
    ["Folds of MoS2 sheets at low heat", "Folds of MoS<sub>2</sub> sheets at low heat"], ["Drops at Re = 10 5 on plates", "Drops at Re = 10<sup>5</sup> on plates"],
    ["Cranes and boats from one sheet", "Cranes &amp; boats from one sheet"], ["Modelling the colour of paper cranes", "Modeling the color of paper cranes"],
    ["Percolation for d ≥ 3 on maps", "Percolation for d >= 3 on maps"], ["Percolation for d ≥ 3 on maps", "Percolation for $d \\geq 3$ on maps"],
    ["Nonlinear waves on plates", "Non-linear waves on plates"], ["Nonlinear waves on plates", "Non linear waves on plates"], ["Three- dimensional folds", "Three-dimensional folds"],
    [DR + ". Part II. Long times", DR + ", Part 2: Long times"], ["Crane folding 2.0 with hands", "Crane Folding 2.0 with Hands"], [CR, "Learning to fold paper cranes*"],
    ["Erratum: " + DR, "Erratum to: " + DR], ["Folds of 10,000 cranes", "Folds of 10000 cranes"], ["纸鹤折叠的深度学习方法研究", "纸鹤折叠的深度学习方法研究"],
    ["Folds of large cranes, Volume I", "Folds of large cranes, Volume 1"], ["Folds of cranes, report 312, at sea", "Folds of cranes, report, at sea"], ["DROPS ON HOT INCLINED PLATES", DR], [DR + ", Part l", DR + ", Part I"],
    ["Three regimes of drops", "3 regimes of drops"], ["Charge −1 cranes at sea", "Charge –1 cranes at sea"], ["Paperfolding at sea and cranes", "Paper folding at sea and cranes"],
    ["Decays of the B− meson", "Decays of the B- meson"], ["Z′ cranes at sea", "Z' cranes at sea"], ["X-ray folds of 5 cranes", "X ray folds of 5 cranes"], ["The role of IL-6 in folds", "The role of IL6 in folds"], ["A 3 × 3 fold of cranes", "A 3 x 3 fold of cranes"], ["Folds at 90° and 5% glue", "Folds at 90 ° and 5 percent glue"],
    ["Growth of cranes, 2011–2018", "Growth of cranes, 2011 - 2018"], ["1,3-cranes at sea", "1, 3-cranes at sea"], ["", CR], [CR, "—"],
    // As a PDF and Crossref write one title (the second reader's list, 2026-12-27).
    ["A study of C∗-algebras", "A study of C*-algebras"], ["A study of C⋆-algebras", "A study of $C^*$-algebras"], ["Views of Sgr A∗", "Views of Sgr A*"],
    ["Decays $B \\to K$ at sea", "Decays B → K at sea"], ["Decays B -> K at sea", "Decays $B \\rightarrow K$ at sea"], ["Folds at $\\sqrt{s}=13$ TeV", "Folds at √s = 13 TeV"], ["A mass of 5 $\\pm$ 1", "A mass of 5 ± 1"], ["Spaces of $L^{\\infty}$ folds", "Spaces of L∞ folds"],
    ["The SU(2) $\\otimes$ U(1) fold", "The SU(2)⊗U(1) fold"], ["The $\\partial$ fold of it", "The ∂ fold of it"], ["Folds at Re ~ 1000", "Folds at Re ∼ 1000"], ["Cranes at z ≈ 7", "Cranes at $z\\simeq 7$"], ["The β″ phase of cranes", "The β'' phase of cranes"],
    [DR + " II", DR + " 2"], [DR + ": 2. Tests", DR + ": II. Tests"], [DR + " (II)", DR + " II"],
    [DR + "1", DR], [DR + "<sup>1</sup>", DR], [DR + " [abstract]", DR], [DR + " (in French)", DR], [DR + " (2nd ed.)", DR], [DR + " (Erratum in: 1998, 3)", DR], ["The size of it*", "The size of it"], ["Uses of H2*", "Uses of H2"],
    ["Folds in 1,5 s", "Folds in 1.5 s"], ["Twenty-one cranes on a plate", "21 cranes on a plate"], ["Cranes in the thirteenth century", "Cranes in the 13th century"], ["Cranes &#8211; a review of 5&nbsp;years", "Cranes – a review of 5 years"], ["Cranes + boats in water", "Cranes and boats in water"],
    ["Semi-infinite plates in air", "Semiinfinite plates in air"], ["Folds of λ-cranes", "Folds of lambda-cranes"], ["The ℓ folds of it", "The l folds of it"],
];

describe("title-differs: do two titles name two works?", () => {
    for (const [why, a, b] of TWO) it(why + ": " + a + " | " + b, () => {
        expect(wvTitleDiffers(a, b)).to.equal(why);
        expect(wvTitleDiffers(b, a), "the other way round").to.equal(why);
    });
    for (const [a, b] of ONE) it("one title: " + a + " | " + b, () => {
        expect(wvTitleDiffers(a, b)).to.equal("");
        expect(wvTitleDiffers(b, a), "the other way round").to.equal("");
    });
    it("a work whose title only begins like a notice is no notice", () => {
        for (const t of ["Commented maps of old cities", "Responses of paper cranes under load", "Response to infection in cranes", "Correction to the drag law", "Corrections to scaling in drops", "Withdrawal of water from a tank", "Supplements for athletes", "Correcting folds in paper", "Retractable cranes at sea", DR]) expect(wvTitleNotice(t), t).to.equal("");
        expect(wvTitleNotice("Corrigendum to “" + CR + "”")).to.equal("erratum");
    });
    it("one word in the place of another", () => {
        for (const [a, b] of [["7", "8"], ["CO2", "CH4"], ["i", "ii"], ["two", "three"], ["2nd", "3rd"], ["1.5", "15"]]) expect(wvTitleWordDiffers(a, b), a + "/" + b).to.equal("number");
        for (const [a, b] of [["dry", "wet"], ["stable", "unstable"], ["Non-linear", "linear"], ["liquid", "solid"], ["possible", "impossible"]]) expect(wvTitleWordDiffers(b, a), a + "/" + b).to.equal(a === "Non-linear" ? "" : "opposite");
        for (const [a, b] of [["I", "1"], ["II", "2"], ["l", "I"], ["second", "2"], ["colour", "color"], ["crane", "drop"], ["", "2"], ["side", "inside"]]) expect(wvTitleWordDiffers(a, b), a + "/" + b).to.equal(a === "side" ? "opposite" : "");
    });
    it("what stands before a title found in a reference", () => {
        for (const b of ["J. Pellwick, Erratum: ", "J. Pellwick, Erratum: “", "Pellwick, J. (2019). Reply to comment on “", "J. Pellwick, Addendum to ", "J. Pellwick, ERRATUM TO: ", "Pellwick, J. Supplementary material for “",
            "J. Pellwick, Erratum: Drop Lett. 2, 11 (2018), “", "J. Pellwick, Reply to the remarks made by Tosk and Umbral about “", "J. Pellwick, Réponse au commentaire sur “", "Pellwick, J. Publisher’s Note: "]) expect(wvTitleBefore(b, DR), b).to.equal("notice");
        for (const b of ["Pellwick, J. Reply to Tosk et al.: ", "Pellwick, J., Review of ", "Pellwick, J. Closure to “", "Pellwick, J. Commentary: ", "Pellwick, J. Rectificatif : "]) expect(wvTitleBefore(b, DR), b).to.equal("notice");
        for (const [b, t] of [["J. Pellwick, Non ", "Newtonian drops"], ["Pellwick, semi-", "infinite plates"], ["Pellwick, quasi-", "steady drops"], ["Pellwick, multi", "phase drops"], ["Pellwick, pre", "mixed flames"]]) expect(wvTitleBefore(b, t), b + t).to.equal("opposite");
        for (const b of ["", "Discussion. ", "Pellwick, J. (2019). ", "J. Pellwick, “", "J. Pellwick, R. Tosk, and D. Umbral. ", "[7] Pellwick, J.: "]) expect(wvTitleBefore(b, DR), b).to.equal("");
        expect(wvTitleBefore("J. Pellwick, Erratum: ", "Erratum: " + DR)).to.equal("");
        expect(wvTitleBefore("Pellwick, J. (2019). Un", "stable folds of cranes")).to.equal("opposite");
        expect(wvTitleBefore("Pellwick, J. (2019). Non‐", "Linear folds of cranes")).to.equal("opposite");
        expect(wvTitleBefore("Pellwick, J. (2019). Drops in ", "stable folds of cranes")).to.equal("");
        expect(wvTitleBefore("Seen in", "Stable folds of cranes"), "glued words").to.equal("");
    });
    it("what stands after it", () => {
        for (const a of [" (Erratum), Drop Lett. 3", "”: Reply. Drop Lett. 3", ". Corrigendum. Drop Lett.", ": Author’s reply, Drop Lett."]) expect(wvTitleAfter(a, DR), a).to.equal("notice");
        for (const a of [". Part 2. Long times. Drop Lett. 3", " II. The boiling regime", ", Part II,” Drop Lett.", ": PART TWO. Drop Lett.", " (second part), Drop Lett.", ". Teil 2. Drop Press", ", Teil 2", ", 2e partie", ", Partie II", ". XI. Drop Lett.", " . 2. Theory", ". 2e partie. Drop Lett."]) expect(wvTitleAfter(a, DR), a).to.equal("part");
        for (const a of [". PhD thesis, University of Norvane", ",” Ph.D. diss., Norvane", ". Doktorarbeit, Norvane", ". Diploma work, Norvane", ". Thèse de doctorat, Norvane", ". Poster at the Drop Meeting", ". Talk at the Drop Meeting", " [Data set]. Norvane"]) expect(wvTitleAfter(a, DR), a).to.equal("kind");
        for (const a of ["", ". Drop Lett. 3, 12 (2019).", " 2, 11–19 (2018)", ", Part. Fibre Tox. 3", ". Comments Drop Phys. 3, 1", ". In Proc. Cranes II, 2019", ". Discuss. Drop Soc. 3", ". Supplement to Drop Phys. 3", ". Supplement, 5", ". Suppl. 5", ". Part B Eng. 5", ". Pt. 1 of Drop Phys.", ". 2. Aufl. Drop Press", ". IV International Drop Meeting", ". Software: Practice and Experience 3", ". Video Games 5"]) expect(wvTitleAfter(a, DR), a).to.equal("");
        expect(wvTitleAfter(". Drop Lett. 3", DR + ". Part 2")).to.equal("");
    });
    it("a long text takes no time, a value that is no title no error", () => {
        const t0 = Date.now();
        for (const s of ["a ".repeat(4000), "a-".repeat(4000), "Part ".repeat(2000), "1.".repeat(4000), "“".repeat(8000), "-".repeat(20000), "&#8211;".repeat(3000), "(abstract".repeat(2000), "twenty-".repeat(3000), "review of ".repeat(2000), "reply to al. ".repeat(1500)]) { wvTitleDiffers(s, s + "b"); wvTitleBefore(s, DR); wvTitleAfter(s, DR); }
        expect(Date.now() - t0).to.be.below(2000);
        expect(wvTitleDiffers(null as unknown as string, undefined as unknown as string)).to.equal("");
    });
    it("a Greek letter a PDF prints as a Latin one, COVID with a slip in its number, a blank before a minus and a series' number say nothing", () => {
        expect(wvTitleWordDiffers("c", "γ")).to.equal("");
        expect(wvTitleWordDiffers("b", "c")).to.equal("number");
        expect(wvTitleWordDiffers("α", "γ")).to.equal("number");
        expect(wvTitleDiffers("Walking during the COVID-10 outbreak", "Walking during the COVID-19 outbreak")).to.equal("");
        expect(wvTitleDiffers("The role of IL-6 in invented mice", "The role of IL-8 in invented mice")).to.equal("number");
        expect(wvTitleDiffers("The alpha-1,3-orvanase of yeast", "The α-1,3-orvanase of yeast")).to.equal("");
        expect(wvTitleDiffers("On an (n -1)-fold crane", "On an (n-1)-fold crane")).to.equal("");
        expect(wvTitleAfter(". 9. Norvane Press.", "Lectures on cranes: the winter lectures")).to.equal("");
    });
});
