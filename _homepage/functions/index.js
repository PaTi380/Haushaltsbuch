"use strict";
/* Server-Funktion der Homepage fewo-vulkaneifeloase.de
   Wege (über Firebase Hosting /api/… ):
     GET  /api/frei      belegte Zeiträume (nur Datumsangaben) + Preise aus den Verwaltungs-Einstellungen
     POST /api/anfrage   Buchung (art "buchen") oder unverbindliche Anfrage (art "frage") von der Homepage → Verwaltungsprogramm + E-Mails
     POST /api/kontakt   Kontaktformular → E-Mail an die Gastgeber
     POST /api/mappe     Gästemappe mit Zugangscode aus der Buchungsbestätigung
     GET  /api/gaestebuch  freigegebene Gästebuch-Einträge;  POST /api/gaestebuch  neuer Eintrag mit Code aus der Dankes-Mail (erst nach Freigabe sichtbar)
     POST /api/mail      E-Mail aus dem Verwaltungsprogramm über info@ (Login der Verwaltung)
     täglich 18 Uhr     Erinnerungsmail Online-Check-in an Direktgäste (2 Tage vor Anreise, nicht abgehakt), Gästedaten älter als 12 Monate löschen, Kalender-Abgleich
     GET  /api/kalender/<geheim>.ics  belegte Tage für Booking.com und Airbnb (iCal); stündlich + POST /api/plattformen: deren Kalender abrufen
     POST /api/post      Posteingang info@ jetzt abrufen (Login der Verwaltung); sonst alle 10 Minuten automatisch → Sammlung fewopost
     POST /api/kalender  Handy-Kalender (Google-Kalender, ID in den Verwaltungs-Einstellungen gcalId) auf den Stand des Verwaltungsprogramms bringen (Login der Verwaltung)
   Läuft als eigenes Konto fewo-functions (Datenbank, Postfach-Passwort, freigegebener Google-Kalender). */
const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");
const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");
const crypto = require("crypto");
const zlib = require("zlib");
const L = require("./lib");

admin.initializeApp();
const db = admin.firestore();
const PROJECT = "haushaltsbuch-b4f70";
const MAIL = "info@fewo-vulkaneifeloase.de";
const APP_URL = "https://pati380.github.io/Haushaltsbuch/fewo.html";
/* Auf der Test-Website gehen Mails an Gäste nur an diese Adressen */
const TEST_ERLAUBT = ["tillgroessges@googlemail.com", "tillgroessges@gmail.com", "patrickmorbach84@gmail.com", MAIL];
const TAGESLIMIT = { anfrage: 25, kontakt: 40, mappe: 300, mail: 150, gb: 30 };
/* Verwaltungsprogramm: nur diese Google-Konten dürfen über info@ senden (wie die Firestore-Regeln) */
const VERWALTUNG = ["tillgroessges@googlemail.com", "tillgroessges@gmail.com", "patrickmorbach84@gmail.com"];
const ORIGINS = ["https://pati380.github.io"];

