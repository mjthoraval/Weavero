// Names of every script as Researchers compares them (lib/people-record.ts wvPpFold, wvPpNameMatch, wvPpNameKey): the review of
// 2026-12-27, P1. A word was cut at its vowel signs, and the first letters of two names then passed for initials. Common given and
// family names put together at random: nobody in particular.
import { expect } from "chai";
import { wvPpFold, wvPpNameJoin, wvPpNameKey, wvPpNameMatch, wvPpNormalizeRecord, wvPpSplitName } from "../../src/lib/people-record";
import { wvPpNameWhole } from "../../src/lib/people-cut";
import { wvPpLinkFinder } from "../../src/lib/people-list";
import { wvPpStoreDoc } from "../../src/lib/people-store";
import { wvPmKeptSteps } from "../../src/modules/people-map-base";
import { wvPpFindNamed } from "../../src/lib/people-which";
import { wvPwNameFits } from "../../src/lib/people-works";

type Name = [last: string, first: string];
const cp = (...x: number[]): string => String.fromCodePoint(...x);

/** Two people: the same last name, another given name. */
const TWO: Array<[script: string, last: string, a: string, b: string]> = [
    ["Arabic, hamza first", "حسن", "أحمد", "اسامة"], ["Arabic, hamza below", "حسن", "إبراهيم", "أحمد"], ["Arabic, madda", "سالم", "آدم", "أمين"],
    ["Persian", "رضایی", "آرش", "امیر"], ["Urdu", "قریشی", "آمنہ", "اسلم"],
    ["Hebrew with points", "לֵוִי", "דָּוִד", "דִּינָה"], ["Syriac", "ܝܘܚܢܢ", "ܐܦܪܝܡ", "ܐܕܝ"],
    ["Hindi", "वर्मा", "राहुल", "रोहित"], ["Hindi, the vowel sign alone", "वर्मा", "नीना", "नैना"], ["Marathi", "पाटील", "सुनील", "सुनीता"],
    ["Nepali", "थापा", "किरण", "करण"], ["Bengali", "দাস", "রিনা", "রানা"], ["Punjabi", "ਗਿੱਲ", "ਮਨੀ", "ਮਨੂ"], ["Gujarati", "પટેલ", "મીના", "મોના"],
    ["Tamil", "முருகன்", "மணி", "மீனா"], ["Telugu", "రెడ్డి", "రవి", "రాము"], ["Kannada", "ಗೌಡ", "ರವಿ", "ರಾಜು"], ["Malayalam", "നായർ", "രവി", "രാജു"],
    ["Sinhala", "සිල්වා", "නිමල්", "නාමල්"], ["Thai", "สุขใจ", "มานี", "มานะ"], ["Lao", "ວົງສາ", "ມະນີ", "ມະນູ"], ["Khmer", "សុខ", "ធីតា", "ធារា"],
    ["Burmese", "အောင်", "မောင်", "မင်း"], ["Tibetan", "བཀྲ", "ཚེ", "ཚོ"],
    ["Japanese, voicing mark", "やまだ", "かな", "がな"], ["Japanese, katakana", "タナカ", "ハル", "バル"], ["Korean", "김", "지훈", "지은"],
    ["Amharic", "ተስፋ", "ሀና", "ሄኖክ"], ["Georgian", "ლომიძე", "ნინო", "ნანა"], ["Armenian", "Պետրոսյան", "Արամ", "Անի"],
    ["Greek", "Παππάς", "Νίκος", "Νίνα"], ["Russian", "Волков", "Андрей", "Антон"], ["Ukrainian", "Коваль", "Іван", "Ігор"], ["Mongolian", "Бат", "Болд", "Бүжин"],
    ["Vietnamese", "Nguyễn", "Hải", "Hùng"],
];
/** One person, written two ways: exactly the same name. */
const ONE: Array<[how: string, a: Name, b: Name]> = [
    ["Arabic, with and without vowel marks", ["حسن", "مُحَمَّد"], ["حسن", "محمد"]], ["Arabic, hamza left out", ["حسن", "أحمد"], ["حسن", "احمد"]],
    ["Arabic, stretched", ["حسن", "محـــمد"], ["حسن", "محمد"]], ["Arabic, printed letter forms", ["حسن", "ﻣﺤﻤﺪ"], ["حسن", "محمد"]],
    ["Persian, the joiner", ["رضایی", "علی" + cp(0x200c) + "رضا"], ["رضایی", "علیرضا"]], ["a direction sign", ["حسن", cp(0x200f) + "محمد"], ["حسن", "محمد"]],
    ["Hebrew, with and without points", ["לֵוִי", "דָּוִד"], ["לוי", "דוד"]],
    ["Hindi, the dot apart or not", ["फ" + cp(0x93c) + "राज", "राहुल"], [cp(0x95e) + "राज", "राहुल"]],
    ["Bengali, a vowel in two parts", ["দাস", "র" + cp(0x9c7, 0x9be) + "মা"], ["দাস", "র" + cp(0x9cb) + "মা"]],
    ["Japanese, the mark apart or not", ["やまた" + cp(0x3099), "かな"], ["やまだ", "かな"]], ["Japanese, half width", ["ﾔﾏﾀﾞ", "ﾊﾙ"], ["ヤマダ", "ハル"]],
    ["Korean, letters apart or not", ["김".normalize("NFD"), "지훈".normalize("NFD")], ["김", "지훈"]],
    ["Vietnamese", ["Nguyễn", "Hải"], ["NGUYEN", "Hai"]], ["Greek accents", ["Παππά", "Νίκος"], ["Παππα", "Νικος"]], ["Russian, the stress", ["Во" + cp(0x301) + "лков", "Антон"], ["Волков", "Антон"]],
    ["the letter apostrophes", ["O" + cp(0x2bc) + "Farrow", cp(0x2bf) + "Ali"], ["O'Farrow", "Ali"]],
];

