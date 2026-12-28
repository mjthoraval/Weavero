// Node-tier unit tests for lib/key-check.ts (keycheck140, MJT 2026-12-22 16:46: "There should be some kind of information
// telling me that the key I have put was correct or not"): what an answer says about a key, and the last answer kept. The
// keys here are made-up strings. The request and Settings' lines: test/key-check.spec.js.
import { expect } from "chai";
import { wvKeyAnswer, wvKeyKeep, wvKeyKept } from "../../src/lib/key-check";
import { WV_KEY_SERVICES } from "../../src/lib/key-services";
import { wvOaIsApi } from "../../src/lib/openalex";
import { wvS2IsApi } from "../../src/lib/s2-key";

const FAKE = "wvFAKEkey0000";

describe("lib/key-check -- is the key right?", () => {
    it("each key is tried on its own service only", () => {
        expect([wvOaIsApi(WV_KEY_SERVICES.openalex.url), wvS2IsApi(WV_KEY_SERVICES.s2.url)]).to.deep.equal([true, true]);
    });
    it("Semantic Scholar: an answer or an unknown paper, the key is good; 403, refused; 429 says nothing of it", () => {
        const s = (n: number) => wvKeyAnswer("s2", n, { message: "Forbidden" }, null, null).state;
        expect([200, 404, 401, 403, 429, 503, 500, 302, 0].map(s)).to.deep.equal(["ok", "ok", "refused", "refused", "busy", "busy", "unreachable", "unreachable", "unreachable"]);
    });
    it("OpenAlex: the requests left when it says them; 401 refused; a key not activated; its day spent is a good key", () => {
        const o = (n: number, body: unknown = null, left: string | null = null, after: number | null = null) => wvKeyAnswer("openalex", n, body, left, after);
        expect(o(200, {}, "9994")).to.deep.equal({ state: "ok", left: 9994 });
        for (const l of [null, "", "many", "-1"]) expect(o(200, {}, l), String(l)).to.deep.equal({ state: "ok", left: null });
        expect(o(401).state).to.equal("refused");
        expect(o(403, { code: "key_not_activated" }).state).to.equal("inactive");
        expect(o(403, "blocked").state, "another 403 is no word on the key").to.equal("unreachable");
        expect(o(429, { reason: "daily_budget" })).to.deep.equal({ state: "ok", left: 0 });
        expect(o(429, { reason: "requests_per_second" }).state).to.equal("busy");
        expect([404, 500, 503].map((n) => o(n).state)).to.deep.equal(["unreachable", "unreachable", "busy"]);
    });
    it("the last word on a key is kept with its time, for that key only, never the key itself", () => {
        const a = wvKeyKeep("{}", "s2", FAKE, "refused", 1000);
        expect(a).to.not.contain(FAKE);
        expect(wvKeyKept(a, "s2", " " + FAKE + "\n")).to.deep.equal({ at: 1000, state: "refused" });
        expect(wvKeyKept(a, "s2", FAKE + "1"), "another key").to.equal(null);
        expect(wvKeyKept(a, "s2", ""), "no key").to.equal(null);
        expect(wvKeyKept(a, "openalex", FAKE), "the other service").to.equal(null);
        const b = wvKeyKeep(a, "openalex", FAKE, "ok", 2000);
        expect([wvKeyKept(b, "s2", FAKE)?.state, wvKeyKept(b, "openalex", FAKE)?.state]).to.deep.equal(["refused", "ok"]);
        for (const s of ["busy", "unreachable", "stopped"] as const) expect(wvKeyKeep(b, "s2", FAKE, s, 3000), s + ": as it was").to.equal(b);
    });
    it("a pref that is not what it should be: nothing kept", () => {
        for (const j of ["", "x", "[]", "null", "{\"s2\":null}", "{\"s2\":{\"tag\":\"\",\"at\":1,\"state\":\"ok\"}}", "{\"s2\":{\"tag\":\"a\",\"at\":\"1\",\"state\":\"ok\"}}", 5, undefined]) expect(wvKeyKept(j, "s2", FAKE), String(j)).to.equal(null);
    });
    it("a key kept as not active is still the last word on it", () => { expect(wvKeyKept(wvKeyKeep("{}", "openalex", FAKE, "inactive", 5), "openalex", FAKE)).to.deep.equal({ at: 5, state: "inactive" }); });
});
