// Weavero's own entries in Zotero's item menu carry an icon in the menu's ink, its lower half amber (design skill 2.6).
import { expect } from "chai";
import { WV_AMBER_DARK, WV_AMBER_LIGHT, wvMenuHalfIcons } from "../../src/modules/constants";
import { wvConnHeadBody, wvEyeBody } from "../../src/lib/link-glyph";

describe("a menu icon with its lower half amber (constants.ts wvMenuHalfIcons)", () => {
    for (const [name, body] of [["Show Connections", wvConnHeadBody], ["Watch for Citations", wvEyeBody]] as Array<[string, (paint: string) => string]>) {
        it(name + ": 16 px, the menu's ink above, each theme's amber below", () => {
            const { icon, darkIcon } = wvMenuHalfIcons(body);
            for (const [uri, amber, other] of [[icon, WV_AMBER_LIGHT, WV_AMBER_DARK], [darkIcon, WV_AMBER_DARK, WV_AMBER_LIGHT]]) {
                // MenuManager writes it into url(...) without quotes.
                expect(uri).to.not.match(/[()'"\s]/);
                const svg = decodeURIComponent(uri.slice(uri.indexOf(",") + 1));
                expect(svg).to.contain('width="16" height="16" viewBox="0 0 16 16"');
                expect(svg).to.contain("context-fill");
                expect(svg).to.contain(amber);
                expect(svg).to.not.contain(other);
            }
        });
    }
});