/* ---------- Hilfen ---------- */
const hostOf = req => String(req.headers["x-forwarded-host"] || req.headers["x-fh-requested-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
const isTest = host => /(^|\.)fewo-vulkaneifeloase-test\.(web\.app|firebaseapp\.com)$/.test(host) || /^localhost(:\d+)?$/.test(host);
const ipOf = req => String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim();
const send = (res, code, obj, cache) => { res.set("Cache-Control", cache || "no-store"); res.set("X-Content-Type-Options", "nosniff"); res.status(code).json(obj); };

/* kurzzeitige Bremse je Internetadresse (pro laufender Instanz) */
const hits = new Map();
function zuViel(ip, art, max, minuten) {
  const k = art + "|" + ip, now = Date.now(), win = minuten * 60e3;
  const arr = (hits.get(k) || []).filter(t => now - t < win); arr.push(now); hits.set(k, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > max;
}
/* Tageslimit über alle Instanzen (gegen Missbrauch als Mail-Schleuder) */
async function tagesLimit(art) {
  const ref = db.doc("homepage/zaehler"), tag = L.heute();
  return db.runTransaction(async t => {
    const s = await t.get(ref); let d = s.exists ? s.data() : {};
    if (d.tag !== tag) d = { tag };
    d[art] = (d[art] || 0) + 1; t.set(ref, d);
    return d[art] > TAGESLIMIT[art];
  });
}

/* ---------- Postfach-Passwort aus dem Secret Manager (immer die neueste Version) ---------- */
let pwCache = null;
async function smtpPass() {
  if (pwCache && Date.now() - pwCache.t < 5 * 60e3) return pwCache.v;
  const tr = await fetch("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token", { headers: { "Metadata-Flavor": "Google" } });
  const { access_token } = await tr.json();
  const r = await fetch(`https://secretmanager.googleapis.com/v1/projects/${PROJECT}/secrets/IONOS_SMTP_PASS/versions/latest:access`, { headers: { Authorization: "Bearer " + access_token } });
  if (!r.ok) throw new Error("Secret Manager " + r.status);
  const j = await r.json();
  const v = Buffer.from(j.payload.data, "base64").toString("utf8").replace(/[\r\n]+$/, "");
  pwCache = { t: Date.now(), v }; return v;
}
async function mail(to, { subject, text, html, bcc, attachments }) {
  const pass = await smtpPass();
  if (!pass || pass === "PLATZHALTER") { logger.warn("Kein Postfach-Passwort hinterlegt – Mail nicht gesendet", { subject }); return false; }
  const tp = nodemailer.createTransport({ host: "smtp.ionos.de", port: 465, secure: true, auth: { user: MAIL, pass } });
  await tp.sendMail({ from: { name: "Vulkaneifeloase", address: MAIL }, replyTo: MAIL, to, bcc, subject: subject.replace(/[\r\n]+/g, " "), text, html: html || undefined, attachments });
  return true;
}
const mailSicher = async (to, m) => { try { return await mail(to, m); } catch (e) { logger.error("Mail fehlgeschlagen", { msg: e.message, subject: m.subject }); return false; } };
async function hostAdresse() {
  try { const s = await db.doc("fewoverwaltung/einstellungen").get(); const a = s.exists && s.data().hpMail; if (a && /@/.test(a)) return a; } catch (_) {}
  return MAIL;
}

/* ---------- Preise: kommen aus den Einstellungen des Verwaltungsprogramms (eine Quelle für beide) ---------- */
let preisCache = null;
async function preise() {
  if (preisCache && Date.now() - preisCache.t < 60e3) return preisCache.v;
  try { const s = await db.doc("fewoverwaltung/einstellungen").get(); preisCache = { t: Date.now(), v: L.preiseAus(s.exists ? s.data() : {}) }; }
  catch (e) { logger.warn("Einstellungen nicht lesbar – Standardpreise", { msg: e.message }); return (preisCache && preisCache.v) || L.P; }
  return preisCache.v;
}

/* ---------- Belegung ---------- */
let belCache = null;
async function belegung(test, frisch) {
  const key = test ? "t" : "l";
  if (!frisch && belCache && belCache[key] && Date.now() - belCache[key].t < 60e3) return belCache[key].v;
  const today = L.heute(), y = +today.slice(0, 4);
  const [snaps, kal, bu, pk] = await Promise.all([
    db.getAll(...[y - 1, y, y + 1, y + 2].map(x => db.doc("fewo/" + x))),
    db.doc("fewoverwaltung/kalender").get(), db.doc("fewoverwaltung/buchungen").get(), db.doc("fewoverwaltung/plattformKalender").get()]);
  const cores = snaps.flatMap(s => (s.exists && s.data().b) || []);
  const kd = kal.exists ? kal.data() : {};
  const notes = kd.m ? Object.values(kd.m) : (kd.n || []);
  const pd = pk.exists ? pk.data() : {};
  const plat = L.ohneEcho(L.plattformEreignisse(pd), L.eigeneListe(pd.eigene));
  const v = L.belegt({ cores, notes, ext: (bu.exists && bu.data().m) || {}, today, test, plat });
  belCache = Object.assign(belCache || {}, { [key]: { t: Date.now(), v } });
  return v;
}

/* Eingangsbuch (22.12.2026): jede Buchungsanfrage und Kontaktnachricht mit Kennung und Zeit, ohne Namen und Adressen.
   Die Verwaltung vergleicht es mit ihren Buchungen/Nachrichten und meldet, wenn etwas fehlt. */
async function eingangsbuch(id, e) { await db.doc("homepage/eingang").set({ m: { [id]: { am: new Date().toISOString(), ...e, test: !!e.test } } }, { merge: true }); }

/* ---------- Wege ---------- */
async function frei(req, res, test) {
  const [v, Q] = await Promise.all([belegung(test), preise()]);
  send(res, 200, { stand: new Date().toISOString(), heute: L.heute(), minN: L.P.minN, minVor: L.P.minVor, vorlauf: L.P.vorlauf, belegt: v, preise: L.preiseOeffentlich(Q) }, "public, max-age=60, s-maxage=60");
}

async function anfrage(req, res, test) {
  if (zuViel(ipOf(req), "anfrage", 4, 30)) return send(res, 429, { ok: false, err: "limit" });
  const today = L.heute();
  const p = L.pruefeAnfrage(req.body, today, await preise());
  if (!p.ok) { if (p.err === "spam") return send(res, 200, { ok: true }); return send(res, p.err === "preis" ? 409 : 400, p); }
  const d = p.d;
  if (await tagesLimit("anfrage")) return send(res, 429, { ok: false, err: "limit" });
  await plattformFrisch(2, 8000);                       /* gerade erst bei Booking/Airbnb gebucht? */
  if (!L.frei(await belegung(test, true), d.a, d.b)) return send(res, 409, { ok: false, err: "belegt" });
  const id = L.newId();
  const ref = db.doc("fewoverwaltung/buchungen");
  /* bucht jemand zahlungspflichtig, der vorher unverbindlich angefragt hat, ist die alte Anfrage erledigt */
  let vorher = [];
  if (!d.vb) { try { const bu = await ref.get(); vorher = L.offeneFragen((bu.exists && bu.data().m) || {}, d.email, test); } catch (e) { logger.warn("Alte Anfragen nicht lesbar", e); } }
  const rec = L.extRecord(d, { today, test, id, vorher });
  const FP = (...k) => new admin.firestore.FieldPath("m", ...k);
  const extra = vorher.flatMap(o => [FP(o, "status"), "storniert", FP(o, "abgelehnt"), true, FP(o, "abgelehntAm"), today, FP(o, "erledigtDurch"), id]);
  await eingangsbuch(id, { art: "anfrage", a: d.a, b: d.b, test });   /* zuerst ins Eingangsbuch: fehlt die Buchung später, schlägt die Verwaltung Alarm */
  try { await ref.update(FP(id), rec, ...extra); } catch (e) { if (e.code === 5) await ref.set({ m: { [id]: rec } }, { merge: true }); else throw e; }
  belCache = null;
  logger.info(d.vb ? "Neue unverbindliche Anfrage" : "Neue Buchung", { id, test, a: d.a, b: d.b, vorher });
  const host = await mailSicher(await hostAdresse(), L.mailHost(d, { test, id, appUrl: APP_URL, vorher }));
  const gastErlaubt = !test || TEST_ERLAUBT.includes(d.email);
  const gast = gastErlaubt ? await mailSicher(d.email, L.mailGast(d, test)) : false;
  if (!test && !d.vb) await kalenderSyncKurz();          /* zahlungspflichtige Anfrage gleich als „Anfrage: …“ in den Handy-Kalender */
  send(res, 200, { ok: true, id, total: d.q.total, frei: d.q.frei, mail: gast, hostMail: host, testOhneMail: test && !gastErlaubt });
}

async function kontakt(req, res, test) {
  if (zuViel(ipOf(req), "kontakt", 5, 30)) return send(res, 429, { ok: false, err: "limit" });
  const p = L.pruefeKontakt(req.body);
  if (!p.ok) { if (p.err === "spam") return send(res, 200, { ok: true }); return send(res, 400, p); }
  if (await tagesLimit("kontakt")) return send(res, 429, { ok: false, err: "limit" });
  let gespeichert = false;                                   /* erst speichern, dann mailen – eins von beiden reicht, damit nichts verloren geht */
  try {                                                      /* im Verwaltungsprogramm unter „Nachrichten“ */
    const kid = "k_" + L.newId();
    await eingangsbuch(kid, { art: "kontakt", test });
    const bu = await db.doc("fewoverwaltung/buchungen").get();
    await db.collection(POST_COL).doc(kid).set({ art: "kontakt", am: new Date().toISOString(), von: p.d.email, name: p.d.name, antwortAn: p.d.email,
      betreff: (test ? "TEST – " : "") + "Kontaktformular der Homepage", text: p.d.msg, anh: [], lang: p.d.lang, gelesen: false,
      bid: L.postZuordnen(p.d.email, (bu.exists && bu.data().m) || {}, L.heute()), ...(test ? { test: true } : {}) });
    gespeichert = true;
  } catch (e) { logger.error("Kontakt nicht im Posteingang gespeichert", { msg: e.message }); }
  const ok = await mailSicher(await hostAdresse(), L.mailKontakt(p.d, test, APP_URL));
  if (!ok && !gespeichert) return send(res, 503, { ok: false, err: "mail" });
  send(res, 200, { ok: true });
}

/* Gästebuch: GET = freigegebene Einträge, POST = neuer Eintrag mit Code aus der Dankes-Mail (erst nach Freigabe sichtbar) */
let gbCache = { t: 0, test: null, v: null };
async function gaestebuchListe(req, res, test) {
  if (!gbCache.v || gbCache.test !== test || Date.now() - gbCache.t > 60e3) {
    const s = await db.doc("fewoverwaltung/gaestebuch").get();
    gbCache = { t: Date.now(), test, v: L.gbOeffentlich((s.exists && s.data().m) || {}, test) };
  }
  send(res, 200, { ok: true, e: gbCache.v }, "public, max-age=60");
}
async function gaestebuchNeu(req, res, test) {
  if (zuViel(ipOf(req), "gb", 6, 30)) return send(res, 429, { ok: false, err: "limit" });
  const p = L.pruefeGb(req.body);
  if (!p.ok) { if (p.err === "spam") return send(res, 200, { ok: true }); return send(res, 400, p); }
  if (await tagesLimit("gb")) return send(res, 429, { ok: false, err: "limit" });
  const today = L.heute(), y = +today.slice(0, 4);
  const [snaps, bu, gb] = await Promise.all([db.getAll(...[y - 1, y].map(x => db.doc("fewo/" + x))), db.doc("fewoverwaltung/buchungen").get(), db.doc("fewoverwaltung/gaestebuch").get()]);
  const b = L.gbBuchung({ ext: (bu.exists && bu.data().m) || {}, cores: snaps.flatMap(x => (x.exists && x.data().b) || []), code: p.d.code, today, test });
  if (b.err) return send(res, 404, { ok: false, err: b.err });
  const alle = (gb.exists && gb.data().m) || {};
  if (Object.values(alle).some(x => x && x.bid === b.id)) return send(res, 409, { ok: false, err: "doppelt" });
  const id = L.newId(), eintrag = { bid: b.id, name: p.d.name, text: p.d.text, lang: p.d.lang, am: new Date().toISOString(), monat: b.a.slice(0, 7), status: "neu", ...(b.e.hpTest ? { test: true } : {}) };
  await db.doc("fewoverwaltung/gaestebuch").set({ m: { [id]: eintrag } }, { merge: true });
  await mailSicher(await hostAdresse(), L.mailGbHost(eintrag, { test: !!b.e.hpTest, appUrl: APP_URL, label: `${b.a} bis ${b.ab}` }));
  send(res, 200, { ok: true });
}

async function mappe(req, res, test) {
  if (zuViel(ipOf(req), "mappe", 12, 10)) return send(res, 429, { ok: false, err: "limit" });
  const code = L.normCode(req.body && req.body.code);
  if (code.length < 6) return send(res, 400, { ok: false, err: "code" });
  if (await tagesLimit("mappe")) return send(res, 429, { ok: false, err: "limit" });
  const today = L.heute();
  let info = null;
  {
    const bu = await db.doc("fewoverwaltung/buchungen").get();
    const m = (bu.exists && bu.data().m) || {};
    const hit = Object.entries(m).find(([, e]) => e && e.mappeCode && L.normCode(e.mappeCode) === code);
    if (hit) {
      const [id, e] = hit;
      let ok = L.validIso(e.anreise) && L.validIso(e.abreise) && today <= L.add(e.abreise, 1);
      const bestaetigt = ["bestaetigt", "bezahlt", "abgeschlossen"].includes(e.status || "bestaetigt");
      if (ok && e.hpTest) ok = test && bestaetigt;         /* Test-Buchungen nur auf der Test-Website */
      else if (ok) {                                       /* echte Buchung: muss bestätigt im Haushaltsbuch stehen */
        const y0 = +e.anreise.slice(0, 4), ys = [y0 - 1, y0, y0 + 1].map(String);
        const snaps = await db.getAll(...ys.map(y => db.doc("fewo/" + y)));
        const core = snaps.flatMap(s => (s.exists && s.data().b) || []).find(c => c.id === id);
        ok = !!core && !core.storniert && !core.stoBez && bestaetigt;
        if (core) { e.anreise = core.a; e.abreise = core.ab; }
      }
      if (ok) info = { anreise: e.anreise, abreise: e.abreise, name: (e.gName || "").replace(/^TEST – /, "") };
    }
  }
  if (!info) return send(res, 404, { ok: false, err: "code" });
  const s = await db.doc("homepage/gaestemappe").get();
  const g = s.exists ? s.data() : {};
  let mpx = null; try { mpx = JSON.parse(g.json); } catch (_) {}
  if (!mpx) return send(res, 503, { ok: false, err: "leer" });
  send(res, 200, { ok: true, mpx, pin: L.pinNach(g.pinRegel, info.anreise), anreise: info.anreise, abreise: info.abreise, name: info.name });
}

/* Antwortfeld im Verwaltungsprogramm: Mail an Gäste über info@, nur mit Anmeldung der Gastgeber */
async function mailVerwaltung(req, res) {
  const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization || ""));
  let u = null; if (m) { try { u = await admin.auth().verifyIdToken(m[1]); } catch (_) {} }
  if (!u || !u.email_verified || !VERWALTUNG.includes(String(u.email || "").toLowerCase())) return send(res, 401, { ok: false, err: "login" });
  if (zuViel(u.uid, "mail", 40, 60)) return send(res, 429, { ok: false, err: "limit" });
  const p = L.pruefeMail(req.body); if (!p.ok) return send(res, 400, p);
  if (await tagesLimit("mail")) return send(res, 429, { ok: false, err: "limit" });
  const d = p.d;
  let ok;
  try { ok = await mail(d.an, { subject: d.betreff, text: d.text, html: d.html, bcc: d.kopie ? await hostAdresse() : undefined, attachments: d.anh }); }
  catch (e) { logger.error("Mail aus der Verwaltung fehlgeschlagen", { msg: e.message }); return send(res, 502, { ok: false, err: "smtp", msg: String(e.message || "").slice(0, 200) }); }
  if (!ok) return send(res, 503, { ok: false, err: "nopass" });
  const eintrag = { am: new Date().toISOString(), an: d.an, betreff: d.betreff, von: u.email, anh: d.anh.length, kopie: d.kopie, html: !!d.html };
  await db.doc("fewoverwaltung/maillog").set({ m: { [d.buchung]: admin.firestore.FieldValue.arrayUnion(eintrag) } }, { merge: true });
  logger.info("Mail aus der Verwaltung", { buchung: d.buchung, anh: d.anh.length });
  send(res, 200, { ok: true, am: eintrag.am });
}

/* ---------- Handy-Kalender: Google-Kalender „Ferienwohnung“, den Till/Patrick für das Laufzeitkonto freigegeben haben ----------
   Das Verwaltungsprogramm ist die einzige Quelle: der Kalender wird auf dessen Stand gebracht (neu / ändern / löschen).
   Nur Einträge mit der Markierung veo=1 werden angefasst – eigene Einträge im selben Kalender bleiben stehen. */
const GCAL = "https://www.googleapis.com/calendar/v3";
async function gcalToken() {
  const r = await fetch("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token?scopes=" +
    encodeURIComponent("https://www.googleapis.com/auth/calendar"), { headers: { "Metadata-Flavor": "Google" } });
  if (!r.ok) throw new Error("Token " + r.status);
  return (await r.json()).access_token;
}
class KalFehler extends Error { constructor(err, msg) { super(msg); this.err = err; } }
async function gcal(tok, method, url, body) {
  for (let versuch = 0; ; versuch++) {
    const r = await fetch(url, { method, headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (r.ok || (method === "DELETE" && (r.status === 404 || r.status === 410))) return r.status === 204 || method === "DELETE" ? null : r.json();
    const t = await r.text();
    if ((r.status === 429 || r.status >= 500 || /rateLimitExceeded/.test(t)) && versuch < 3) { await new Promise(s => setTimeout(s, 800 * (versuch + 1))); continue; }
    if (r.status === 404) throw new KalFehler("kalender", "Kalender nicht gefunden oder nicht freigegeben");
    if (/accessNotConfigured|SERVICE_DISABLED|has not been used/.test(t)) throw new KalFehler("api", "Google-Kalender-Schnittstelle ist im Projekt nicht eingeschaltet");
    if (/ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient authentication scopes/i.test(t)) throw new KalFehler("scope", "Server-Konto hat keine Kalender-Berechtigung (Scope)");
    if (r.status === 403) throw new KalFehler("rechte", "Kalender ist nicht mit „Änderungen an Terminen vornehmen“ freigegeben");
    throw new KalFehler("google", `Google ${r.status}: ${t.slice(0, 200)}`);
  }
}
async function kalenderSyncJetzt() {
  const [st, alt] = await Promise.all([db.doc("fewoverwaltung/einstellungen").get(), db.doc("homepage/kalender").get()]);
  /* Kalender-ID aus den Einstellungen; fehlt sie (ein Gerät mit altem Stand hat die Einstellungen überschrieben), gilt die zuletzt benutzte */
  const cal = String((st.exists && st.data().gcalId) || (alt.exists && alt.data().cal) || "").trim();
  if (!cal) return { ok: false, err: "keinkalender" };
  const today = L.heute(), y = +today.slice(0, 4);
  const [snaps, kal, bu] = await Promise.all([
    db.getAll(...[y - 1, y, y + 1, y + 2].map(x => db.doc("fewo/" + x))),
    db.doc("fewoverwaltung/kalender").get(), db.doc("fewoverwaltung/buchungen").get()]);
  const kd = kal.exists ? kal.data() : {};
  const soll = L.kalenderEintraege({ cores: snaps.flatMap(s => (s.exists && s.data().b) || []), ext: (bu.exists && bu.data().m) || {},
    notes: kd.m ? Object.values(kd.m) : (kd.n || []), today, appUrl: APP_URL, zahlTage: st.exists ? st.data().zahlTage : undefined });
  const tok = await gcalToken(), base = `${GCAL}/calendars/${encodeURIComponent(cal)}/events`;
  const ist = []; let page = "";
  do {
    const j = await gcal(tok, "GET", `${base}?privateExtendedProperty=${encodeURIComponent("veo=1")}&maxResults=2500&showDeleted=false${page ? "&pageToken=" + encodeURIComponent(page) : ""}`);
    ist.push(...(j.items || [])); page = j.nextPageToken || "";
  } while (page);
  const map = new Map(), weg = [];
  for (const ev of ist) { const k = ev.extendedProperties && ev.extendedProperties.private && ev.extendedProperties.private.k; if (!k || map.has(k)) weg.push(ev.id); else map.set(k, ev); }
  /* Fingerabdruck je Eintrag: nur wenn er sich ändert, wird der Termin geändert */
  const sig = e => crypto.createHash("sha1").update(JSON.stringify([e.titel, e.text, e.start, e.ende])).digest("hex").slice(0, 16);
  const zeit = (e, x) => e.zeit ? { dateTime: x, timeZone: "Europe/Berlin" } : { date: x };
  const body = e => ({ summary: e.titel, description: e.text, start: zeit(e, e.start), end: zeit(e, e.ende), extendedProperties: { private: { veo: "1", k: e.k, s: sig(e) } } });
  let neu = 0, geaendert = 0, geloescht = 0;
  for (const e of soll) {
    const ev = map.get(e.k); map.delete(e.k);
    if (!ev) { await gcal(tok, "POST", base, body(e)); neu++; }
    else if (((ev.extendedProperties || {}).private || {}).s !== sig(e) || ev.summary !== e.titel) {
      await gcal(tok, "PATCH", `${base}/${encodeURIComponent(ev.id)}`, body(e)); geaendert++;
    }
  }
  for (const ev of map.values()) weg.push(ev.id);
  for (const id of weg) { await gcal(tok, "DELETE", `${base}/${encodeURIComponent(id)}`); geloescht++; }
  return { ok: true, neu, geaendert, geloescht, gesamt: soll.length, cal };
}
/* immer nur ein Abgleich gleichzeitig je Instanz; wer während eines Laufs kommt, bekommt den nächsten Lauf */
let kalLauf = null, kalNoch = null;
function kalenderSync() {
  if (kalLauf) { if (!kalNoch) kalNoch = kalLauf.catch(() => {}).then(() => { kalNoch = null; return kalenderSync(); }); return kalNoch; }
  kalLauf = (async () => {
    let r; try { r = await kalenderSyncJetzt(); } catch (e) { r = { ok: false, err: e.err || "server", msg: String(e.message || "").slice(0, 300) }; }
    const stat = { stand: new Date().toISOString(), ok: !!r.ok, err: r.err || null, msg: r.msg || null, neu: r.neu ?? null, geaendert: r.geaendert ?? null, geloescht: r.geloescht ?? null, gesamt: r.gesamt ?? null };
    if (r.cal) stat.cal = r.cal;                                      /* zuletzt erfolgreich benutzte Kalender-ID bleibt erhalten */
    try { await db.doc("homepage/kalender").set(stat, { merge: true }); } catch (_) {}
    if (!r.ok && r.err !== "keinkalender") logger.warn("Handy-Kalender nicht abgeglichen", r); else if (r.ok) logger.info("Handy-Kalender abgeglichen", r);
    return r;
  })().finally(() => { kalLauf = null; });
  return kalLauf;
}
/* nach einer neuen Homepage-Anfrage: kurz warten lassen, aber nie die Antwort an den Gast aufhalten */
const kalenderSyncKurz = () => Promise.race([kalenderSync().catch(() => {}), new Promise(s => setTimeout(s, 8000))]);
async function kalenderVerwaltung(req, res) {
  const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization || ""));
  let u = null; if (m) { try { u = await admin.auth().verifyIdToken(m[1]); } catch (_) {} }
  if (!u || !u.email_verified || !VERWALTUNG.includes(String(u.email || "").toLowerCase())) return send(res, 401, { ok: false, err: "login" });
  if (zuViel(u.uid, "kalender", 30, 60)) return send(res, 429, { ok: false, err: "limit" });
  const r = await kalenderSync();
  send(res, r.ok ? 200 : (r.err === "keinkalender" ? 200 : 502), r);
}

/* ---------- Erinnerung an den Online-Check-in (täglich 18 Uhr) ---------- */
async function meldeErinnerungen() {
  const st = await db.doc("fewoverwaltung/einstellungen").get(), s = st.exists ? st.data() : {};
  if (s.meldeErinnerung === false) return { ok: true, aus: true };
  const checkin = String(s.checkinLink || "").trim();
  if (!/^https:\/\//.test(checkin)) { logger.warn("Kein Link zum Online-Check-in in den Einstellungen"); return { ok: false, err: "link" }; }
  const today = L.heute(), y = +today.slice(0, 4);
  const [snaps, bu] = await Promise.all([db.getAll(...[y - 1, y, y + 1].map(x => db.doc("fewo/" + x))), db.doc("fewoverwaltung/buchungen").get()]);
  const faellig = L.meldeFaellig({ cores: snaps.flatMap(x => (x.exists && x.data().b) || []), ext: (bu.exists && bu.data().m) || {}, today });
  let gesendet = 0;
  for (const f of faellig) {
    if (f.e.hpTest && !TEST_ERLAUBT.includes(f.an)) continue;           /* Test-Buchungen nur an die eigenen Adressen */
    const m = L.mailMelde(f.e, { checkin, objName: s.objName || "Vulkaneifeloase", vName: s.vName || "", a: f.a, test: !!f.e.hpTest });
    if (!(await mailSicher(f.an, m))) continue;
    gesendet++;
    await db.doc("fewoverwaltung/buchungen").update(new admin.firestore.FieldPath("m", f.id, "meldeErinnertAm"), today);
    await db.doc("fewoverwaltung/maillog").set({ m: { [f.id]: admin.firestore.FieldValue.arrayUnion({ am: new Date().toISOString(), an: f.an, betreff: m.subject, von: "automatisch (Erinnerung Online-Check-in)", anh: 0, kopie: false }) } }, { merge: true });
  }
  logger.info("Erinnerungen Online-Check-in", { faellig: faellig.length, gesendet });
  return { ok: true, faellig: faellig.length, gesendet };
}
/* Gästedaten älter als 12 Monate löschen (täglich 18 Uhr), Regeln in L.bereinigung */
async function datenBereinigen() {
  const today = L.heute(), y = +today.slice(0, 4);
  const [snaps, bu, ml] = await Promise.all([db.getAll(...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => db.doc("fewo/" + (y - 7 + i)))),
    db.doc("fewoverwaltung/buchungen").get(), db.doc("fewoverwaltung/maillog").get()]);
  const { aend, mail } = L.bereinigung({ cores: snaps.flatMap(x => (x.exists && x.data().b) || []), ext: (bu.exists && bu.data().m) || {},
    maillog: (ml.exists && ml.data().m) || {}, today });
  const FP = admin.firestore.FieldPath;
  for (const { id, f } of aend) {
    const args = []; for (const [k, v] of Object.entries(f)) args.push(new FP("m", id, k), v);
    await db.doc("fewoverwaltung/buchungen").update(...args);
  }
  for (const { id, liste } of mail) await db.doc("fewoverwaltung/maillog").update(new FP("m", id), liste);
  logger.info("Gästedaten bereinigt", { buchungen: aend.length, mailverlauf: mail.length });
  return { ok: true, buchungen: aend.length };
}
/* ---------- Posteingang info@ (IMAP bei IONOS) → Sammlung fewopost (Tills Wunsch 21.12.2026) ----------
   Liest nur (BODY.PEEK – Mails bleiben im Postfach ungelesen), merkt sich die letzte UID in homepage/posteingang.
   Beim ersten Abruf die Mails der letzten 60 Tage. Eigene Mails (von info@) werden nicht übernommen. */
const POST_COL = "fewopost", POST_DOC = "homepage/posteingang";
let postLauf = null;
function postAbruf() { if (!postLauf) postLauf = postAbrufJetzt().finally(() => { postLauf = null; }); return postLauf; }
async function postAbrufJetzt() {
  const ref = db.doc(POST_DOC), now = new Date().toISOString();
  const pass = await smtpPass();
  if (!pass || pass === "PLATZHALTER") { await ref.set({ stand: now, ok: false, err: "nopass" }, { merge: true }); return { ok: false, err: "nopass" }; }
  const cur = (await ref.get()).data() || {};
  const client = new ImapFlow({ host: "imap.ionos.de", port: 993, secure: true, auth: { user: MAIL, pass }, logger: false, socketTimeout: 60000 });
  /* Eingang und Spam-Ordner (22.12.2026): Gäste-Antworten können im Spam landen – die IONOS-Weiterleitung ins private Postfach läuft trotzdem.
     Aus dem Spam nur übernehmen, wer ein Gast ist oder auf eine unserer Mails antwortet (L.postBekannt), sonst käme die ganze Werbung mit. */
  const ordnerSt = { ...(cur.ordner || {}) }; if (cur.uidValidity && !ordnerSt.INBOX) ordnerSt.INBOX = { uv: cur.uidValidity, last: cur.lastUid || 0 };
  let neu = 0, gesamt = 0, spamNeu = 0, boxNamen = []; const info = [];
  try {
    await client.connect();
    const boxen = await client.list(); boxNamen = boxen.map(b => b.path).slice(0, 30);
    const istSpam = b => b.specialUse === "\\Junk" || /(^|[./])(spam|junk|unerw)/i.test(b.path);
    const ordner = [{ path: "INBOX", spam: false }, ...boxen.filter(b => b.path.toUpperCase() !== "INBOX" && istSpam(b)).slice(0, 3).map(b => ({ path: b.path, spam: true }))];
    let ctx = null;
    const kontext = async () => { if (ctx) return ctx;
      const [bu, ml, po] = await Promise.all([db.doc("fewoverwaltung/buchungen").get(), db.doc("fewoverwaltung/maillog").get(), db.collection(POST_COL).orderBy("am", "desc").limit(200).get()]);
      const ext = (bu.exists && bu.data().m) || {}, bekannt = new Set(), ids = new Set(), dazu = x => { const y = String(x || "").trim().toLowerCase(); if (y) bekannt.add(y); };
      Object.values(ext).forEach(v => dazu(v && v.gEmail)); Object.values((ml.exists && ml.data().m) || {}).forEach(l => (l || []).forEach(v => dazu(v.an)));
      po.docs.forEach(d => { const v = d.data(); dazu(v.von); dazu(v.antwortAn); if (v.msgId) ids.add(v.msgId); });
      return ctx = { ext, bekannt, ids, today: L.heute() }; };
    for (const o of ordner) {
      const lock = await client.getMailboxLock(o.path);
      try {
        const uv = String(client.mailbox.uidValidity), alt = ordnerSt[o.path] || {}, anz = client.mailbox.exists || 0; let last = alt.uv === uv ? (alt.last || 0) : 0;
        if (!o.spam) gesamt = anz;
        const z = { name: o.path, n: anz, spam: o.spam, letzte: [] }; info.push(z);   /* letzte: nur Zeit und Art, keine Adressen – zur Fehlersuche */
        if (anz) for await (const m of client.fetch(`${Math.max(1, anz - 7)}:*`, { uid: true, envelope: true, internalDate: true })) {
          const f = (((m.envelope || {}).from || [])[0] || {}).address; z.letzte.push({ uid: m.uid, am: m.internalDate ? new Date(m.internalDate).toISOString() : "", eigene: String(f || "").toLowerCase() === MAIL }); }
        let uids = !anz ? [] : last ? await client.search({ uid: `${last + 1}:*` }, { uid: true }) : await client.search({ since: new Date(Date.now() - 60 * 864e5) }, { uid: true });
        uids = (uids || []).filter(u => u > last).sort((x, y) => x - y).slice(0, 200);
        if (uids.length) {
          const c = await kontext();
          for await (const msg of client.fetch(uids.join(","), { uid: true, source: true, internalDate: true, size: true }, { uid: true })) {
            last = Math.max(last, msg.uid);
            if (!msg.source || msg.source.length > 25e6) continue;
            let p; try { p = await simpleParser(msg.source, { skipImageLinks: true }); } catch (e) { logger.warn("Mail nicht lesbar", { uid: msg.uid, msg: e.message }); continue; }
            const e = L.postEintrag(p, { eigen: MAIL, ext: c.ext, today: c.today, am: msg.internalDate ? new Date(msg.internalDate).toISOString() : now });
            if (!e) continue;
            const fremd = o.spam && !L.postBekannt(p, e, c.bekannt, MAIL);   /* unbekannter Absender im Spam: trotzdem übernehmen, in der Verwaltung unter „Spam-Verdacht“ */
            if (e.msgId && c.ids.has(e.msgId)) continue;                 /* vom Spam in den Eingang verschoben → nicht doppelt */
            if (e.msgId) c.ids.add(e.msgId);
            await db.collection(POST_COL).doc(`${o.spam ? "s" : "m"}_${uv}_${msg.uid}`).set({ ...e, uid: msg.uid, abgerufen: now, ...(o.spam ? { spam: true } : {}), ...(fremd ? { verdacht: true } : {}) }, { merge: true });
            neu++; if (o.spam) spamNeu++;
          }
        }
        ordnerSt[o.path] = { uv, last };
      } finally { lock.release(); }
    }
    await client.logout().catch(() => {});
  } catch (e) {
    try { client.close(); } catch (_) {}
    logger.warn("Posteingang nicht abrufbar", { msg: e.message, code: e.code });
    const err = e.authenticationFailed ? "login" : (e.code || "netz");
    await ref.set({ stand: now, ok: false, err: String(err) }, { merge: true });
    return { ok: false, err: String(err) };
  }
  await ref.set({ stand: now, ok: true, err: null, ordner: ordnerSt, info, alleOrdner: boxNamen, neu, imPostfach: gesamt }, { merge: true });
  if (neu) logger.info("Posteingang", { neu, spamNeu });
  return { ok: true, neu, spamNeu, imPostfach: gesamt };
}
async function postVerwaltung(req, res) {
  const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization || ""));
  let u = null; if (m) { try { u = await admin.auth().verifyIdToken(m[1]); } catch (_) {} }
  if (!u || !u.email_verified || !VERWALTUNG.includes(String(u.email || "").toLowerCase())) return send(res, 401, { ok: false, err: "login" });
  if (zuViel(u.uid, "post", 30, 60)) return send(res, 429, { ok: false, err: "limit" });
  send(res, 200, await postAbruf());
}
/* Nachrichten älter als 12 Monate löschen (täglich, wie die übrigen Gästedaten) */
async function postBereinigen() {
  const grenze = new Date(Date.now() - L.POST_TAGE * 864e5).toISOString();
  const alt = await db.collection(POST_COL).where("am", "<", grenze).limit(400).get();
  const batch = db.batch(); alt.docs.forEach(d => batch.delete(d.ref)); if (alt.size) await batch.commit();
  return alt.size;
}

