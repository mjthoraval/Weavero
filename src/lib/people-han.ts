// Names in Chinese characters (nsfc140; MJT 2026-12-22 22:38, of a researcher's Chinese name: "it should be able to
// extract" it). Sources write it beside the Latin one, in one string: "Quillfeather, Ada (奎艾达)". Here: the names such a
// string holds, and a name in characters cut into its family name and its given name. Pure: no Zotero, no request.
//
// Names in characters are COMPARED whole (people-record.ts wvPpNameKey, wvPpNameMatch): one source writes "奎" + "艾达",
// another "奎艾达" in one field, and nothing in the characters says where the family name ends. The cut is for what has to
// ask for the two parts, and says when there are two ways to make it.

/** A name wholly in Chinese characters, without its spaces and dots ("奎 艾达", "奎·艾达"); "" for any other. */
export function wvHanName(s: string): string {
    // Most names, read by the thousand: no character of theirs is one.
    if (!s || !/\p{Script=Han}/u.test(s)) return "";
    const t = String(s).normalize("NFKC").replace(/[\s·・•,]+/gu, "");
    return /^\p{Script=Han}+$/u.test(t) ? t : "";
}

/** The family names of two characters, simplified and traditional. */
const DOUBLE = new Set(("欧阳 歐陽 司马 司馬 上官 诸葛 諸葛 东方 東方 皇甫 尉迟 尉遲 公孙 公孫 慕容 令狐 夏侯 司徒 司空 轩辕 軒轅 端木 南宫 南宮 "
    + "长孙 長孫 宇文 鲜于 鮮于 闻人 聞人 申屠 太史 独孤 獨孤 钟离 鍾離 濮阳 濮陽 淳于 单于 單于 公羊 澹台 澹臺 赫连 赫連 拓跋 百里 呼延 万俟 "
    + "东郭 東郭 西门 西門 左丘 梁丘 闾丘 閭丘").split(" "));

export interface WvHanParts { last: string; first: string }

/** The ways to cut a name in characters, the likeliest first; none for another name. The family name comes first and has one
 *  character, or two when they are a known one. Two ways where the characters do not tell: three characters that begin with a
 *  double family name (one of its characters is often a family name too), four that do not. A space cuts it itself. */
export function wvHanSplits(name: string): WvHanParts[] {
    const t = wvHanName(name);
    if (!t) return [];
    const ps = String(name).normalize("NFKC").trim().split(/[\s·・•,]+/u).filter(Boolean).map((p) => Array.from(p));
    if (ps.length === 2) {
        // "艾达 奎": the given name first, as some sources turn it round.
        const turned = !DOUBLE.has(ps[0].join("")) && ps[0].length === 2 && ps[1].length === 1;
        const [l, f] = turned ? [ps[1], ps[0]] : ps;
        return [{ last: l.join(""), first: f.join("") }];
    }
    const c = Array.from(t);
    const cut = (n: number): WvHanParts => ({ last: c.slice(0, n).join(""), first: c.slice(n).join("") });
    if (c.length < 3) return [cut(1)];
    if (DOUBLE.has(c[0] + c[1])) return c.length === 3 ? [cut(2), cut(1)] : [cut(2)];
    return c.length === 4 ? [cut(1), cut(2)] : [cut(1)];
}

/** A name whose two parts are known, in one string that reads back as them: whole when its characters are cut there
 *  anyway ("奎满"), else "family, given" ("夏, 侯艾"); "" for a name not in characters. Never "given family": "满 奎" reads
 *  as the family name 满 (review r3-chinese 1; guard test/unit/people-han-parts.unit.ts). */
export function wvHanOf(last: string, first: string): string {
    const l = wvHanName(last), f = wvHanName(first);
    if (!l || !f) return "";
    const [c] = wvHanSplits(l + f);
    return c.last === l ? l + f : l + ", " + f;
}

/** A name as it is shown: "夏, 侯艾" whole, any other as it is written. */
export function wvHanShown(name: string): string { return (/[,，]/.test(name) && wvHanName(name)) || name; }

/** What a researcher's picture shows for a name in Chinese characters: the family name's first character, "奎" for 奎艾达,
 *  "欧" for 欧阳艾达; "" for any other name. Unicode's Chinese data says the same (CLDR 46, zh.xml, a person name's formal
 *  monogram, medium and short). Not the family name with one character of the given name: "奎艾" reads as somebody else's
 *  whole name; not "欧阳" either: two characters do not fit the small round picture of a co-author (hanrev141b). */
export function wvHanInitials(last: string): string {
    return Array.from(wvHanName(last))[0] || "";
}

/** Whether `name` is `whole` (a name in characters) with its two parts turned round, as Weavero joined them until
 *  1.4.0: "满 奎" for 奎满. */
export function wvHanTurned(name: string, whole: string): boolean {
    const m = /^(\p{Script=Han}+) (\p{Script=Han}+)$/u.exec(name);
    return !!m && m[2] + m[1] === whole && m[1] + m[2] !== whole;
}

const LATIN = /\p{Script=Latin}/u;
/** A letter of another script. */
const OTHER = /(?!\p{Script=Latin})\p{L}/u;
const latinOnly = (s: string): boolean => LATIN.test(s) && !OTHER.test(s);
const otherOnly = (s: string): boolean => OTHER.test(s) && !LATIN.test(s);

/** The names one string holds: a name in Latin letters with the same one in another script, in parentheses ("Quillfeather,
 *  Ada (奎艾达)", either way round) or, in Chinese characters, beside it ("Ada Quillfeather 奎艾达"). Any other string is one
 *  name: "Lostrel, D. (Dorvin)", "Smith (Jr)". */
export function wvNamesIn(value: string): string[] {
    const v = String(value || "").replace(/\s+/g, " ").trim();
    let two: string[] = [];
    const m = /^(.*[^\s(（])\s*[(（]\s*([^()（）]+?)\s*[)）]$/u.exec(v);
    if (m) two = [m[1], m[2]];
    else {
        const b = /^([\p{Script=Han}][\p{Script=Han}\s·]*[\p{Script=Han}])[\s,，、/;|]+(\p{Script=Latin}.*)$/u.exec(v)
            || /^(.*[\p{Script=Latin}.])[\s,，、/;|]+([\p{Script=Han}][\p{Script=Han}\s·]*[\p{Script=Han}])$/u.exec(v);
        if (b) two = [b[1], b[2]];
    }
    two = two.map((x) => x.trim());
    if (two.length !== 2 || !two.some(latinOnly) || !two.some(otherOnly)) return v ? [v] : [];
    // "(奎艾达, 奎艾達)": written in both sets of characters.
    return two.flatMap((x) => {
        const parts = x.split(/[,，、/;]+/u).map(wvHanName);
        return parts.length > 1 && parts.every((p) => p.length > 1) ? parts : [x];
    });
}
