import { expect } from "chai";
import { wvStepsNow, wvStepsPaced, type WvSteps } from "../../src/lib/steps";
import { wvRefList, wvRefListSteps } from "../../src/lib/ref-list";

describe("lib/steps -- work that may pause", () => {
    const three = function* (log: string[]): WvSteps<string> { try { for (const x of ["a", "b", "c"]) { log.push(x); yield; } return "done"; } finally { log.push("end"); } };
    it("runs in one go", () => { const log: string[] = []; expect(wvStepsNow(three(log))).to.equal("done"); expect(log).to.deep.equal(["a", "b", "c", "end"]); });
    it("rests between two slices, and not after the last step", async () => {
        const log: string[] = [];
        expect(await wvStepsPaced(three(log), 0, async () => { log.push("rest"); return true; })).to.equal("done");
        expect(log).to.deep.equal(["a", "rest", "b", "rest", "c", "rest", "end"]);
        expect(await wvStepsPaced(three([]), 60000, () => { throw new Error("no rest is due"); })).to.equal("done");
    });
    it("leaves the work there when the rest says so", async () => {
        const log: string[] = [];
        expect(await wvStepsPaced(three(log), 0, async () => false)).to.equal(undefined);
        expect(log).to.deep.equal(["a", "end"]);
    });
});

describe("lib/ref-list -- a list read in steps (refslices353)", () => {
    const P = (text: string) => ({ type: "paragraph", content: [{ text }] }), H = (text: string) => ({ type: "heading", content: [{ text }] });
    const paper = (name: string, n: number) => ({ content: [P(`The body of ${name}.`), H("References"), { type: "list", content: Array.from({ length: n }, (_, k) => ({ type: "listitem", reference: true, content: [{ text: `${k + 1}. ${name} A, Reed B. A title of invented work. J Invent. 20${10 + k};${k + 2}(3):14-2${k}.` }] })) }] });
    const read = (g: ReturnType<typeof wvRefListSteps>) => { const r = g.next(); return r.done ? r.value : null; };
    it("gives the same list, whatever is read between two steps", () => {
        const a = wvRefList(paper("Alder", 9)), b = wvRefList(paper("Birch", 7));
        expect([a.entries.length, b.entries.length]).to.deep.equal([9, 7]);
        const ga = wvRefListSteps(paper("Alder", 9)), gb = wvRefListSteps(paper("Birch", 7));
        let ra: typeof a | null = null, rb: typeof b | null = null, turns = 0;
        while (!ra || !rb) { ra = ra || read(ga); rb = rb || read(gb); expect(wvRefList(paper("Birch", 7))).to.deep.equal(b); turns++; }
        expect(turns).to.be.greaterThan(10);
        expect(ra).to.deep.equal(a); expect(rb).to.deep.equal(b);
    });
    it("keeps nothing of one reading for another between two steps", () => {
        // The texts are kept while ONE list is read: a structure changed between two readings is read as it is now.
        const paused = wvRefListSteps(paper("Alder", 9)), doc = paper("Birch", 7);
        for (let k = 0; k < 12; k++) expect(paused.next().done).to.equal(false);
        expect(wvRefList(doc).entries[0].text).to.contain("Birch");
        const first = (doc.content[2] as unknown as { content: Array<{ content: Array<{ text: string }> }> }).content[0].content[0];
        first.text = first.text.replace("Birch", "Cole");
        expect(wvRefList(doc).entries[0].text).to.contain("Cole");
    });
});