describe("names of every script (peoplefix357, P1)", () => {
    for (const [script, last, a, b] of TWO) it(script + ": two given names are two people", () => {
        expect(wvPpNameMatch(last, a, last, b)).to.equal(null);
        expect(wvPwNameFits(last, a, last, b)).to.equal(false);
        expect([wvPpFold(last), wvPpFold(a), wvPpFold(b)].filter((x) => !x || x.includes(" ")), "each one word").to.deep.equal([]);
    });
    for (const [how, a, b] of ONE) it(how + ": one name", () => {
        expect(wvPpNameMatch(a[0], a[1], b[0], b[1])).to.equal("exact");
        expect(wvPpNameKey(a[0], a[1])).to.equal(wvPpNameKey(b[0], b[1]));
    });
    it("an initial still fits in the scripts that have some", () => {
        for (const [last, a, b] of [["حسن", "أحمد", "أ."], ["לוי", "דוד", "ד."], ["Волков", "Антон", "А."], ["Παππάς", "Νίκος", "Ν."], ["Պետրոսյան", "Արամ", "Ա."], ["वर्मा", "राहुल", "र."]]) expect(wvPpNameMatch(last, a, last, b), a).to.equal("initials");
    });
    it("Latin names fold as before", () => {
        expect(["  Le Dizèrn, S.-J. ", "D'Arcy", "ØRSTED", "Straße", "Đặng", "ﬁsher"].map(wvPpFold)).to.deep.equal(["le dizern s j", "d arcy", "ørsted", "straße", "đang", "fisher"]);
    });
});

