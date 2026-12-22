"use strict";
/* Lokaler Test der reinen Logik: node test.js  (ohne Firebase, ohne Internet) */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const L = require("./lib");

/* 1. Preise identisch zur Homepage (P, privat, saunaPrice aus site/app.js) */
const app = fs.readFileSync(path.join(__dirname, "../site/app.js"), "utf8");
const grab = re => { const m = app.match(re); assert(m, "nicht gefunden: " + re); return m[0]; };
const src = [grab(/const r2=.*\n/), grab(/const P=\{[^\n]*\n/), grab(/function bkRate[\s\S]*?return r2\(std\*\(1-rab\/100\)\);\}\n/),
  grab(/const gbPers=[^\n]*\n/), grab(/function privat[\s\S]*?return Math\.ceil\([^\n]*\n/), grab(/const saunaPrice=[^\n]*\n/)].join("");
const H = new Function(src + "return {P,privat,saunaPrice};")();
for (const k of ["std", "extra", "weeklyAb", "nonref", "weekly", "weeklyOhne", "genius", "share", "gb", "bkSteuer", "prov", "zahl", "dog", "storno", "minVor", "minN", "saunaFolgetag"])
  assert.strictEqual(H.P[k], L.P[k], "P." + k);
assert.deepStrictEqual(H.P.sauna, L.P.sauna); assert.deepStrictEqual(H.P.bel, L.P.bel);
for (let A = 1; A <= 4; A++) for (let k = 0; A + k <= 4; k++) for (const n of [2, 3, 6, 7, 10, 14, 30]) for (const nr of [false, true])
  assert.strictEqual(L.privat(A, A + k, n, nr), H.privat(A, A + k, n, nr), `privat ${A}/${k}/${n}/${nr}`);
for (let d = 0; d <= 20; d++) assert.strictEqual(L.saunaPrice(d), H.saunaPrice(d));
assert.strictEqual(L.saunaPrice(8), 140);

/* 1b. Preise aus den Einstellungen des Verwaltungsprogramms (eine Quelle) */
const VERW = { tarifWeeklyAb: 7, tarifExtraPerson: 10.5, bkStandard: 105, bkBelegung: "20, 10, 0", bkNonref: 10, bkWeekly: 8, bkWeeklyOhne: 15, bkGenius: 10,
  bkProvision: 12, bkSteuerPP: 1.5, bkZahlung: 1.4, gbSatz: 2.10, gbKinder: false, saunaPreise: "20, 40, 55, 70, 90, 110, 125", saunaFolgetag: 15, hpMail: "x@y.de" };
assert.deepStrictEqual(L.preiseAus({}), L.P); assert.deepStrictEqual(L.preiseAus(VERW), L.P);
const q2701 = (Q) => L.quote({ a: "2027-01-25", b: "2027-01-27", erw: 2, kind: 0, nr: false }, Q);
assert.strictEqual(q2701().acc, 151);                                          /* Homepage bisher (Genius 10 %) */
assert.strictEqual(q2701(L.preiseAus({ ...VERW, bkGenius: "0" })).acc, 169);   /* Verwaltung-Rechner mit „Genius: kein“ zeigte 169 € */
assert.strictEqual(L.preiseAus({ bkStandard: "0", bkGenius: "abc", hpAnteil: 150 }).std, 105);
assert.strictEqual(L.preiseAus({ bkGenius: "abc" }).genius, 0);             /* wie num() im Verwaltungsprogramm */
assert.strictEqual(L.preiseAus({ hpAnteil: 150 }).share, 50);
assert.strictEqual(L.preiseAus({ gbSatz: "2,30" }).gb, 2.3);
assert.deepStrictEqual(L.preiseAus({ saunaPreise: "25; 45 60" }).sauna, [0, 25, 45, 60]);
assert.strictEqual(L.saunaPrice(5, L.preiseAus({ saunaPreise: "25, 45, 60", saunaFolgetag: 10 })), 80);
const PUB = L.preiseOeffentlich(L.P); assert(!("dog" in PUB) && PUB.genius === 10 && PUB.sauna.length === 8);
/* Homepage-Rechnung mit denselben Server-Preisen = Server-Rechnung, auch bei ungewohnten Einstellungen */
for (const st of [VERW, { ...VERW, bkGenius: 0 }, { ...VERW, bkBelegung: "30, 20, 10, 0", tarifExtraPerson: 12, gbKinder: true, hpAnteil: 70, saunaPreise: "25, 45, 60" },
  { ...VERW, bkStandard: "112,50", bkNonref: 12, bkWeekly: 10, tarifWeeklyAb: 5 }]) {
  const Q = L.preiseAus(st); Object.assign(H.P, JSON.parse(JSON.stringify(L.preiseOeffentlich(Q))));
  for (let A = 1; A <= 4; A++) for (let k = 0; A + k <= 4; k++) for (const n of [2, 3, 5, 7, 10, 30]) for (const nr of [false, true])
    assert.strictEqual(L.privat(A, A + k, n, nr, Q), H.privat(A, A + k, n, nr), `privat ${JSON.stringify(st)} ${A}/${k}/${n}/${nr}`);
  for (let d = 0; d <= 12; d++) assert.strictEqual(L.saunaPrice(d, Q), H.saunaPrice(d));
}
Object.assign(H.P, JSON.parse(JSON.stringify(L.preiseOeffentlich(L.P))));

/* 2. Belegung */
const today = "2026-12-07";
const R = L.belegt({ today,
  cores: [{ id: "a", a: "2026-12-10", ab: "2026-12-13" }, { id: "b", a: "2026-12-13", ab: "2026-12-15" }, { id: "c", a: "2026-12-20", ab: "2026-12-22", storniert: true },
    { id: "d", a: "2026-11-01", ab: "2026-11-05" }, { id: "e", a: "2026-12-24", ab: "2026-12-26", stoBez: true }],
  notes: [{ art: "blockiert", d: "2027-01-05", bis: "2027-01-07" }, { art: "notiz", d: "2027-02-01" }, { art: "eigennutzung", d: "2027-03-01" }],
  ext: { a: { status: "bestaetigt" }, x: { status: "anfrage", created: "2026-12-01", anreise: "2027-04-01", abreise: "2027-04-03" },
    y: { status: "anfrage", created: "2026-11-01", anreise: "2027-05-01", abreise: "2027-05-03" },
    t: { status: "anfrage", created: "2026-12-06", anreise: "2027-06-01", abreise: "2027-06-03", hpTest: true },
    z: { status: "storniert", anreise: "2027-07-01", abreise: "2027-07-03" } } });
assert.deepStrictEqual(R, [["2026-12-10", "2026-12-15"], ["2027-01-05", "2027-01-08"], ["2027-03-01", "2027-03-02"], ["2027-04-01", "2027-04-03"]]);
const RT = L.belegt({ today, ext: { t: { status: "anfrage", created: "2026-12-06", anreise: "2027-06-01", abreise: "2027-06-03", hpTest: true } }, test: true });
assert.deepStrictEqual(RT, [["2027-06-01", "2027-06-03"]]);
assert(L.frei(R, "2026-12-15", "2026-12-17")); assert(L.frei(R, "2026-12-08", "2026-12-10")); assert(!L.frei(R, "2026-12-14", "2026-12-16"));

/* 3. Prüfung der Anfrage */
const ok = { a: "2027-03-12", b: "2027-03-15", erw: 2, kind: 1, sauna: 2, rate: "flex", name: "Max Muster", email: "Max@Example.org", tel: "+31 6 12345678", agb: true, wid: true, adr: "Dorpsstraat 1, 1234 AB Utrecht", ms: 9000, lang: "nl", hund: true, ankunft: "18:00", stamm: true, total: 0 };
assert.strictEqual(L.pruefeAnfrage({ ...ok, erw: 3, kind: 1 }, "2027-01-01").err, "persons");
assert.strictEqual(L.pruefeAnfrage({ ...ok, tel: "" }, "2027-01-01").err, "tel");      /* Telefon Pflicht */
assert.strictEqual(L.pruefeAnfrage({ ...ok, tel: "12" }, "2027-01-01").err, "tel");   /* 4. Person nur per Angebot */
let p = L.pruefeAnfrage(ok, today); assert(p.ok, JSON.stringify(p));
assert.strictEqual(p.d.email, "max@example.org"); assert.strictEqual(p.d.q.n, 3);
assert.strictEqual(p.d.q.total, L.r2(L.privat(2, 3, 3, false) + 2.1 * 2 * 3 + 40), "Hund nicht im Preis (Preis nach Absprache)"); assert.strictEqual(p.d.q.dog, 0);
assert.strictEqual(p.d.q.frei, "2027-03-05");
assert.strictEqual(L.pruefeAnfrage({ ...ok, hp: "x" }, today).err, "spam");
assert.strictEqual(L.pruefeAnfrage({ ...ok, ms: 500 }, today).err, "spam");
assert.strictEqual(L.pruefeAnfrage({ ...ok, a: L.add(today, 1), b: L.add(today, 3) }, today).err, "dates");   /* Anreise frühestens übermorgen */
assert(L.pruefeAnfrage({ ...ok, a: L.add(today, 2), b: L.add(today, 4) }, today).err !== "dates");
assert.strictEqual(L.pruefeAnfrage({ ...ok, b: "2027-03-13" }, today).err, "dates");
assert.strictEqual(L.pruefeAnfrage({ ...ok, a: "2026-12-01" }, today).err, "dates");
assert.strictEqual(L.pruefeAnfrage({ ...ok, a: "2027-02-30" }, today).err, "dates");
assert.strictEqual(L.pruefeAnfrage({ ...ok, erw: 3, kind: 2 }, today).err, "persons");
assert.strictEqual(L.pruefeAnfrage({ ...ok, sauna: 4 }, today).err, "sauna");
assert.strictEqual(L.pruefeAnfrage({ ...ok, email: "kein-mail" }, today).err, "email");
assert.strictEqual(L.pruefeAnfrage({ ...ok, name: "http://spam.example" }, today).err, "name");
assert.strictEqual(L.pruefeAnfrage({ ...ok, wid: false }, today).err, "agb");
assert.strictEqual(L.pruefeAnfrage({ ...ok, beruf: true }, today).err, "firma");
const pb = L.pruefeAnfrage({ ...ok, beruf: true, firma: "Muster GmbH\nHauptstr. 1" }, today); assert(pb.ok); assert.strictEqual(pb.d.q.gb, 0);
assert.strictEqual(L.pruefeAnfrage({ ...ok, name: "A\r\nBcc: x@y.z" }, today).d.name, "A Bcc: x@y.z");

/* 4. Datensatz fürs Verwaltungsprogramm */
const rec = L.extRecord(p.d, { today, test: true, id: "abc" });
assert.strictEqual(rec.status, "anfrage"); assert.strictEqual(rec.lang, "nl"); assert.strictEqual(rec.hpTest, true); assert(rec.gName.startsWith("TEST – "));
assert.strictEqual(rec.preis, String(p.d.q.acc)); assert.strictEqual(rec.saunaTage, 2); assert.strictEqual(rec.stoTage, 7); assert.strictEqual(rec.zahlFrist, "2027-03-05");
const late = L.pruefeAnfrage({ ...ok, a: "2026-12-10", b: "2026-12-13" }, today).d;
assert.strictEqual(L.extRecord(late, { today, test: false, id: "y" }).zahlFrist, "2026-12-09");
const nrw = L.pruefeAnfrage({ ...ok, rate: "nr" }, today).d;
assert.strictEqual(L.extRecord(nrw, { today, test: false, id: "z" }).zahlFrist, "2026-12-12"); assert.strictEqual(rec.hund, true);
assert(!Object.values(rec).some(v => v === undefined));
assert.strictEqual(L.extRecord({ ...p.d, lang: "fr" }, { today, test: false, id: "x" }).lang, "en");
assert.strictEqual(L.extRecord({ ...p.d, nr: true }, { today, test: false, id: "x" }).stoTage, 0);
assert.strictEqual(L.pinNach("9MMTT", "2027-07-24"), "90724"); assert.strictEqual(L.pinNach("TTJJ", "2027-07-24"), "2427");
assert.strictEqual(L.pinNach("JJJJ", "2027-07-24"), "2027"); assert.strictEqual(L.pinNach(undefined, "2027-07-24"), null); assert.strictEqual(L.pinNach("TT-MM", "2027-07-24"), null);
assert.strictEqual(L.normCode(" abcd-efgh "), "ABCDEFGH");

/* 5. Mails (zum Ansehen) */
for (const lang of ["de", "en", "fr", "nl"]) { const m = L.mailGast({ ...p.d, lang }, lang === "de"); assert(!/undefined|null|NaN/.test(m.text + m.subject), lang); if (process.argv[2] === "-v") console.log("----", m.subject, "\n" + m.text); }
const mh = L.mailHost(p.d, { test: false, id: "abc", appUrl: "https://x" }); assert(!/undefined|null|NaN/.test(mh.text)); if (process.argv[2] === "-v") console.log("----", mh.subject, "\n" + mh.text);
const mk = L.mailKontakt({ name: "A B", email: "a@b.de", msg: "Hallo\nWelt", lang: "de" }, true); assert(!/undefined|null/.test(mk.text)); if (process.argv[2] === "-v") console.log("----", mk.subject, "\n" + mk.text);
assert.strictEqual(L.heute(new Date("2026-12-06T23:30:00Z")), "2026-12-07");

/* 6. Antwortfeld (Mail aus der Verwaltung) */
const pdf = Buffer.from("%PDF-1.4 test").toString("base64");
let pm = L.pruefeMail({ an: " Gast@Example.org ", betreff: "Ihre Buchung\r\nBcc: x@y.z", text: "Hallo\n\n\n\nGruß", kopie: true, buchung: "abc123", dateien: [{ name: "Bestätigung/2027.pdf", type: "application/pdf", data: pdf }] });
assert(pm.ok, JSON.stringify(pm)); assert.strictEqual(pm.d.an, "gast@example.org"); assert.strictEqual(pm.d.betreff, "Ihre Buchung Bcc: x@y.z");
assert.strictEqual(pm.d.text, "Hallo\n\nGruß"); assert.strictEqual(pm.d.anh[0].filename, "Bestätigung_2027.pdf"); assert.strictEqual(pm.d.anh[0].content.toString(), "%PDF-1.4 test");
assert.strictEqual(pm.d.buchung, "abc123"); assert.strictEqual(pm.d.kopie, true);
assert.strictEqual(L.pruefeMail({ an: "a@b.de", betreff: "x", text: "y", buchung: "../../x" }).d.buchung, "frei");
const ph = L.pruefeMail({ an: "a@b.de", betreff: "x", text: "y", html: '<div style="color:red" onclick="x()">Hallo<script>alert(1)</script><a href="javascript:alert(1)">l</a><iframe src="x"></iframe></div>' }).d.html;
assert(!/script|onclick|iframe|javascript:/i.test(ph), ph); assert(ph.includes('style="color:red"') && ph.includes("Hallo"));
assert.strictEqual(L.pruefeMail({ an: "a@b.de", betreff: "x", text: "y" }).d.html, "");
assert.strictEqual(L.pruefeMail({ an: "a@b.de, c@d.de", betreff: "x", text: "y" }).err, "an");
assert.strictEqual(L.pruefeMail({ an: "a@b.de", betreff: "", text: "y" }).err, "leer");
assert.strictEqual(L.pruefeMail({ an: "a@b.de", betreff: "x", text: "y", dateien: [{ name: "a.exe", type: "application/x-msdownload", data: pdf }] }).err, "anhang");
assert.strictEqual(L.pruefeMail({ an: "a@b.de", betreff: "x", text: "y", dateien: [{ name: "a.pdf", type: "application/pdf", data: Buffer.alloc(9 * 1024 * 1024).toString("base64") }] }).err, "groesse");
const al = L.antwortLink("https://app/fewo.html", { email: "a@b.de", name: "Hans", lang: "fr", msg: "Bonjour" });
assert.deepStrictEqual(JSON.parse(decodeURIComponent(al.split("#antwort=")[1])), { an: "a@b.de", n: "Hans", l: "fr", m: "Bonjour" });
assert(L.mailHost(p.d, { test: false, id: "abc", appUrl: "https://app" }).text.includes("https://app#buchung=abc"));
assert.deepStrictEqual(L.adresse({ str: "Hubertusstr. 15 Germany", plz: "54552", ort: "Üdersdorf" }), { str: "Hubertusstr. 15", plz: "54552", ort: "Üdersdorf", adr: "Hubertusstr. 15, 54552 Üdersdorf" });
assert.deepStrictEqual(L.adresse({ adr: "Musterweg 3, 12345 Musterstadt, Deutschland" }), { str: "Musterweg 3", plz: "12345", ort: "Musterstadt", adr: "Musterweg 3, 12345 Musterstadt" });
assert(L.mailKontakt({ name: "A", email: "a@b.de", msg: "Hi", lang: "de" }, false, "https://app").text.includes("https://app#antwort="));
/* 7. Unverbindliche Anfrage: ohne AGB, reserviert nichts, eigene Mails, wird beim zahlungspflichtigen Buchen geschlossen */
const fr = L.pruefeAnfrage({ ...ok, art: "frage", agb: false, wid: false }, today); assert(fr.ok, JSON.stringify(fr)); assert.strictEqual(fr.d.vb, true);
assert.strictEqual(L.pruefeAnfrage({ ...ok, adr: "" }, today).err, "adr");                       /* Buchen ohne Anschrift: nein */
assert.strictEqual(L.pruefeAnfrage({ ...ok, adr: "  x  " }, today).err, "adr");
assert(L.pruefeAnfrage({ ...ok, art: "frage", agb: false, wid: false, adr: "" }, today).ok);       /* Anfrage ohne Anschrift: ja */
assert.strictEqual(L.pruefeAnfrage({ ...ok, art: "buchen", agb: false }, today).err, "agb");
const frRec = L.extRecord(fr.d, { today, test: false, id: "f1" });
assert.strictEqual(frRec.unverbindlich, true); assert.strictEqual(frRec.vertragDatum, ""); assert(frRec.notizen.startsWith("UNVERBINDLICHE ANFRAGE"));
assert.strictEqual(L.extRecord(p.d, { today, test: false, id: "b1" }).unverbindlich, undefined);
assert.deepStrictEqual(L.belegt({ today, ext: { f1: frRec } }), []);
const bRec = L.extRecord(p.d, { today, test: false, id: "b1" });
assert.deepStrictEqual(L.belegt({ today, ext: { b1: bRec } }), [[bRec.anreise, bRec.abreise]]);
const gF = L.mailGast(fr.d, false); assert(gF.subject.includes("Uw aanvraag")); assert(gF.text.includes("vrijblijvende")); assert(!gF.text.includes("controleren hem nu"));
const gB = L.mailGast(p.d, false); assert(gB.subject.includes("Uw boeking")); assert(!gB.text.includes("vrijblijvende"));
assert(L.mailGast({ ...fr.d, lang: "de" }, false).text.includes("noch keine Buchung"));
assert(gB.text.includes("https://fewo-vulkaneifeloase.de/#mietbedingungen")); assert(!gF.text.includes("#mietbedingungen"));
assert(L.mailGast({ ...p.d, lang: "de" }, true).text.includes("https://fewo-vulkaneifeloase-test.web.app/#mietbedingungen"));
assert(L.mailHost(fr.d, { test: false, id: "f1", appUrl: "https://app" }).subject.startsWith("Unverbindliche Anfrage"));
assert(L.mailHost(p.d, { test: false, id: "b1", appUrl: "https://app" }).subject.startsWith("Neue Buchung"));
const extF = { f1: { ...frRec, gEmail: "A@B.de" }, f2: { ...frRec, gEmail: "x@y.de" }, f3: { ...frRec, gEmail: "a@b.de", status: "storniert" }, f4: { ...frRec, gEmail: "a@b.de", hpTest: true }, b1: { ...bRec, gEmail: "a@b.de" } };
assert.deepStrictEqual(L.offeneFragen(extF, "a@b.de", false), ["f1"]);
assert.deepStrictEqual(L.offeneFragen(extF, "a@b.de", true), ["f4"]);
const bVor = L.extRecord(p.d, { today, test: false, id: "b2", vorher: ["f1"] });
assert.strictEqual(bVor.ausAnfrage, "f1"); assert(bVor.notizen.includes("Hatte vorher unverbindlich angefragt"));
assert(!Object.values(frRec).some(v => v === undefined)); assert(!Object.values(bVor).some(v => v === undefined));

/* 8. Preis geändert, seit die Seite geladen wurde → Fehler „preis“ mit neuem Gesamtpreis */
const pr = L.pruefeAnfrage({ ...ok, total: 1 }, today); assert.strictEqual(pr.err, "preis"); assert(pr.total > 100);
assert(L.pruefeAnfrage({ ...ok, total: p.d.q.total }, today).ok);
assert.strictEqual(L.pruefeAnfrage({ ...ok, total: p.d.q.total }, today, L.preiseAus({ ...VERW, bkGenius: 0 })).err, "preis");

/* 9. Handy-Kalender: Titel „Gäste/Anreisezeit Land Plattform ✅“, ganztägig bis einschließlich Abreisetag */
assert.strictEqual(L.flagge("Slowenien"), "🇸🇮"); assert.strictEqual(L.flagge("NL"), "🇳🇱"); assert.strictEqual(L.flagge("Atlantis"), "Atlantis"); assert.strictEqual(L.flagge(""), "");
assert.deepStrictEqual(["17:00", "18:30", "", "17", "abends"].map(L.ankunftKurz), ["17", "18:30", "AO", "17", "AO"]);
const KE = L.kalenderEintraege({ today, appUrl: "https://app",
  cores: [{ id: "c1", p: "Airbnb", a: "2027-05-28", ab: "2027-05-30", erw: 2, ki: 1 }, { id: "c2", p: "Booking.com", a: "2027-06-01", ab: "2027-06-04", erw: 2, storniert: true },
    { id: "c3", p: "Privat", a: "2027-07-01", ab: "2027-07-03", erw: 2 }, { id: "c4", p: "Privat", a: "2027-07-10", ab: "2027-07-12", erw: 1 }, { id: "alt", p: "Airbnb", a: "2025-01-01", ab: "2025-01-03", erw: 2 }],
  ext: { c1: { gLand: "Slowenien", meldeOk: true }, c3: { quelle: "homepage", ankunft: "17:00", gLand: "Niederlande" }, c4: { hpTest: true },
    x1: { status: "anfrage", channel: "direkt", created: "2026-12-06", anreise: "2027-08-01", abreise: "2027-08-03", erw: 3, gLand: "Belgien", quelle: "homepage", hpAnkunft: "18:00" },
    x2: { status: "anfrage", unverbindlich: true, created: "2026-12-06", anreise: "2027-08-10", abreise: "2027-08-12" },
    x3: { status: "anfrage", created: "2026-11-01", anreise: "2027-08-20", abreise: "2027-08-22" }, x4: { status: "storniert", anreise: "2027-09-01", abreise: "2027-09-03" } },
  notes: [{ id: "n1", art: "eigennutzung", d: "2027-03-01", bis: "2027-03-03", t: "Besuch" }, { id: "n2", art: "notiz", d: "2027-03-05" }] });
assert.deepStrictEqual(KE.map(e => [e.k, e.titel, e.start, e.ende]), [
  ["n:n1", "Eigennutzung: Besuch", "2027-03-01", "2027-03-04"],
  ["b:c1", "3/AO 🇸🇮 Airbnb ✅", "2027-05-28", "2027-05-31"],
  ["m:c3", "🔔 Meldeschein prüfen: 2/17 🇳🇱 Homepage", "2027-06-29T09:00:00", "2027-06-29T09:15:00"],
  ["b:c3", "2/17 🇳🇱 Homepage", "2027-07-01", "2027-07-04"],
  ["b:x1", "Anfrage: 3/18 🇧🇪 Homepage", "2027-08-01", "2027-08-04"]]);
assert(KE[1].text.includes("https://app#buchung=c1") && KE[1].text.includes("Meldeschein liegt vor"));
{ const KN = L.kalenderEintraege({ today, cores: [{ id: "g1", p: "Privat", a: "2027-07-01", ab: "2027-07-03", erw: 2 }], ext: { g1: { gName: "Erika Muster", gTel: "+49 170 1234567", gEmail: "e@m.de" } } });
  assert(KN.length === 2 && KN.every(e => !/Erika|Muster|170 1234567|e@m\.de/.test(e.titel + e.text)), "keine Namen/Telefon im Handy-Kalender"); }
assert.strictEqual(L.extRecord(p.d, { today, test: false, id: "b9" }).ankunft, "18:00");
/* Zahlung prüfen: nur Direktbuchungen mit Status „Bestätigt“, Tag nach der Frist 9 Uhr, überfällig → heute */
{ const ZK = L.kalenderEintraege({ today, zahlTage: 7, cores: [{ id: "z1", p: "Privat", a: "2027-07-10", ab: "2027-07-12", erw: 2 }, { id: "z2", p: "Privat", a: "2027-07-20", ab: "2027-07-22", erw: 2 },
    { id: "z3", p: "Privat", a: "2027-07-25", ab: "2027-07-27", erw: 2 }, { id: "z4", p: "Airbnb", a: "2027-07-28", ab: "2027-07-30", erw: 2 }, { id: "z5", p: "Privat", a: "2026-12-12", ab: "2026-12-14", erw: 2 }],
    ext: { z1: { status: "bestaetigt", quelle: "homepage", gName: "Erika Muster" }, z2: { status: "bezahlt" }, z3: { status: "bestaetigt", zahlFrist: "2027-07-01" }, z4: { status: "bestaetigt" }, z5: { status: "bestaetigt" } } });
  const z = k => ZK.find(e => e.k === k);
  assert.strictEqual(z("z:z1").start, "2027-07-04T09:00:00"); assert(z("z:z1").titel.startsWith("💶 Zahlung prüfen: 2/AO") && z("z:z1").text.includes("03.07.2027") && !/Erika/.test(z("z:z1").titel + z("z:z1").text));
  assert(!z("z:z2") && !z("z:z4"), "bezahlt/Plattform: kein Termin"); assert.strictEqual(z("z:z3").start, "2027-07-02T09:00:00");
  assert.strictEqual(z("z:z5").start, today + "T09:00:00", "überfällig → heute");
  assert.strictEqual(L.kalenderEintraege({ today, cores: [{ id: "z1", p: "Privat", a: "2027-07-10", ab: "2027-07-12", erw: 2 }], ext: { z1: { status: "bestaetigt" } } }).find(e => e.k === "z:z1").start, "2027-07-04T09:00:00", "Standard 7 Tage"); }

assert(KE.find(e => e.k === "m:c3").zeit && /Erinnerungsmail|Keine E-Mail/.test(KE.find(e => e.k === "m:c3").text));
/* Erinnerungstermin auch für Plattform-Buchungen (Hinweis „über Airbnb erinnern“), nicht nach dem Abhaken, nicht für Anfragen */
const KM = L.kalenderEintraege({ today, cores: [{ id: "p1", p: "Airbnb", a: "2026-12-20", ab: "2026-12-22", erw: 2 }, { id: "p2", p: "Booking.com", a: "2026-12-08", ab: "2026-12-10", erw: 2 }], ext: { p1: {}, p2: {} } });
assert.strictEqual(KM.find(e => e.k === "m:p1").start, "2026-12-18T09:00:00"); assert(KM.find(e => e.k === "m:p1").text.includes("über Airbnb"));
assert.strictEqual(KM.find(e => e.k === "m:p2").start, "2026-12-07T09:00:00");      /* Anreise morgen: Termin heute */
assert(!L.kalenderEintraege({ today, cores: [{ id: "p1", p: "Airbnb", a: "2026-12-20", ab: "2026-12-22", erw: 2 }], ext: { p1: { meldeOk: true } } }).some(e => e.k === "m:p1"));

/* 10. Automatische Erinnerung an den Online-Check-in: nur Direktgäste mit E-Mail, genau 2 Tage vorher, nicht abgehakt, nur einmal */
const MF = L.meldeFaellig({ today, cores: [{ id: "d1", p: "Privat", a: "2026-12-09", ab: "2026-12-11" }, { id: "d2", p: "Privat", a: "2026-12-09", ab: "2026-12-11", storniert: true },
    { id: "a1", p: "Airbnb", a: "2026-12-09", ab: "2026-12-11" }, { id: "d6", p: "Privat", a: "2026-12-10", ab: "2026-12-12" }],
  ext: { d1: { status: "bestaetigt", gEmail: "Gast@Example.org", hpLang: "nl", gName: "Jan" }, d2: { status: "bestaetigt", gEmail: "a@b.de" }, a1: { status: "bestaetigt", gEmail: "a@b.de" },
    d3: { status: "anfrage", channel: "direkt", anreise: "2026-12-09", gEmail: "a@b.de" }, d4: { status: "bezahlt", channel: "direkt", anreise: "2026-12-09", gEmail: "a@b.de", meldeOk: true },
    d5: { status: "bezahlt", channel: "direkt", anreise: "2026-12-09", gEmail: "a@b.de", meldeErinnertAm: "2026-12-07" }, d6: { status: "bestaetigt", gEmail: "a@b.de" },
    d7: { status: "bezahlt", channel: "direkt", anreise: "2026-12-09", gEmail: "keine-mail" }, t1: { status: "bestaetigt", channel: "direkt", anreise: "2026-12-09", gEmail: "x@y.de", hpTest: true } } });
assert.deepStrictEqual(MF.map(x => x.id), ["d1", "t1"]); assert.strictEqual(MF[0].an, "gast@example.org");
const MM = L.mailMelde(MF[0].e, { checkin: "https://avs.example/x", objName: "Vulkaneifeloase", vName: "Patrick Morbach", a: MF[0].a });
assert(MM.subject.startsWith("Herinnering") && MM.text.includes("https://avs.example/x") && MM.text.includes("Beste Jan") && MM.text.includes("8 december 2026"));
assert(L.mailMelde({ lang: "de" }, { checkin: "L", a: "2026-12-09" }).text.includes("bis spätestens Dienstag, 8. Dezember 2026"));
{ const t = L.mailMelde({ lang: "de" }, { checkin: "L", a: "2026-12-09" }).text; assert(t.includes("digitale Gästekarte") && t.includes("gesetzlich vorgeschrieben")); }
assert(L.mailMelde({ hpLang: "fr" }, { checkin: "L", a: "2026-12-09" }).text.includes("carte d'hôte"));

const KA = L.kalenderEintraege({ today, cores: [{ id: "alt1", p: "Booking.com", a: "2026-01-02", ab: "2026-01-04" }], ext: {} });
assert.strictEqual(KA[0].titel, "?/AO Booking"); assert(!KA[0].text.includes("Meldeschein"));

/* 12. Gästedaten nach 12 Monaten löschen */
{ const R = L.bereinigung({ today: "2026-12-07",
    cores: [{ id: "k1", a: "2025-08-01", ab: "2025-08-05" }, { id: "k2", a: "2026-03-01", ab: "2026-03-04" }, { id: "k3", a: "2025-05-01", ab: "2025-05-03", p: "Booking.com" }],
    ext: { k1: { gName: "Erika Muster", gEmail: "e@m.de", gTel: "0170", gStrasse: "Weg 1", gLand: "NL", status: "abgeschlossen", notizen: "Über die Homepage gebucht.\nTelefon: 0170\nNachricht des Gastes: hallo", hpNachricht: "hallo" },
      k2: { gName: "Neu", gEmail: "n@m.de", status: "abgeschlossen" },
      k3: { gName: "Booking Gast", gEmail: "", gTel: "" , channel: "booking" },
      a1: { gName: "Frager", gEmail: "f@m.de", status: "storniert", abgelehnt: true, channel: "direkt", anreise: "2025-06-01", abreise: "2025-06-03", notizen: "x", gFirma: "ACME" },
      a2: { gName: "Gelöschte Anfrage", status: "storniert", abgelehnt: true, anreise: "2025-06-01", abreise: "2025-06-03", datenGeloescht: "2026-06-04" } },
    maillog: { k1: [{ am: "2025-07-01", an: "e@m.de", betreff: "Bestätigung" }], k2: [{ an: "n@m.de" }] } });
  const f = id => (R.aend.find(x => x.id === id) || {}).f;
  assert.deepStrictEqual(Object.keys(f("k1")).sort(), ["datenGeloescht", "gEmail", "gLand", "gStrasse", "gTel", "hpNachricht", "notizen"]);
  assert.strictEqual(f("k1").notizen, "Über die Homepage gebucht."); assert(!f("k1").gName, "Name echter Buchungen bleibt");
  assert(!f("k2") && !f("k3") && !f("a2"), "jünger als 12 Monate / nichts zu tun / schon bereinigt");
  assert.strictEqual(f("a1").gName, "Gelöschte Anfrage"); assert.strictEqual(f("a1").notizen, ""); assert.strictEqual(f("a1").gFirma, "");
  assert.deepStrictEqual(R.mail, [{ id: "k1", liste: [{ am: "2025-07-01", an: "", betreff: "Bestätigung" }] }]); }
/* 13. Gästebuch */
{ const ok = { code: "ab2c-d3ef", name: "Familie Jansen", text: "Wunderschöne Tage, danke!", ok: true, ms: 5000, lang: "nl" };
  assert.strictEqual(L.pruefeGb(ok).d.code, "AB2CD3EF"); assert.strictEqual(L.pruefeGb({ ...ok, ok: false }).err, "ok");
  assert.strictEqual(L.pruefeGb({ ...ok, name: "x" }).err, "name"); assert.strictEqual(L.pruefeGb({ ...ok, name: "www.spam.de" }).err, "name");
  assert.strictEqual(L.pruefeGb({ ...ok, text: "kurz" }).err, "text"); assert.strictEqual(L.pruefeGb({ ...ok, hp: "bot" }).err, "spam"); assert.strictEqual(L.pruefeGb({ ...ok, ms: 100 }).err, "spam");
  const ext = { b1: { gbCode: "AB2CD3EF", status: "abgeschlossen" }, b2: { gbCode: "TESTCODE", hpTest: true, status: "bestaetigt", anreise: "2026-11-20", abreise: "2026-11-23" },
    b3: { gbCode: "STORNO11", status: "storniert" } };
  const cores = [{ id: "b1", a: "2026-11-01", ab: "2026-11-05" }, { id: "b3", a: "2026-11-01", ab: "2026-11-05" }];
  assert.strictEqual(L.gbBuchung({ ext, cores, code: "AB2CD3EF", today: "2026-12-07" }).id, "b1");
  assert.strictEqual(L.gbBuchung({ ext, cores, code: "AB2CD3EF", today: "2026-10-30" }).err, "frueh");
  assert.strictEqual(L.gbBuchung({ ext, cores, code: "AB2CD3EF", today: "2027-03-10" }).err, "alt");
  assert.strictEqual(L.gbBuchung({ ext, cores, code: "TESTCODE", today: "2026-12-07", test: false }).err, "code", "Test-Code nur auf der Test-Website");
  assert.strictEqual(L.gbBuchung({ ext, cores, code: "TESTCODE", today: "2026-12-07", test: true }).id, "b2");
  assert.strictEqual(L.gbBuchung({ ext, cores, code: "STORNO11", today: "2026-12-07" }).err, "code");
  assert.strictEqual(L.gbBuchung({ ext: { b4: { gbCode: "KEINKERN" } }, cores, code: "KEINKERN", today: "2026-12-07" }).err, "code", "echte Buchung braucht den Kern");
  assert.strictEqual(L.gbBuchung({ ext: { b5: { gbCode: "BOOKING1", status: "abgeschlossen" } }, cores: [{ id: "b5", a: "2026-11-01", ab: "2026-11-05", p: "Booking.com" }], code: "BOOKING1", today: "2026-12-07" }).err, "code", "Booking/Airbnb nie");
  const pub = L.gbOeffentlich({ a: { name: "A", text: "x", status: "ok", monat: "2026-08" }, b: { name: "B", text: "y", status: "neu", monat: "2026-09" },
    c: { name: "C", text: "z", status: "ok", monat: "2026-10", antwort: "Danke!", bid: "geheim", lang: "de" }, d: { name: "D", text: "t", status: "ok", test: true, monat: "2026-11" } }, false);
  assert.deepStrictEqual(pub, [{ name: "C", text: "z", monat: "2026-10", antwort: "Danke!" }, { name: "A", text: "x", monat: "2026-08", antwort: "" }]);
  assert.strictEqual(L.gbOeffentlich({ d: { name: "D", text: "t", status: "ok", test: true } }, true).length, 1);
  assert(L.mailGbHost({ name: "A", text: "Hallo", lang: "nl" }, { appUrl: "https://app", label: "x" }).text.includes("https://app#gaestebuch")); }
/* Kalender-Abgleich Booking/Airbnb (iCal) */
{ const today = "2027-03-01";
  const cores = [{ id: "c1", a: "2027-03-10", ab: "2027-03-13", p: "Booking.com" }, { id: "c2", a: "2027-03-20", ab: "2027-03-22", p: "privat" },
    { id: "c3", a: "2027-04-01", ab: "2027-04-05", p: "Homepage", storniert: true }, { id: "c4", a: "2027-04-10", ab: "2027-04-12", p: "Airbnb" }];
  const ext = { c2: { channel: "direkt" }, h1: { channel: "direkt", status: "anfrage", anreise: "2027-05-01", abreise: "2027-05-04", created: "2027-02-28" },
    h2: { channel: "direkt", status: "bestaetigt", anreise: "2027-05-10", abreise: "2027-05-12" }, h3: { channel: "direkt", status: "bestaetigt", hpTest: true, anreise: "2027-06-01", abreise: "2027-06-03" },
    h4: { channel: "booking", status: "bestaetigt", anreise: "2027-06-10", abreise: "2027-06-12" } };
  const notes = [{ id: "n1", art: "blockiert", d: "2027-03-22", bis: "2027-03-24", t: "Urlaub" }, { id: "n2", art: "notiz", d: "2027-07-01", t: "Nürburgring" }];
  const ex = L.exportBelegt({ cores, notes, ext, today });
  assert.deepStrictEqual(ex, [["2027-03-20", "2027-03-25"], ["2027-05-10", "2027-05-12"]], "nur Privat/Homepage bestätigt + Sperren, zusammengelegt; keine Plattform, keine Anfrage, kein Test, keine Notiz");
  const ics = L.icsText(ex, new Date("2027-03-01T08:00:00Z"));
  assert(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n") && ics.includes("DTSTART;VALUE=DATE:20270320\r\nDTEND;VALUE=DATE:20270325"));
  assert(!/Urlaub|privat|Booking/i.test(ics), "keine Namen oder Texte im Export");
  const rueck = L.parseIcs(ics); assert.deepStrictEqual(rueck.map(e => [e.a, e.b]), ex);
  const bk = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270410\r\nDTEND;VALUE=DATE:20270412\r\nSUMMARY:CLOSED - Not\r\n  available\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20270501T140000Z\r\nSUMMARY:x\r\nEND:VEVENT\r\nEND:VCALENDAR";
  assert.deepStrictEqual(L.parseIcs(bk), [{ a: "2027-04-10", b: "2027-04-12", s: "CLOSED - Not available" }, { a: "2027-05-01", b: "2027-05-02", s: "x" }]);
  assert(L.importUrlOk("https://ical.booking.com/v1/export?t=abc") && L.importUrlOk("https://www.airbnb.de/calendar/ical/123.ics?s=x") && L.importUrlOk("https://www.airbnb.co.uk/calendar/ical/1.ics"));
  assert(!L.importUrlOk("http://ical.booking.com/x") && !L.importUrlOk("https://evil.com/booking.com") && !L.importUrlOk("https://booking.com.evil.de/x") && !L.importUrlOk("https://169.254.169.254/"));
  /* Echo: eigener Zeitraum der letzten 12 h zählt nicht als fremde Buchung */
  const now = new Date("2027-03-01T12:00:00Z");
  const hist = L.eigeneMerken({ "2027-08-01_2027-08-05": "2027-03-01T01:00:00.000Z", "2027-09-01_2027-09-03": "2027-02-28T20:00:00.000Z" }, ex, now);
  assert.deepStrictEqual(Object.keys(hist).sort(), ["2027-03-20_2027-03-25", "2027-05-10_2027-05-12", "2027-08-01_2027-08-05"], "älter als 12 h fällt raus");
  const ev = [{ a: "2027-03-22", b: "2027-03-25" }, { a: "2027-08-02", b: "2027-08-04" }, { a: "2027-04-10", b: "2027-04-12" }, { a: "2027-05-11", b: "2027-05-14" }];
  assert.deepStrictEqual(L.ohneEcho(ev, L.eigeneListe(hist)), [{ a: "2027-04-10", b: "2027-04-12" }, { a: "2027-05-11", b: "2027-05-14" }]);
  const doc = { booking: { evAm: "2027-03-01T11:00:00Z", ev: [{ a: "2027-04-10", b: "2027-04-12" }] }, airbnb: { evAm: "2027-02-25T11:00:00Z", ev: [{ a: "2027-06-01", b: "2027-06-02" }] } };
  assert.deepStrictEqual(L.plattformEreignisse(doc, now), [{ a: "2027-04-10", b: "2027-04-12", q: "booking" }], "Airbnb-Stand älter als 48 h zählt nicht");
  /* Angebot hält den Zeitraum bis angebotBis frei */
  { const ext = { x: { status: "angebot", channel: "direkt", anreise: "2027-03-01", abreise: "2027-03-05", angebotBis: "2027-02-03" } };
    assert.deepStrictEqual(L.exportBelegt({ cores: [], notes: [], ext, today: "2027-02-01" }), [["2027-03-01", "2027-03-05"]]);
    assert.deepStrictEqual(L.exportBelegt({ cores: [], notes: [], ext, today: "2027-02-04" }), [], "abgelaufenes Angebot sperrt nicht"); }
  /* Testereignisse: nur weit in der Zukunft, nur einfache Kennung */
  assert.deepStrictEqual(L.icsTestEv([{ a: "2028-03-05", b: "2028-03-06", u: "x1" }, { a: "2027-09-05", b: "2027-09-06", u: "x2" }, { a: "2028-03-05", b: "2028-03-06", u: "X!" }], "2027-03-01"), [{ a: "2028-03-05", b: "2028-03-06", uid: "test-x1" }]);
  assert(L.icsText([], new Date(), [{ a: "2028-03-05", b: "2028-03-06", uid: "test-x1" }]).includes("UID:test-x1@"));
  /* Airbnb: nur „Reserved“ ist eine Buchung; Booking: alles */
  assert(L.istBuchung("airbnb", { s: "Reserved" }) && !L.istBuchung("airbnb", { s: "Airbnb (Not available)" }) && L.istBuchung("booking", { s: "CLOSED - Not available" }));
  const doc2 = { airbnb: { evAm: "2027-03-01T11:00:00Z", ev: [{ a: "2027-05-28", b: "2027-05-30", s: "Reserved" }, { a: "2027-06-08", b: "2027-12-11", s: "Airbnb (Not available)" }] } };
  assert.deepStrictEqual(L.plattformEreignisse(doc2, now), [{ a: "2027-05-28", b: "2027-05-30", q: "airbnb" }], "Airbnb-Sperren sperren die Homepage nicht");
  /* Homepage: Plattform-Ereignis sperrt */
  const bel = L.belegt({ cores: [], notes: [], ext: {}, today, plat: [{ a: "2027-04-10", b: "2027-04-12" }] });
  assert(!L.frei(bel, "2027-04-11", "2027-04-13") && L.frei(bel, "2027-04-12", "2027-04-14")); }
console.log("Alle Tests bestanden.");

/* Posteingang info@ */
{ const ext = { a1: { gEmail: "Gast@Example.org", anreise: "2027-02-01", abreise: "2027-02-05" }, a2: { gEmail: "gast@example.org", anreise: "2026-05-01", abreise: "2026-05-04" } };
  const o = { eigen: "info@fewo-vulkaneifeloase.de", ext, today: "2026-12-21" };
  const e = L.postEintrag({ from: { value: [{ address: "GAST@example.org", name: "Max" }] }, subject: "AW: Hund", text: "Ja\n\nAm 21.12.2026 schrieb Vulkaneifeloase:\n> x", date: new Date("2026-12-21T10:00:00Z") }, o);
  assert.strictEqual(e.bid, "a1"); assert.strictEqual(e.von, "gast@example.org"); assert.strictEqual(L.ohneZitat(e.text).kurz, "Ja");
  assert.strictEqual(L.postEintrag({ from: { value: [{ address: "info@fewo-vulkaneifeloase.de" }] } }, o), null);   /* eigene Mails nicht übernehmen */
  assert.strictEqual(L.postEintrag({ from: { value: [{ address: "fremd@example.org" }] }, text: "Hallo" }, o).bid, "");
  assert.strictEqual(L.postZuordnen("gast@example.org", ext, "2027-03-01"), "a1");   /* nach beiden Aufenthalten: der letzte */
}
console.log("Posteingang-Tests bestanden.");
assert.strictEqual(L.ohneZitat("Ja bitte\n\nVulkaneifeloase <info@example.org> schrieb am Mo., 21. Dez.\n2026, 21:48:\n\n> Guten Tag").kurz, "Ja bitte");
console.log("Zitat-Test (Gmail) bestanden.");
{ /* nächtliche Sicherung: teilen, zusammensetzen, entpacken */
  const zlib = require("zlib"), crypto = require("crypto"), roh = JSON.stringify({ docs: { a: crypto.randomBytes(40000).toString("hex"), u: "Üdersdorf ✅" } }), gz = zlib.gzipSync(roh);
  const t = L.stuecke(gz, 9000); assert.ok(t.length > 3 && t.every(x => x.length <= 9000)); assert.strictEqual(zlib.gunzipSync(Buffer.concat(t)).toString(), roh);
  console.log("Sicherungs-Test bestanden.");
}
