// Node-tier unit tests for wvPpLinkSame (src/lib/people-which.ts): a link's name typed anew, is it surely the person the link's
// ids are of? No: the user is asked (people-linkedit.spec.js has the question and what is stored). Invented people.
import { expect } from "chai";
import { wvPpNewRecord } from "../../src/lib/people-record";
import type { WvPpRecord } from "../../src/lib/people-record";
import { wvPpLinkSame } from "../../src/lib/people-which";

const REF = { openalex: "A5000000011" };
const person = (id: string, last: string, first: string, openalex?: string): WvPpRecord => {
    const r = wvPpNewRecord(id, last, first);
    if (openalex) r.lines.push({ fact: "openalex", value: openalex, source: "me", status: "chosen" });
    return r;
};

describe("lib/people-which -- a link's name typed anew: surely the same person?", () => {
    it("the same words, whatever the case, the accents and the order: yes", () => {
        for (const name of ["Alma Nube", "alma nubé", "Nube, Alma", "Alma  Nube."]) expect(wvPpLinkSame([], "Alma Nube", REF, name), name).to.equal(true);
    });
    it("a letter more, an initial, a fuller name, another name: not sure, however near", () => {
        for (const name of ["Alma Nubbe", "A. Nube", "Alma B. Nube", "Bo Nevel", "Bo Nube"]) expect(wvPpLinkSame([], "Alma Nube", REF, name), name).to.equal(false);
    });
    it("the name of a researcher who has the link's id: yes; one with another id, or none: not sure", () => {
        expect(wvPpLinkSame([person("p1", "Nubbe", "Alma", "A5000000011")], "Alma Nube", REF, "Alma Nubbe")).to.equal(true);
        expect(wvPpLinkSame([person("p1", "Nubbe", "Alma", "A5000000012")], "Alma Nube", REF, "Alma Nubbe")).to.equal(false);
        expect(wvPpLinkSame([person("p1", "Nubbe", "Alma")], "Alma Nube", REF, "Alma Nubbe")).to.equal(false);
    });
    it("two researchers of the name typed, one of them with the link's id: not sure which is meant", () => {
        const two = [person("p1", "Nubbe", "Alma", "A5000000011"), person("p2", "Nubbe", "Alma", "A5000000012")];
        expect(wvPpLinkSame(two, "Alma Nube", REF, "Alma Nubbe")).to.equal(false);
    });
});