/** First names | last name, as a source writes them in one string. Put together at random. */
const CUT = `
Orvin | do Carmo
Tamsin Ada | das Neves
Ada | da Silva e Costa
Orvin | de Souza e Silva
Ada | dos Santos
Tamsin | de los Santos
Orvin | de las Heras
Ada | Ortega y Gasset
Tamsin | de la Vega y Luna
Orvin | van 't Hoff
Ada | van’t Hoff
Tamsin | 't Hart
Orvin | van der Meer
Ada B. | van den Berg
Tamsin | op den Kamp
Orvin | te Velde
Ada | von der Heide
Tamsin | zu Guttenfels
Orvin | von und zu Tarn
Ada | zur Hausen
Tamsin | zum Felde
Orvin | vom Bruch
Ada | am Ende
Tamsin | af Ekenstam
Orvin | degli Alberi
Ada | dei Fiori
Tamsin | dalla Costa
Orvin | della Fonte
Ada | Le Dizern
Tamsin | du Bois
Orvin | St. Clair
Ada | Al-Farsi
Tamsin | Al Farsi
Orvin | El Rahman
Ada | bin Rashid
Tamsin | ben Yosef
Orvin | abu Salim
Ada | bint Rashid
Orvin | ould Sidi
Ada B. | Quill
Kyung Do | Lee
Ada Am | Birch
Tamsin Ben | Quill
Ada E. | Costa
Y. | Quill
Tamsin | O'Farrow
Ada | بن راشد
أحمد | بن راشد
أحمد | عبد الرحمن
سالم | أبو زيد
Руф | фон Тарн
`.trim().split("\n").map((l) => l.split(" | "));

