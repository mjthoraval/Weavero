// A background move: the window that was in front is there again, however late the other one comes forward.
import { expect } from "chai";
import { wvFrontBack, wvFrontNow } from "../../src/lib/front-back";

describe("lib/front-back", () => {
    const g = globalThis as unknown as { Services?: unknown };
    let had: unknown, front: Fake | null, asked: Fake[];
    /** A window under a window manager: `focus` asks, `come` is when it does. Asked while in front, nothing happens. */
    class Fake {
        closed = false;
        on = new Set<() => void>();
        focus() { if (front !== this) asked.push(this); }
        addEventListener(_t: string, f: () => void) { this.on.add(f); }
        removeEventListener(_t: string, f: () => void) { this.on.delete(f); }
        come() { front = this; for (const f of [...this.on]) f(); }
    }
    const win = (w: Fake) => w as unknown as Window;
    const settle = () => { while (asked.length) asked.shift()!.come(); };
    let a: Fake, b: Fake;
    beforeEach(() => {
        had = g.Services; asked = []; a = new Fake(); b = new Fake(); front = a;
        g.Services = { focus: { get activeWindow() { return front; } } };
    });
    afterEach(() => { a.closed = true; wvFrontBack(win(a), win(b)); g.Services = had; });   // nothing left waiting

    it("the other window comes later: the front is given back then", () => {
        b.focus();
        wvFrontBack(win(a), win(b));
        settle();
        expect(front).to.equal(a);
    });
    it("it has come already: at once", () => {
        b.come();
        wvFrontBack(win(a), win(b));
        settle();
        expect(front).to.equal(a);
    });
    it("once: the user's own click on it afterwards stays", () => {
        b.focus();
        wvFrontBack(win(a), win(b));
        settle();
        b.come();
        settle();
        expect(front).to.equal(b);
    });
    it("several tabs one after the other: the front is still the window that was there before the first", () => {
        for (let i = 0; i < 3; i++) {
            const was = wvFrontNow(win(b));
            expect(was).to.equal(a);
            b.focus();
            wvFrontBack(was, win(b));
            asked.shift()!.come();   // the other window, its turn to be given back not come yet
        }
        settle();
        expect(front).to.equal(a);
    });
    it("the window that was in front closed meanwhile: nothing", () => {
        b.focus();
        wvFrontBack(win(a), win(b));
        a.closed = true;
        settle();
        expect(front).to.equal(b);
        expect(wvFrontNow(win(b))).to.equal(b);
    });
    it("the other window never comes: it is not waited for without end", async function () {
        this.timeout(5000);
        wvFrontBack(win(a), win(b));
        expect(b.on.size).to.equal(1);
        await new Promise((r) => setTimeout(r, 1000));
        expect(b.on.size).to.equal(0);
    });
});
