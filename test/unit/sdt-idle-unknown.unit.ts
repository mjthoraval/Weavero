// The structure-data build starts a PDF only while the user is away. An idle time that cannot be
// read says nothing about them: it counts as "in use", never as "away" (chidle140, 2026-12-23).
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;

describe("modules/sdt-build -- the user's idle time cannot be read: not away", function () {
    const saved: Record<string, any> = {};
    let m: any, service: () => any;

    before(async () => {
        for (const k of ["Components", "Zotero", "Services"]) saved[k] = G[k];
        G.Zotero = { debug() {} };
        G.Services = {};
        G.Components = { interfaces: { nsIUserIdleService: 1 }, classes: { "@mozilla.org/widget/useridleservice;1": { getService: () => service() } } };
        m = (await import("../../src/modules/sdt-build")).sdtBuildMethods;
    });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    const why = () => {
        const p: any = Object.create({}, m);
        Object.defineProperties(p, { _wvSbReaders: { value: () => [] }, _wvSbWorkerBusy: { value: () => false } });
        return p._wvSbWaitWhy({ idle: 60000, pressure: 0 });
    };
    it("a time it gives is used as it is", () => {
        service = () => ({ idleTime: 59000 });
        expect(why()).to.equal("active");
        service = () => ({ idleTime: 61000 });
        expect(why()).to.equal("");
    });
    it("the service fails, or gives no time: the PDF waits", () => {
        service = () => { throw new Error("no idle service"); };
        expect(why(), "it throws").to.equal("active");
        for (const v of [undefined, NaN, -1]) {
            service = () => ({ idleTime: v });
            expect(why(), String(v)).to.equal("active");
        }
    });
});
