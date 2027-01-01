// A section of the item pane whose render waited (lib/section-paper.ts): another paper selected meanwhile keeps its own list.
import { expect } from "chai";
import { citedByMethods } from "../../src/modules/cited-by";
import { backlinksMethods } from "../../src/modules/backlinks";
import { linksMethods } from "../../src/modules/links";

type Render = (o: object) => Promise<void>;

describe("a section's render that ends after another paper was selected", function () {
    const G = globalThis as unknown as { Zotero?: unknown }, had = Object.getOwnPropertyDescriptor(G, "Zotero");
    before(() => { G.Zotero = { debug() {}, logError() {} }; });
    after(() => { if (had) Object.defineProperty(G, "Zotero", had); else delete G.Zotero; });

    const A = { id: 1 }, B = { id: 2 };
    /** Paper A's render, its wait ended once `then` is selected; what was drawn, shown or hidden. */
    const late = async (then: object, method: Render, plugin: (wait: Promise<void>, said: string[]) => object): Promise<string[]> => {
        const said: string[] = [], el = { item: A as object };
        let end = () => {};
        const wait = new Promise<void>((ok) => { end = ok; });
        const body = { isConnected: true, closest: (s: string) => (s === "item-pane-custom-section" ? el : null) };
        const done = method.call(plugin(wait, said), { body, item: A, doc: {}, setL10nArgs() {}, setEnabled: (on: boolean) => said.push("enabled " + on) });
        el.item = then;
        end();
        await done;
        return said;
    };
    const both = (name: string, method: Render, plugin: (wait: Promise<void>, said: string[]) => object, drawn: string[]) => {
        it(name + ": nothing drawn, nothing hidden", async () => { expect(await late(B, method, plugin)).to.deep.equal([]); });
        it(name + ": the same paper still there: drawn", async () => { expect(await late(A, method, plugin)).to.deep.equal(drawn); });
    };

    both("Cited By", citedByMethods._wvCbSecAsyncRender.value as Render, (wait, said) => ({
        _wvCbIx: {}, _wvCbLoad: () => wait, _wvRefsIndexEnsure: async () => {}, _wvCbWorksOf: () => [], _wvCbShowOf: () => false,
        _wvCbSecBuild: () => said.push("list"), _wvCbSecHeader: () => said.push("head"),
    }), ["enabled false", "list", "head"]);
    both("Backlinks", backlinksMethods._wvBlHookAsyncRender.value as Render, (wait, said) => ({
        _wvBlEnsure: () => wait, _wvBlLoadFor: () => null, _wvBlRenderBody: () => said.push("list"), _wvBlHeader: () => said.push("head"),
    }), ["list", "head"]);
    both("Item Links", linksMethods._wvLkHookAsyncRender.value as Render, (wait, said) => ({
        _wvBlEnsure: () => wait, _wvBlLoadFor: () => null, _wvLkRenderBody: () => said.push("list"), _wvLkHeader: () => said.push("head"),
    }), ["list", "head"]);
});
