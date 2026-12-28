// Node-tier unit tests for src/lib/strip-place.ts: where the tabs of a drop stand in the strip.
import { expect } from "chai";
import { wvPlaceTogether } from "../../src/lib/strip-place";

const T = (s: string) => [...s].map((id) => ({ id }));
const order = (tabs: string, ids: string, lead: string) => wvPlaceTogether(T(tabs), [...ids], lead).map((x) => x.id).join("");

describe("wvPlaceTogether", () => {
    it("the tabs dropped together stand where the dragged one stands, in their order", () => {
        expect(order("DbEc", "bc", "b")).to.equal("DbcE");
        expect(order("DcEb", "bc", "c")).to.equal("DbcE");
        expect(order("aDEbc", "abc", "a")).to.equal("abcDE");
    });
    it("one alone, an id that is gone, no lead: nothing else moves", () => {
        expect(order("DbE", "b", "b")).to.equal("DbE");
        expect(order("DbE", "bx", "b")).to.equal("DbE");
        expect(order("DbE", "bc", "c")).to.equal("DbE");
    });
});