/* ---------- Kalender-Abgleich mit Booking.com und Airbnb (iCal) ----------
   GET  /api/kalender/<geheim>.ics   belegte Tage für Booking und Airbnb (Adresse in den Verwaltungs-Einstellungen icalToken)
   stündlich + POST /api/plattformen  Export-Kalender von Booking/Airbnb abrufen → fewoverwaltung/plattformKalender
   (graue Blöcke und Storno-Hinweise im Verwaltungsprogramm, Sperre auf der Homepage) */
const PLAT_DOC = "fewoverwaltung/plattformKalender";
async function verwaltungsDaten() {
  const today = L.heute(), y = +today.slice(0, 4);
  const [snaps, kal, bu] = await Promise.all([
    db.getAll(...[y - 1, y, y + 1, y + 2].map(x => db.doc("fewo/" + x))),
    db.doc("fewoverwaltung/kalender").get(), db.doc("fewoverwaltung/buchungen").get()]);
  const kd = kal.exists ? kal.data() : {};
  return { today, cores: snaps.flatMap(s => (s.exists && s.data().b) || []), notes: kd.m ? Object.values(kd.m) : (kd.n || []), ext: (bu.exists && bu.data().m) || {} };
}
let icsTokCache = null;
async function icsToken() {
  if (icsTokCache && Date.now() - icsTokCache.t < 60e3) return icsTokCache.v;
  const s = await db.doc("fewoverwaltung/einstellungen").get();
  icsTokCache = { t: Date.now(), v: String((s.exists && s.data().icalToken) || "") }; return icsTokCache.v;
}
async function icsExport(req, res, pfad) {
  if (zuViel(ipOf(req), "ics", 120, 60)) return res.set("Cache-Control", "no-store").status(429).send("zu viele Abrufe");
  const tok = pfad.replace(/^\/kalender\//, "").replace(/\.ics$/, ""), soll = await icsToken();
  const a = Buffer.from(tok), b = Buffer.from(soll);
  if (soll.length < 20 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.set("Cache-Control", "no-store").status(404).send("nicht gefunden");
  const [d, st] = await Promise.all([verwaltungsDaten(), db.doc("fewoverwaltung/einstellungen").get()]);
  const test = L.icsTestEv(st.exists ? st.data().icalTest : null, d.today);
  res.set({ "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline; filename=\"vulkaneifeloase.ics\"" });
  res.status(200).send(L.icsText(L.exportBelegt(d), new Date(), test));
}
async function plattformImport(ms = 20000) {
  const [st, alt, d] = await Promise.all([db.doc("fewoverwaltung/einstellungen").get(), db.doc(PLAT_DOC).get(), verwaltungsDaten()]);
  const s = st.exists ? st.data() : {}, vorher = alt.exists ? alt.data() : {}, now = new Date(), out = { stand: now.toISOString() };
  const von = L.add(d.today, -1), bis = L.add(d.today, 730);
  await Promise.all([["booking", "icalImpBooking"], ["airbnb", "icalImpAirbnb"]].map(async ([q, key]) => {
    const url = String(s[key] || "").trim(), prev = vorher[q] || {};
    if (!url) { out[q] = { aus: true }; return; }
    if (!L.importUrlOk(url)) { out[q] = { ok: false, err: "adresse", am: now.toISOString(), ev: prev.ev || [], evAm: prev.evAm || null }; return; }
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Vulkaneifeloase-Kalender/1.0", Accept: "text/calendar, */*" }, redirect: "follow", signal: AbortSignal.timeout(ms) });
      if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { code: "http" + r.status });
      const text = (await r.text()).slice(0, 2e6);
      if (!/BEGIN:VCALENDAR/.test(text)) throw Object.assign(new Error("kein iCal"), { code: "format" });
      const ev = L.parseIcs(text).filter(e => e.b > von && e.a < bis && L.istBuchung(q, e)).sort((x, y) => x.a.localeCompare(y.a));
      out[q] = { ok: true, am: now.toISOString(), evAm: now.toISOString(), n: ev.length, ev };
    } catch (e) {
      logger.warn("Plattform-Kalender nicht abrufbar", { q, msg: e.message });
      out[q] = { ok: false, err: e.code || (e.name === "TimeoutError" ? "zeit" : "netz"), am: now.toISOString(), ev: prev.ev || [], evAm: prev.evAm || null };
    }
  }));
  out.eigene = L.eigeneMerken(vorher.eigene, L.exportBelegt(d), now);
  await db.doc(PLAT_DOC).set(out);
  belCache = null;
  return out;
}
/* frischer Stand vor einer Gast-Anfrage: abrufen, wenn älter als min Minuten (kurzes Zeitlimit, Fehler halten nichts auf) */
async function plattformFrisch(min, ms) {
  try { const x = await db.doc(PLAT_DOC).get(), st = x.exists && x.data().stand;
    if (!st || Date.now() - Date.parse(st) > min * 60e3) await plattformImport(ms); }
  catch (e) { logger.warn("Plattform-Kalender vor Anfrage nicht abrufbar", { msg: e.message }); }
}
async function plattformVerwaltung(req, res) {
  const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization || ""));
  let u = null; if (m) { try { u = await admin.auth().verifyIdToken(m[1]); } catch (_) {} }
  if (!u || !u.email_verified || !VERWALTUNG.includes(String(u.email || "").toLowerCase())) return send(res, 401, { ok: false, err: "login" });
  const abrufen = !!(req.body && req.body.abrufen);
  if (zuViel(u.uid, abrufen ? "platAbruf" : "plat", abrufen ? 20 : 120, 60)) return send(res, 429, { ok: false, err: "limit" });
  let doc = null;
  if (!abrufen) { const x = await db.doc(PLAT_DOC).get(); doc = x.exists ? x.data() : null; }
  if (abrufen || !doc || !doc.stand || Date.now() - Date.parse(doc.stand) > 5 * 60e3) doc = await plattformImport();
  send(res, 200, { ok: true, ...doc });
}
exports.plattformAbruf = onSchedule({
  schedule: "every 10 minutes", timeZone: "Europe/Berlin", region: "europe-west3",
  serviceAccount: `fewo-functions@${PROJECT}.iam.gserviceaccount.com`, memory: "256MiB", timeoutSeconds: 120, maxInstances: 1,
}, async () => {
  try { await postAbruf(); } catch (e) { logger.error("Posteingang-Abruf fehlgeschlagen", { msg: e.message }); }
  const st = await db.doc("fewoverwaltung/einstellungen").get(), s = st.exists ? st.data() : {};
  if (!String(s.icalImpBooking || "").trim() && !String(s.icalImpAirbnb || "").trim() && !s.icalToken) return;
  await plattformImport();
});

exports.taeglich = onSchedule({
  schedule: "0 18 * * *", timeZone: "Europe/Berlin", region: "europe-west3",
  serviceAccount: `fewo-functions@${PROJECT}.iam.gserviceaccount.com`, memory: "256MiB", timeoutSeconds: 300, maxInstances: 1,
}, async () => {
  try { await meldeErinnerungen(); } catch (e) { logger.error("Erinnerungen fehlgeschlagen", { msg: e.message }); }
  try { await datenBereinigen(); } catch (e) { logger.error("Bereinigung fehlgeschlagen", { msg: e.message }); }
  try { await postBereinigen(); } catch (e) { logger.error("Posteingang-Bereinigung fehlgeschlagen", { msg: e.message }); }
  await kalenderSync();                                                  /* täglicher Abgleich als Sicherheitsnetz */
});

/* ---------- Nächtliche Sicherung (Tills Wunsch 22.12.2026) ----------
   Alle Sammlungen außer privat (KI-Schlüssel) und den Sicherungen selbst → JSON, gzip, in Teilen (Firestore-Grenze 1 MB je Dokument)
   nach tagessicherung/JJJJ-MM-TT + teile/<n>. Danach zurücklesen und Prüfsumme vergleichen; erst dann alte Kopien (> 30 Tage) löschen. */
const SICH_COL = "tagessicherung", SICH_AUS = ["privat", "sicherung", SICH_COL];
async function sichern() {
  const am = new Date().toISOString(), tag = L.heute(), docs = {};
  for (const c of await db.listCollections()) {
    if (SICH_AUS.includes(c.id)) continue;
    (await c.get()).docs.forEach(d => { docs[c.id + "/" + d.id] = d.data(); });
  }
  const n = Object.keys(docs).length; if (!n) throw new Error("keine Daten");
  const roh = JSON.stringify({ am, docs }), sha = crypto.createHash("sha256").update(roh).digest("hex");
  const teile = L.stuecke(zlib.gzipSync(roh, { level: 9 }), 900000), ref = db.collection(SICH_COL).doc(tag), tc = ref.collection("teile");
  for (let i = 0; i < teile.length; i++) await tc.doc(String(i).padStart(3, "0")).set({ i, d: teile[i] });
  for (const d of (await tc.get()).docs) if (+d.id >= teile.length) await d.ref.delete();
  const zurueck = Buffer.concat((await tc.orderBy("i").get()).docs.map(d => d.data().d));
  if (crypto.createHash("sha256").update(zlib.gunzipSync(zurueck)).digest("hex") !== sha) throw new Error("Prüfsumme stimmt nicht");
  await ref.set({ am, n, bytes: zurueck.length, sha, teile: teile.length });
  const alt = (await db.collection(SICH_COL).listDocuments()).filter(r => r.id <= L.add(tag, -30));
  for (const r of alt) await db.recursiveDelete(r);
  logger.info("Nächtliche Sicherung", { n, bytes: zurueck.length, teile: teile.length, geloescht: alt.length });
  return { ok: true, n, bytes: zurueck.length, teile: teile.length, geloescht: alt.length };
}
async function sichernVerwaltung(req, res) {
  const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization || ""));
  let u = null; if (m) { try { u = await admin.auth().verifyIdToken(m[1]); } catch (_) {} }
  if (!u || !u.email_verified || !VERWALTUNG.includes(String(u.email || "").toLowerCase())) return send(res, 401, { ok: false, err: "login" });
  if (zuViel(u.uid, "sichern", 6, 60)) return send(res, 429, { ok: false, err: "limit" });
  send(res, 200, await sichern());
}
/* Anmeldung am Postausgang prüfen, ohne etwas zu verschicken (nach Änderungen am Mailversand) */
async function mailTest(req, res) {
  const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization || ""));
  let u = null; if (m) { try { u = await admin.auth().verifyIdToken(m[1]); } catch (_) {} }
  if (!u || !u.email_verified || !VERWALTUNG.includes(String(u.email || "").toLowerCase())) return send(res, 401, { ok: false, err: "login" });
  if (zuViel(u.uid, "mailtest", 6, 60)) return send(res, 429, { ok: false, err: "limit" });
  const tp = nodemailer.createTransport({ host: "smtp.ionos.de", port: 465, secure: true, auth: { user: MAIL, pass: await smtpPass() } });
  try { await tp.verify(); send(res, 200, { ok: true }); } catch (e) { send(res, 502, { ok: false, err: "smtp", msg: String(e.message || "").slice(0, 200) }); } finally { tp.close(); }
}
exports.nachtsicherung = onSchedule({
  schedule: "15 3 * * *", timeZone: "Europe/Berlin", region: "europe-west3", retryCount: 3,
  serviceAccount: `fewo-functions@${PROJECT}.iam.gserviceaccount.com`, memory: "512MiB", timeoutSeconds: 300, maxInstances: 1,
}, async () => { try { await sichern(); } catch (e) { logger.error("Nächtliche Sicherung fehlgeschlagen", { msg: e.message }); throw e; } });

