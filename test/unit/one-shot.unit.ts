// "Select Text" or "Pin a Spot" waiting for its gesture while a split is closed (lib/one-shot.ts): the closed half is let go of, and
// the mode ends only when it waited there alone.
import { expect } from "chai";
import { WvWaiting } from "../../src/lib/one-shot";

describe("a one-shot mode waiting in the halves of a split", () => {
    const one = {}, two = {}, begun = (...halves: Array<[string, unknown]>) => {
        const undone: string[] = [], waits = new WvWaiting();
        for (const [name, view] of halves) for (const what of ["click", "marker"]) waits.add(() => { undone.push(name + " " + what); }, view);
        waits.add(() => { undone.push("sidebar"); });
        return { undone, waits };
    };
    it("the second half closed: taken away there, once; it still waits in the first", () => {
        const { undone, waits } = begun(["one", one], ["two", two]);
        expect([waits.keep([one, null]), undone]).to.deep.equal([true, ["two click", "two marker"]]);
        waits.end();
        expect(undone).to.deep.equal(["two click", "two marker", "one click", "one marker", "sidebar"]);
        waits.end();
        expect(undone).to.have.length(5);
    });
    it("it waited in the closed half alone: nothing is left to wait in", () => {
        const { undone, waits } = begun(["two", two]);
        expect([waits.keep([one]), undone]).to.deep.equal([false, ["two click", "two marker"]]);
    });
    it("the page of the closed half is gone: what throws there keeps nothing else back", () => {
        const { undone, waits } = begun(["two", two], ["one", one]);
        waits.add(() => { throw new TypeError("can't access dead object"); }, two);
        waits.add(() => { undone.push("two last"); }, two);
        expect([waits.keep([one]), undone]).to.deep.equal([true, ["two click", "two marker", "two last"]]);
    });
    it("what it hears in a half ends with that half; what it hears elsewhere, with the mode", () => {
        // Node's own EventTarget takes no listener off when "before the page" is said by a plain `true`, as a browser's does.
        const on: string[] = [], waits = new WvWaiting(), target = (name: string) => {
            const key = (type: string, fn: unknown, first: unknown) => [name, type, fn === hear, first].join(" ");
            return { addEventListener: (...a: [string, unknown, unknown]) => { on.push(key(...a)); },
                removeEventListener: (...a: [string, unknown, unknown]) => { on.splice(on.indexOf(key(...a)), 1); } } as unknown as EventTarget;
        };
        const hear = () => {};
        waits.on(target("page"), "keydown", hear, two);
        waits.on(target("sidebar"), "keydown", hear);
        expect(on).to.deep.equal(["page keydown true true", "sidebar keydown true true"]);
        waits.keep([one]);
        expect(on).to.deep.equal(["sidebar keydown true true"]);
        waits.end();
        expect(on).to.deep.equal([]);
    });
});
