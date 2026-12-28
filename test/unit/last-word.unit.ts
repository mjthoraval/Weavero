// lib/last-word.ts: of two gestures on the same thing, the one made last counts, whichever ends first.
import { expect } from "chai";
import { WvLastWord } from "../../src/lib/last-word";

describe("last-word: which gesture came last", () => {
    it("two refused drops, whichever is refused first: the good one before them counts again", () => {
        for (const order of [[0, 1], [1, 0]]) {
            const w = new WvLastWord(), first = w.say(["1|CA"]), refused = [w.say(["1|CA"]), w.say(["1|CA", "1|CB"])];
            for (const k of order) w.takeBack(refused[k]);
            expect(w.after(first, ["1|CA", "1|CB"]), order.join()).to.equal(false);
        }
        const w = new WvLastWord(), first = w.say(["1|CA"]), refused = w.say(["1|CA"]);
        w.say(["1|CA"]);
        w.takeBack(refused);
        expect(w.after(first, ["1|CA"]), "a newer one that stands").to.equal(true);
    });
    it("a gesture made after another is newer, on its own keys alone", () => {
        const w = new WvLastWord();
        const drop = w.say(["1|CA"]);
        expect(w.after(drop, ["1|CA"])).to.equal(false);
        w.say(["1|CB"]);
        expect(w.after(drop, ["1|CA"])).to.equal(false);
        expect(w.after(drop, ["1|CA", "1|CB"])).to.equal(true);
        w.say(["1|CA"]);
        expect(w.after(drop, ["1|CA"])).to.equal(true);
    });

    it("a gesture made before is not newer, and neither is a key nobody spoke of", () => {
        const w = new WvLastWord();
        w.say(["1|CA", "*"]);
        const drop = w.say(["1|CA"]);
        expect(w.after(drop, ["1|CA", "*", "L7"])).to.equal(false);
    });

    it("two drops of the same thing: only the second takes effect", () => {
        const w = new WvLastWord();
        const first = w.say(["1|CA"]), second = w.say(["1|CA"]);
        expect(w.after(first, ["1|CA"])).to.equal(true);
        expect(w.after(second, ["1|CA"])).to.equal(false);
    });

    it("a refused drop is taken back: the one before it counts again", () => {
        const w = new WvLastWord();
        const first = w.say(["1|CA"]), refused = w.say(["1|CA", "1|CB", "1|CA"]);
        w.takeBack(refused);
        expect(w.after(first, ["1|CA", "1|CB"])).to.equal(false);
    });

    it("taking back does not undo something newer", () => {
        const w = new WvLastWord();
        const first = w.say(["1|CA"]), refused = w.say(["1|CA"]);
        w.say(["1|CA"]);
        w.takeBack(refused);
        expect(w.after(first, ["1|CA"])).to.equal(true);
    });

    it("a gesture without a key of its own (a copy that does not exist yet) still has its moment", () => {
        const w = new WvLastWord();
        const drop = w.say([]);
        expect(w.after(drop, ["7|CNEW"])).to.equal(false);
        w.say(["7|CNEW"]);
        expect(w.after(drop, ["7|CNEW"])).to.equal(true);
    });
    it("a refused drop is taken back: the last good one still counts over the first", () => {
        const w = new WvLastWord();
        const first = w.say(["1|CA"]);
        w.say(["1|CA"]);
        w.takeBack(w.say(["1|CA"]));
        expect(w.after(first, ["1|CA"])).to.equal(true);
    });
});
