// lib/ref-names.ts: is a record by the people a printed reference names? All names invented, but for common Chinese ones.
import { expect } from "chai";
import { wvRnFirst, wvRnOthers } from "../../src/lib/ref-names";

describe("ref-names: is a record by the people a reference names?", () => {
    it("the first author: the family name whole, and the given name or an initial", () => {
        for (const [lead, name, how] of [["Pellwick, J. (2018). ", "Jorun Pellwick", "initial"], ["Pellwick, Jorun, and Rolf Tosk. ", "Jorun K. Pellwick", "full"], ["[3] J. K. Pellwick, R. Tosk, “", "Jorun Pellwick", "initial"], ["Jorun Pellwick and Rolf Tosk. ", "Jorun Pellwick", "full"],
            ["Pellwick JK, Tosk R. ", "Jorun Karl Pellwick", "initial"], ["de la Morvane, P. ", "Pia de la Morvane", "initial"], ["Dray-Kolm, A. ", "Anselm Dray Kolm", "initial"], ["J.-M. Pellwick, ", "Jean-Marc Pellwick", "initial"], ["PELLWICK, J. ", "Jorun Pellwick", "initial"], ["王木林. ", "木林 王", "full"]]) expect(wvRnFirst(lead, name), lead + name).to.equal(how);
        for (const [lead, name] of [["Pellwick, X. ", "Jorun Pellwick"], ["Pellwick ", "Jorun Pellwick"], ["Quen, G. ", "Ulla Queng"], ["Tav N, Tosk R. ", "Greta Tavn"], ["Dray-Kolm, A. ", "Anselm Dray"], ["van der Kolm, A. ", "Anselm Kolm"], ["Marlow Pellwick, ", "Greta Marlow"], ["Tosk, R. and Pellwick, J. ", "Jorun Pellwick"],
            ["Pellwick, J. K. ", "Jorun M. Pellwick"], ["J.-P. Pellwick, ", "Jean-Marc Pellwick"], ["Xiao-Li Wang, ", "Xiao Ming Wang"], ["WANG JUN. ", "Jing Wang"], ["Dan Pellwick, ", "Daniela Pellwick"], ["J. Pellwick de Souza, ", "Jorun Pellwick"], ["J. Pellwick y Dusk, ", "Jorun Pellwick"], ["J. Pellwick Sr., ", "Jorun Pellwick Jr."]]) expect(wvRnFirst(lead, name), lead + name).to.equal("");
    });
    it("the others: where two or more are printed, the record's second author is among them", () => {
        for (const lead of ["J. Pellwick and R. Tosk, “", "Pellwick, Jorun, Tosk, Rolf, and Umbral, Dag. ", "Pellwick J, Tosk R, Umbral D. ", "Jorun Pellwick and Rolf Tosk. 2019. ", "Pellwick, J. ", "J. Pellwick et al. "]) expect(wvRnOthers(lead, "Jorun Pellwick", "Rolf Tosk"), lead).to.equal(true);
        for (const lead of ["J. Pellwick, D. Umbral, and I. Voss, “", "Pellwick J, Umbral D. ", "Jorun Pellwick, Dag Umbral. 2019. "]) expect(wvRnOthers(lead, "Jorun Pellwick", "Rolf Tosk"), lead).to.equal(false);
        expect(wvRnOthers("J. Pellwick and R. Tosk, ", "Jorun Pellwick", ""), "a record of one author").to.equal(false);
        expect(wvRnOthers("Dray-Kolm, A. ", "Anselm Dray Kolm", "Rolf Tosk"), "a double name is one person").to.equal(true);
    });
    it("a long text takes no time", () => {
        const t0 = Date.now();
        for (const s of ["Pellwick JA, ".repeat(3000), "a".repeat(40000), "J. ".repeat(9000)]) { wvRnFirst(s, "Jorun Pellwick"); wvRnOthers(s, "Jorun Pellwick", "Rolf Tosk"); }
        expect(Date.now() - t0).to.be.below(2000);
    });
    it("a first author in Chinese letters, family name first in print and last in the record, is no second author", () => {
        expect(wvRnOthers("王木林. (2018). ", "木林 王", "Rolf Tosk")).to.equal(true);
        expect(wvRnOthers("王木林, 石川. (2018). ", "木林 王", "Rolf Tosk")).to.equal(false);
    });
});
