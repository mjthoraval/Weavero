// What is a tag in a text that also has "<" and ">" of its own (review 2026-12-27; peoplegaps150, prest B2). "0.01<p<0.05 ...
// (d > 3 mm)" has none: after its name a tag has attributes alone, then its end. With anything allowed there, the text up to
// the next ">" was taken for one and lost. The one expression of the texts a service sends or the user wrote. Pure.

const REST = "(?:\\s+[\\w:.-]+\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s\"'<>=]+))*\\s*\\/?>";
/** The tags named `names` ("i|b|sub"), opening and closing. Every match, any case. */
export const wvTagRe = (names: string): RegExp => new RegExp("<\\/?(?:" + names + ")" + REST, "gi");
/** Any tag: "<i>", "</mml:math>", "<p class='x'>". */
export const WV_ANY_TAG = wvTagRe("[a-z][\\w:.-]*");