describe("where a last name begins (peoplefix357, P5)", () => {
    for (const [first, last] of CUT) it(first + " | " + last, () => {
        expect(wvPpSplitName(first + " " + last)).to.deep.equal({ last, first });
        expect(wvPpSplitName(wvPpNameJoin(last, first))).to.deep.equal({ last, first });
        expect(wvPpSplitName(last + ", " + first), "the library's").to.deep.equal({ last, first });
    });
    it("an initial, or a word of a name all in small letters, is no half of a last name", () => {
        const cut = (n: string) => { const x = wvPpSplitName(n); return [x.last, x.first]; };
        for (const [n, last, first] of [["Ana L. e Quenoe", "Quenoe", "Ana L. e"], ["Ana L e Quenoe", "Quenoe", "Ana L e"], ["Ana J.-L. y Quenoe", "Quenoe", "Ana J.-L. y"], ["Ana JL i Quenoe", "Quenoe", "Ana JL i"], ["Ana Yu. e Quenoe", "Quenoe", "Ana Yu. e"], ["ana lostrel e quenoe", "quenoe", "ana lostrel e"], ["Ana L. e de Quenoe", "de Quenoe", "Ana L. e"],
            ["Ana L. Lostrel e Quenoe", "Lostrel e Quenoe", "Ana L."], ["Ana d'Avrel e Quenoe", "d'Avrel e Quenoe", "Ana"], ["Ana LOSTREL e QUENOE", "LOSTREL e QUENOE", "Ana"], ["Ana Sá e Quenoe", "Sá e Quenoe", "Ana"], ["Ana E\u0301a e Quenoe", "E\u0301a e Quenoe", "Ana"], ["ANA LO\u0301REZ e QUENOE", "LO\u0301REZ e QUENOE", "ANA"]]) expect(cut(n), n).to.deep.equal([last, first]);
    });
    it("a record saved with half of the last name in the first name is kept as it is, and a link of that name finds it", () => {
        const rec = (last: string, first: string, more = {}) => wvPpNormalizeRecord({ id: "p9", last, first, lines: [], ...more })!, of = (last: string, first: string) => { const r = rec(last, first); return [r.last, r.first]; };
        for (const [last, first, full] of [["Quenoe", "Ana Lostrel e", "Ana Lostrel e Quenoe"], ["Quenoe", "Ana de Lostrel y", "Ana de Lostrel y Quenoe"], ["de la Quenoe", "Ana Lostrel i", "Ana Lostrel i de la Quenoe"]]) {
            const n = wvPpSplitName(full);
            expect(wvPpNameWhole(last, first), full).to.deep.equal(n);
            expect(of(last, first), full).to.deep.equal([last, first]);
            expect(wvPpFindNamed([rec(last, first)], full), full).to.have.length(1);
        }
        // As they were: an initial, a last name in more words, a first name alone, what the user typed.
        for (const [last, first] of [["Quenoe", "Ana L. e"], ["Quenoe Farrow", "Ana Lostrel e"], ["Quenoe", "Lostrel e"], ["Quenoe", "Ana Lostrel E"], ["quenoe", "ana lostrel e"], ["Quenoe", "Ana Lostrel"], ["Quenoe", "Ana, Farrow e"], ["Quenoe", "Jr., Ana Farrow e"]]) expect(wvPpNameWhole(last, first), first + " | " + last).to.deep.equal({ last, first });
        expect(wvPpNameMatch(rec("Quenoe", "Ana Lostrel e").last, rec("Quenoe", "Ana Lostrel e").first, "Quenoe", "A. L. e"), "the library's item").to.equal("initials");
        expect(wvPpNameMatch("Quenoe", "Ana L. e", "Quenoe", "Ana L."), "the library's item").to.equal("initials");
        // A link that says it the old way, and a name the user typed so.
        expect(wvPpFindNamed([rec("Quenoe", "Ana Lostrel e")], "Quenoe, Ana Lostrel e")).to.have.length(1);
        expect(wvPpFindNamed([rec("Quenoe", "Ana Lostrel e", { nameBy: "me" })], "Ana Lostrel e Quenoe")).to.have.length(1);
        // Many links at once: the same answer.
        for (const more of [{}, { nameBy: "me" }]) for (const link of ["Ana Lostrel e Quenoe", "Quenoe, Ana Lostrel e", "Lostrel e Quenoe, Ana"]) expect((wvPpLinkFinder([rec("Quenoe", "Ana Lostrel e", more)])(link, undefined, "") || { id: "" }).id, link).to.equal("p9");
        // The map marks them as one with a record.
        const old = rec("Quenoe", "Ana Lostrel e"), steps = wvPmKeptSteps([{ key: "", id: "", last: "Lostrel e Quenoe", first: "Ana" }, { key: "", id: "", last: "Quenoe", first: "Ana" }] as never, [old], (name: string) => wvPpFindNamed([old], name)[0] || null);
        let step = steps.next();
        while (!step.done) step = steps.next();
        expect(step.value).to.deep.equal(["p9", ""]);
        // Two people stay two.
        expect(wvPpFindNamed([rec("Quenoe", "Ana Lostrel e")], "Ana Quenoe")).to.deep.equal([]);
        expect(wvPpFindNamed([rec("Quenoe", "Ana L. e")], "Ana Lostrel e Quenoe")).to.deep.equal([]);
    });
    it("people.json read, another researcher changed, and written: the name of the one the user did not touch is as it was", () => {
        const file = JSON.stringify({ v: 1, people: [{ id: "p1", last: "Quenoe", first: "Ana Lostrel e", lines: [] }, { id: "p2", last: "Farrow", first: "Orvin", lines: [] }] });
        const people = (JSON.parse(file).people as unknown[]).map((x) => wvPpNormalizeRecord(x)!);
        expect(wvPpFindNamed(people, "Ana Lostrel e Quenoe")).to.deep.equal([people[0]]);
        people[1].notes = "met in Fjord";
        const back = JSON.parse(JSON.stringify(wvPpStoreDoc(people, null))).people;
        expect([back[0].last, back[0].first, back[1].notes]).to.deep.equal(["Quenoe", "Ana Lostrel e", "met in Fjord"]);
    });
    it("a record saved with the particle in the first name is put right when it is read; a given name in two words stays", () => {
        const of = (last: string, first: string) => { const r = wvPpNormalizeRecord({ id: "p9", last, first, lines: [] })!; return [r.last, r.first]; };
        expect([of("Carmo", "Orvin do"), of("Santos", "Tamsin de los"), of("Lee", "Kyung Do"), of("Anh", "Pham Van"), of("Quill", "Ada")]).to.deep.equal([["do Carmo", "Orvin"], ["de los Santos", "Tamsin"], ["Lee", "Kyung Do"], ["Anh", "Pham Van"], ["Quill", "Ada"]]);
    });
});
