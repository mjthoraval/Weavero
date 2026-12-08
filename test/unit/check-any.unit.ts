// Node-tier tests for the `any` ratchet's lexer (scripts/check-any-lib.mjs, `npm run check:any`;
// no Zotero): what counts as an explicit `any`, and what comments, strings, template text and
// regex literals keep out of the count.
import { expect } from "chai";
import { countAny } from "../../scripts/check-any-lib.mjs";

describe("check:any lexer", () => {
    const cases: Array<[string, number]> = [
        ["let a: any = 1;", 1],
        ["x as any", 1],
        ["Array<any>", 1],
        ["f(a?: any[])", 1],
        ["// a: any\n/* b as any */", 0],
        ["const s = \"x: any\"; const t = 'as any';", 0],
        ["const t = `a: any ${ (y as any) } b as any`;", 1],
        ["`${`inner ${ (z as any) }`}` + (w as any)", 2],
        ["const r = /: any/g; let q: any;", 1],
        ["return /as any/.test(s)", 0],
        ["const k = a / b; let z: any; const w = c / d;", 1],
        ["anything: anything", 0],
        ["const many: number = 1; x as anyX", 0],
        // type positions beyond `: any` / `as any` / `<any>`
        ["let r: Record<string, any> = {};", 1],
        ["const m = new Map<any, number>();", 1],
        ["const w: WeakMap<any, any> = new WeakMap();", 2],
        ["type F = (x: number) => any;", 1],
        ["let f: (() => any)[] = [];", 1],
        ["async function g(): Promise<any[]> {}", 1],
        ["let t: Array<[any, string]> = [];", 1],
        ["const u = x as [any, number];", 1],
        ["type U = string | any; type I = A & any;", 2],
        ["type K = keyof any; type C<T extends any> = T;", 2],
        ["let g: Generator<void, any, void>;", 1],
        // a variable or a key named `any` stays out
        ["let a = 1, any = false; if (any) return; if (!any) x = 1;", 0],
        ["const o = { b: 1, any: 2 };", 0],
        ["if (ok || any) f(); const z = y && any;", 0],
        ["const s = any.get(k) || any.set(k, v); any(1);", 0],
    ];
    for (const [src, want] of cases) {
        it(JSON.stringify(src) + " -> " + want, () => {
            expect(countAny(src)).to.equal(want);
        });
    }
});
