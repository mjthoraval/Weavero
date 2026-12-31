// Weavero's thumbnail menu taken off (reader-panels.ts _teardownThumbnailContextMenu): its handler goes, and only its own.
// Zotero.Reader.unregisterEventListener kept the match and dropped all the rest from Zotero 9.0.0 to 9.0.6 (xpcom/reader.js;
// right since 10.0.0): each stop of Weavero, an update included, took the other plugins' reader entries until a restart.
// Both forms of Zotero's function here, copied from its source.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const ID = "weavero@mjthoraval";
interface L { pluginID: string; type: string; handler: unknown }

function reader(inverted: boolean) {
    return {
        _registeredListeners: [] as L[],
        registerEventListener(type: string, handler: unknown, pluginID: string) { this._registeredListeners.push({ pluginID, type, handler }); },
        unregisterEventListener(type: string, handler: unknown) {
            this._registeredListeners = inverted
                ? this._registeredListeners.filter((x) => x.type === type && x.handler === handler)
                : this._registeredListeners.filter((x) => !(x.type === type && x.handler === handler));
        },
        _unregisterEventListenerByPluginID(pluginID: string) { this._registeredListeners = this._registeredListeners.filter((x) => x.pluginID !== pluginID); },
    };
}

describe("Weavero's thumbnail menu taken off, the other plugins' reader entries kept", () => {
    const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};
    let methods: any;
    before(async function () {
        this.timeout(60000);   // the module's first load
        for (const k of STUBS) { saved[k] = G[k]; G[k] = G[k] || {}; }
        G.Zotero = { debug() {} };
        methods = (await import("../../src/modules/reader-panels")).readerPanelsMethods;
    });
    after(() => { for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    for (const [zotero, inverted] of [["Zotero 9.0.0 to 9.0.6", true], ["Zotero 10.0.0 and later", false]] as const) {
        it(zotero, () => {
            class P {}
            Object.defineProperties(P.prototype, methods);
            const p: any = new P(), R = reader(inverted);
            G.Zotero = { debug() {}, Reader: R };
            R.registerEventListener("renderToolbar", () => {}, "one@other");
            p._setupThumbnailContextMenu();
            R.registerEventListener("createThumbnailContextMenu", () => {}, "two@other");
            expect(R._registeredListeners.map((l) => l.pluginID), "the fixture").to.deep.equal(["one@other", ID, "two@other"]);
            p._teardownThumbnailContextMenu();
            expect(R._registeredListeners.map((l) => l.pluginID)).to.deep.equal(["one@other", "two@other"]);
        });
    }
});