exports.api = onRequest({
  region: "europe-west3",
  serviceAccount: `fewo-functions@${PROJECT}.iam.gserviceaccount.com`,
  memory: "256MiB", timeoutSeconds: 120, maxInstances: 3, invoker: "public",
}, async (req, res) => {
  const host = hostOf(req), test = isTest(host);
  const pfad = req.path.replace(/^\/api/, "").replace(/\/+$/, "") || "/";
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.set({ "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Access-Control-Allow-Headers": "authorization, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "3600" });
  }
  if (req.method === "OPTIONS") return res.status(204).send("");
  try {
    if (req.method === "GET" && pfad === "/frei") return await frei(req, res, test);
    if (req.method === "GET" && pfad === "/gaestebuch") return await gaestebuchListe(req, res, test);
    if (req.method === "GET" && /^\/kalender\/[A-Za-z0-9_-]{20,64}\.ics$/.test(pfad)) return await icsExport(req, res, pfad);
    if (req.method === "POST") {
      if (!/application\/json/.test(req.headers["content-type"] || "")) return send(res, 415, { ok: false, err: "format" });
      if (pfad === "/anfrage") return await anfrage(req, res, test);
      if (pfad === "/kontakt") return await kontakt(req, res, test);
      if (pfad === "/gaestebuch") return await gaestebuchNeu(req, res, test);
      if (pfad === "/mappe") return await mappe(req, res, test);
      if (pfad === "/mail") return await mailVerwaltung(req, res);
      if (pfad === "/kalender") return await kalenderVerwaltung(req, res);
      if (pfad === "/plattformen") return await plattformVerwaltung(req, res);
      if (pfad === "/post") return await postVerwaltung(req, res);
      if (pfad === "/sichern") return await sichernVerwaltung(req, res);
      if (pfad === "/mailtest") return await mailTest(req, res);
    }
    send(res, 404, { ok: false, err: "weg" });
  } catch (e) {
    logger.error("Fehler", { pfad, msg: e.message, stack: e.stack });
    send(res, 500, { ok: false, err: "server" });
  }
});
