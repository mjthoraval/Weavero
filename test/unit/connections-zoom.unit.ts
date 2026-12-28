// src/modules/connections-zoom.ts in Node, over as much of an element as it uses: what the wheel, the keys and a drag do to a map without a paper.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};

/** As much of an element as the map's zoom uses. */
class El {
    children: El[] = []; dataset: Record<string, string> = {}; attrs = new Map<string, string>(); on = new Map<string, Array<(e: any) => void>>(); style: Record<string, string> = {};
    className = ""; title = ""; hidden = false; disabled = false; tabIndex = -1; textContent = ""; offsetWidth = 20; offsetHeight = 20; offsetLeft = 0; offsetTop = 0; parentNode: El | null = null;
    constructor(public ownerDocument: any) {}
    get firstElementChild(): El { return this.children[0]; }
    get lastElementChild(): El { return this.children[this.children.length - 1]; }
    appendChild(c: El): El { this.children.push(c); c.parentNode = this; return c; }
    setAttribute(k: string, v: string): void { this.attrs.set(k, v); }
    toggleAttribute(k: string, on: boolean): void { if (on) this.attrs.set(k, ""); else this.attrs.delete(k); }
    addEventListener(t: string, f: (e: any) => void): void { this.on.set(t, [...(this.on.get(t) || []), f]); }
    removeEventListener(t: string, f: (e: any) => void): void { this.on.set(t, (this.on.get(t) || []).filter((x) => x !== f)); }
    getBoundingClientRect(): { left: number; top: number } { return { left: 0, top: 0 }; }
    closest(): null { return null; }
    fire(t: string, e: any): void { for (const f of this.on.get(t) || []) f({ preventDefault() {}, target: this, ...e }); }
}

describe("modules/connections-zoom -- a map without a paper", function () {
    this.timeout(60000);
    let Zoom: any;
    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        for (const k of STUBS) Object.defineProperty(G, k, { value: any, configurable: true, writable: true });
        Zoom = await import("../../src/modules/connections-zoom");
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });

    it("an empty map is not zoomed nor moved, so that its words stay in sight; the view one had comes back with the papers", () => {
        const doc: any = { createElementNS: () => new El(doc), hidden: true }, win: any = new El(doc), box = new El(doc);
        Object.assign(win, { closed: false, matchMedia: () => ({ matches: true }), requestAnimationFrame: () => 0 });
        doc.defaultView = win;
        const Z = new Zoom.WvConnZoom(box, box, { drawn: () => {}, rest: () => {} }), spot = (key: string, x: number, y: number): any => ({ key, x, y, r: 4 });
        const map = (spots: any[]): any => ({ place: "a", name: "N", close: 1, hub: { x: 334, y: 236 }, X: 300, Y: 200, spots, squares: [], words: [], lanes: null, seeds: null }), full = map([spot("a", 100, 100), spot("b", 500, 300)]), empty = map([]);
        const wheel = (): void => box.fire("wheel", { deltaY: -300, deltaX: 0, deltaMode: 0, ctrlKey: false, metaKey: false, shiftKey: false, clientX: 20, clientY: 20 });
        try {
            Z.scene(empty, 668, 472);
            wheel();
            win.fire("keydown", { key: "+", ctrlKey: true, metaKey: true });
            expect(Z.view.zoom).to.equal(1);
            Z.scene(full, 668, 472);
            wheel();
            const had = Z.view.zoom;
            expect(had).to.be.above(1);
            const S = Z.scene(empty, 668, 472);
            expect(S.hub).to.deep.equal({ x: 334, y: 236 });
            box.fire("mousedown", { button: 0, clientX: 10, clientY: 10 });
            win.fire("mousemove", { buttons: 1, clientX: 90, clientY: 90 });
            expect(Z.dragged).to.equal(false);
            expect(Z.scene(full, 668, 472).zoom).to.equal(had);
        } finally { Z.stop(); }
    });
});
