const test = require("node:test"), assert = require("node:assert");
require("../detector.js"); require("../media.js");
const D = globalThis.AIAsliDetector, M = globalThis.AIAsliMedia;

const HUMAN = "I missed the bus again this morning, so I walked. It rained. My left shoe has a hole in it and by the time I got to the shop my sock was soaked through. Dave laughed at me for about ten minutes and then lent me his spare pair.";
const MALAY = "Saya terlepas bas lagi pagi ini, jadi saya berjalan kaki ke kedai. Hujan turun dengan lebat dan kasut saya basah kerana ada lubang. Kawan saya ketawa tetapi kemudian dia meminjamkan sepasang kasut kepada saya untuk hari itu.";
const FRENCH = "Le conseil municipal a approuvé le budget pour les écoles de la ville, et les travaux vont commencer dans une semaine. Les parents sont contents, mais il y a encore des questions sur le calendrier et sur les coûts.";
const ARABIC = "وافق المجلس على ميزانية المدارس في المدينة وستبدأ الأعمال في الأسبوع القادم وقال الآباء إنهم سعداء بهذا القرار ولكن لا تزال هناك أسئلة كثيرة حول الجدول الزمني والتكاليف النهائية للمشروع";
const CHINESE = "市议会批准了学校预算，工程将于下周开始。家长们表示高兴，但对时间表和费用仍有疑问。".repeat(4);

test("English is judged, other languages are not", () => {
  assert.ok(!D.score(HUMAN).unsupported);
  assert.ok(D.score(HUMAN).score <= 50);
  for (const t of [MALAY, FRENCH, ARABIC, CHINESE]) {
    const r = D.score(t);
    assert.equal(r.unsupported, true, t.slice(0, 20)); assert.equal(r.score, 0); assert.ok(!r.tooShort);
    assert.deepEqual(D.analyse(t).sentences, []); assert.equal(D.analyse(t).proportion, 0);
  }
});
test("English with a few borrowed words stays English", () => {
  assert.ok(D.isEnglish("We had nasi lemak at the kopitiam and it was the best meal of the trip."));
  assert.ok(D.isEnglish("The de la Cruz family moved to Los Angeles and the children went to a school in La Mesa."));
  assert.ok(D.isEnglish("Leverage robust solutions"));
});
test("leftover chatbot code is decisive in any language and at any length", () => {
  for (const t of ["The bridge opened in 1932. contentReference[oaicite:1]{index=1}", "The bridge opened in 1932 citeturn0search0", MALAY + " :contentReference[oaicite:0]", "See the report at INSERT_SOURCE_URL_1 for more"]) assert.ok(D.score(t).score >= 90, t.slice(-40) + D.score(t).score);
  assert.ok(D.score(HUMAN + " contentReference[oaicite:1]").score >= 80);
});
test("Malay chatbot phrases count, but one alone is not certain", () => {
  const one = D.score(MALAY + " Semoga ini membantu.");
  assert.equal(one.score, 65); assert.equal(one.reasons.length, 1);
  assert.ok(D.score("Sebagai model bahasa AI, saya tidak boleh. " + MALAY + " Semoga ini membantu.").score >= 90);
});
test("a chatbot link tag alone does not flag human writing", () => {
  assert.ok(D.score(HUMAN + " https://example.com/a?utm_source=chatgpt.com").score <= 64);
});
test("ordinary words do not look like leftover code", () => {
  assert.ok(D.score("Turn 2 images around and return 3 files. " + HUMAN).score <= 50);
});
test("short text is still too short", () => assert.ok(D.score("A short line of plain text.").tooShort));

const enc = s => new TextEncoder().encode(s);
test("UTF-16 Exif settings from image generators are found", async () => {
  assert.ok(typeof M === "object");
  const wide = s => Uint8Array.from([...s].flatMap(c => [c.charCodeAt(0), 0]));
  const body = [...enc("Exif\0\0UNICODE\0"), ...wide("a cat, Negative prompt: blurry Steps: 20, Sampler: Euler a, CFG scale: 7")];
  const jpg = b => Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, (b.length + 2) >> 8, (b.length + 2) & 255, ...b, 0xff, 0xd9]);
  const r = await M.inspectBytes(String.fromCharCode(...jpg(body)));
  assert.ok(r.hits.length, JSON.stringify(r));
  const plain = await M.inspectBytes(String.fromCharCode(...jpg([...enc("Exif\0\0UNICODE\0"), ...wide("My holiday in Penang, steps to the beach")])));
  assert.equal(plain.hits.length, 0);
});
test("English that is not from a chatbot survives a quoted foreign line", () => {
  assert.ok(!D.score(HUMAN + " He said je ne sais pas and shrugged.").unsupported);
});
