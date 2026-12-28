// Node-tier unit tests for src/lib/record-fit.ts (addsure149, 2026-12-26). Invented papers. Of 21 real references with their right
// record none was refused that day, and the one printed with another paper's DOI was.
import { expect } from "chai";
import { wvRecordOther } from "../../src/lib/record-fit";

describe("lib/record-fit", () => {
    it("plainly another paper, and every doubt", () => {
        const text = "28. Rivera NK, Okafor A. Breakup of a liquid sheet differs markedly by pressure. Exp Fluids. 2020;51(2):532-533. doi:10.5555/x";
        const r = (title: string, ...names: string[]) => ({ title, creators: names.map((lastName) => ({ lastName })) });
        expect(wvRecordOther(text, r("Markers and outcomes of hospital patients", "Moreno", "Haas"))).to.equal(true);
        expect(wvRecordOther(text, r("Breakup of a liquid sheet differs markedly by pressure", "Moreno")), "the title").to.equal(false);
        expect(wvRecordOther(text, r("Ruptura de una lámina líquida según la presión", "Rivera", "Okafor")), "its title in another language").to.equal(false);
        expect(wvRecordOther(text, r("Ruptura de una lámina líquida según la presión", "Moreno", "Okafor")), "an author of it").to.equal(false);
        expect(wvRecordOther(text, r("Liquid sheet breakup by pressure waves", "Moreno")), "half of the words").to.equal(false);
        expect(wvRecordOther(text, r("Markers and outcomes of hospital patients")), "no author to compare").to.equal(false);
        expect(wvRecordOther("Rivera NK, Okafor A 2020 Exp. Fluids 51 532", r("Markers and outcomes of hospital patients", "Moreno")), "no title printed").to.equal(false);
    });

    // recfit359 (2026-12-27): two texts in two scripts say nothing of each other. Every paper and name is invented. A title is read
    // after a year or in quotes only (wvRefWebTitle): the references in other scripts are written so, or nothing would be judged.
    const rec = (title: string, ...names: string[]) => ({ title, creators: names.map((lastName) => ({ lastName })) });
    const latin = "Ivanov, A. B., & Petrova, C. D. (2012). Motion of small drops on an inclined plate. Test Journal of Mechanics, 5(2), 10-20 (in Russian). doi:10.5555/x";
    const right: Array<[string, string, ReturnType<typeof rec>]> = [
        ["a Russian record", latin, rec("Движение малых капель по наклонной пластине", "Иванов", "Петрова")],
        ["a Chinese record, family names alone", latin, rec("小液滴在倾斜平板上的运动", "甲", "丙")],
        ["a Chinese record, full names", latin, rec("小液滴在倾斜平板上的运动", "甲小乙", "丙小丁")],
        ["a Chinese record with Latin letters in its title", latin, rec("基于 VOF 方法的小液滴运动", "甲小乙", "丙小丁")],
        ["a Japanese record", latin, rec("傾斜板上の小さな液滴の運動", "山田", "ヤマダ")],
        ["a Greek record", latin, rec("Κίνηση μικρών σταγόνων σε κεκλιμένη πλάκα", "Παπαδόπουλος")],
        ["a title in another script, its authors in Latin letters", latin, rec("Движение малых капель по наклонной пластине", "Ivanov", "Petrova")],
        ["a title in another script, one author of two in Latin letters", latin, rec("Движение малых капель по наклонной пластине", "Иванов", "Petrova")],
        ["a Chinese reference, its record in English", "[3] 甲小乙, 丙小丁. “小液滴在 倾斜平板上的 运动试验研究”[J]. 试验学报, 2012, 5(2): 10-20. DOI: 10.5555/x", rec("Motion of small drops on an inclined plate", "Jia", "Bing")],
        ["a Russian reference, its record in English", "Иванов, А. Б., & Петрова, В. Г. (2012). Движение малых капель по наклонной пластине. Журнал испытаний, 5(2), 10-20. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["a Russian reference in a journal of Latin name, et al.", "Иванов А. et al. (2012). Движение малых капель по наклонной пластине. Test Journal of Applied Mechanics, 5(2), 10-20. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["a Russian reference in capitals, ET AL.", "ИВАНОВ А. ET AL. (2012). Движение малых капель по наклонной пластине. Журнал испытаний, 5(2), 10-20. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["Russian editors, Eds.", "Иванов А. (Eds.) (2012). Движение малых капель по наклонной пластине. Журнал испытаний, 5(2), 10-20. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov")],
        ["a Russian reference, its title first, in a journal of Latin name", "“Движение малых капель по наклонной пластине”, Иванов А., Test Journal of Applied Mechanics, 2012, 5(2), 10-20. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov")],
        ["a Georgian reference", "გიორგაძე ა., ბერიძე ბ. “წვეთების მოძრაობა დახრილ ფირფიტაზე”. ჟურნალი, 2012, 5(2). DOI: 10.5555/x", rec("Motion of small drops on an inclined plate", "Giorgadze")],
        ["a Chinese record that names a program", latin, rec("基于 OpenFOAM 的液滴模拟", "甲小乙")],
        ["a Russian record that names a program", latin, rec("Расчёт движения капель в ANSYS Fluent", "Иванов")],
        ["a Russian record that names a species", latin, rec("Устойчивость штаммов Escherichia coli к антибиотикам", "Иванов")],
        ["a Bengali record with a Latin word (a script not listed)", latin, rec("VOF পদ্ধতিতে ছোট ফোঁটার গতি", "সেন", "দাস")],
        ["a Russian reference, one author of four in Latin letters", "Иванов А., Петрова В., Сидоров Г., Smith J. (2012). Движение малых капель по наклонной пластине. Журнал испытаний, 5(2), 10-20. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["a Russian reference, a number after the name", "Иванов А. II (2012). Движение малых капель по наклонной пластине. Журнал испытаний, 5(2), 10-20. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["a Russian reference, its title first, then its language", "“Движение малых капель по наклонной пластине” [in Russian], Иванов А., Петрова В., Журнал испытаний, 2012. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["a Chinese reference, its title first, By", "“小液滴在 倾斜平板上的 运动试验研究” By 甲小乙, 丙小丁, 试验学报, 2012. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["a Russian record with a formula in its title", latin, rec("Движение капель при $\\mathrm{Re}\\rightarrow\\infty$", "Иванов")],
        ["a Chinese reference, its title first, In", "“小液滴在 倾斜平板上的 运动试验研究”, In: 甲小乙, 试验学报, 2012. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["a Russian reference, a short name and Jr.", "Ли А. Jr. (2012). Движение малых капель по наклонной пластине. Журнал испытаний, 5(2), 10-20. doi:10.5555/x", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["a Russian reference, its DOI first", "DOI 10.5555/x. Иванов А. (2012). Движение малых капель по наклонной пластине. Журнал испытаний, 5(2), 10-20.", rec("Motion of small drops on an inclined plate", "Ivanov", "Petrova")],
        ["ue and oe printed, umlauts in the record", "Mueller, A., & Schroeder, B. (2012). Motion of small drops on an inclined plate. Test Journal, 5(2), 10-20. doi:10.5555/x", rec("Bewegung kleiner Tropfen auf der schiefen Ebene", "Müller", "Schröder")],
        ["umlauts printed, ue and oe in the record", "Müller, A., & Schröder, B. (2012). Motion of small drops on an inclined plate. Test Journal, 5(2), 10-20. doi:10.5555/x", rec("Bewegung kleiner Tropfen auf der schiefen Ebene", "Mueller", "Schroeder")],
        ["the second author's umlaut alone", "Haas, A., & Baer, B. (2012). Motion of small drops on an inclined plate. Test Journal, 5(2), 10-20. doi:10.5555/x", rec("Bewegung kleiner Tropfen auf der schiefen Ebene", "Lang", "Bär")],
        ["umlauts in the title's words", "Haas, A. (2012). Ueber groessere Tropfen. Test Journal, 5(2), 10-20. doi:10.5555/x", rec("Größere Tropfen über Öl, über Wände", "Lang")],
    ];
    for (const [what, text, r] of right) it("not another paper's: " + what, () => { expect(wvRecordOther(text, r)).to.equal(false); });
    const other: Array<[string, string, ReturnType<typeof rec>]> = [
        ["Latin letters", latin, rec("Markers and outcomes of hospital patients", "Moreno", "Haas")],
        ["a title in another script, its authors in Latin letters and not these", latin, rec("Показатели здоровья пациентов больницы", "Moreno", "Haas")],
        ["Russian, both", "Иванов, А. Б., & Петрова, В. Г. (2012). Движение малых капель по наклонной пластине. Журнал испытаний, 5(2), 10-20. doi:10.5555/x", rec("Показатели здоровья пациентов больницы", "Сидоров", "Кузнецов")],
        ["Chinese, both", "[3] 甲小乙, 丙小丁. “小液滴在 倾斜平板上的 运动试验研究”[J]. 试验学报, 2012, 5(2): 10-20. DOI: 10.5555/x", rec("医院患者的健康指标", "戊小己", "庚小辛")],
        ["Japanese, both", "山田花子, 鈴木太郎. “傾斜板上の 小さな液滴の 運動について”. 試験学会誌, 2012, 5(2): 10-20. doi:10.5555/x", rec("病院の患者の健康についての調査", "佐藤", "高橋")],
        ["an author's initial with an umlaut", "Yilmaz Ö, Kaya B. Motion of small drops on an inclined plate. Test J. 2012;5(2):10-20. doi:10.5555/x", rec("Markers and outcomes of hospital patients", "Moreno", "Haas")],
        ["names one letter apart: Muller is not Mueller, Bar is not Baer", "Muller, A., & Bar, B. (2012). Motion of small drops on an inclined plate. Test Journal, 5(2), 10-20. doi:10.5555/x", rec("Markers and outcomes of hospital patients", "Mueller", "Baer")],
        ["Miller is not Müller", "Miller, A. (2012). Motion of small drops on an inclined plate. Test Journal, 5(2), 10-20. doi:10.5555/x", rec("Markers and outcomes of hospital patients", "Müller")],
    ];
    for (const [what, text, r] of other) it("another paper's: " + what, () => { expect(wvRecordOther(text, r)).to.equal(true); });
});
