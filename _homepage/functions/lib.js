"use strict";
/* Reine Logik ohne Firebase – lokal testbar mit `node test.js`.
   Preise MÜSSEN zu P in _homepage/site/app.js passen (Privatpreis wie im Verwaltungsprogramm). */

const P = { std: 105, bel: [20, 10, 0], extra: 10.5, weeklyAb: 7, nonref: 10, weekly: 8, weeklyOhne: 15, genius: 10, share: 50,
  gb: 2.10, bkSteuer: 1.5, prov: 12, zahl: 1.4, dog: 0,   /* Hund: Preis nach Absprache (Tills Wunsch 08.12.2026), wird im Verwaltungsprogramm eingetragen */ storno: 7, minVor: 2 /* Anreise frühestens übermorgen (Tills Wunsch 14.12.2026) */, minN: 2, maxN: 60, vorlauf: 550,
  sauna: [0, 20, 40, 55, 70, 90, 110, 125], saunaFolgetag: 15, gbKinder: false };

const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;   /* wie Verwaltungsprogramm */
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const pd = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const ymd = t => new Date(t).toISOString().slice(0, 10);
const add = (s, n) => ymd(pd(s) + n * 864e5);
const diff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const validIso = s => typeof s === "string" && ISO.test(s) && ymd(pd(s)) === s;
/* "heute" in deutscher Zeit, nicht UTC */
const heute = (now = new Date()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(now);

/* Q = Preise (Standard P, im Betrieb aus den Einstellungen des Verwaltungsprogramms über preiseAus) – Rechnung wie dort tarifRate/listPrice/econ/privatPreis */
function bkRate(p, n, nr, Q = P) { p = Math.max(1, p); const full = Q.bel.length, red = p <= full ? (Q.bel[p - 1] || 0) : 0;
  const std = Q.std * (1 - red / 100) + (p > full ? (p - full) * Q.extra : 0);
  const wk = n >= Q.weeklyAb; const rab = wk ? (nr ? Q.weeklyOhne : Q.weekly) : (nr ? Q.nonref : 0); return r2(std * (1 - rab / 100)); }
const gbPers = (A, Pp, Q = P) => A + (Q.gbKinder ? Math.max(0, Pp - A) : 0);
function privat(A, Pp, n, nr, Q = P) { const B = r2(bkRate(Pp, n, nr, Q) * n * (1 - Q.genius / 100)), gb = r2(Q.gb * gbPers(A, Pp, Q) * n), max = r2(B - gb);
  const base = r2(B - Q.bkSteuer * Pp * n), konto = r2(B - r2(base * Q.prov / 100) - r2(B * Q.zahl / 100)), min = r2(konto - gb);
  return Math.ceil(max - (max - min) * Q.share / 100); }
const saunaPrice = (d, Q = P) => { const L = Q.sauna.length - 1; return d <= 0 ? 0 : d <= L ? Q.sauna[d] : Q.sauna[L] + (d - L) * Q.saunaFolgetag; };

function quote({ a, b, erw, kind, nr, beruf, sauna, hund }, Q = P) {
  const n = diff(a, b), Pp = erw + kind;
  const acc = privat(erw, Pp, n, nr, Q), gb = beruf ? 0 : r2(Q.gb * gbPers(erw, Pp, Q) * n), sp = saunaPrice(sauna, Q), dog = hund ? Q.dog : 0;
  return { n, acc, gb, sauna: sp, dog, total: r2(acc + gb + sp + dog), frei: nr ? null : add(a, -Q.storno) };
}

/* Eine Quelle für die Preise: Einstellungen des Verwaltungsprogramms (fewoverwaltung/einstellungen).
   Fehlt ein Wert oder ist er unplausibel, gilt der Standard aus P. num() wie im Verwaltungsprogramm. */
const num = v => { if (typeof v === "number") return v; const x = parseFloat(String(v ?? "").replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return isFinite(x) ? x : 0; };
function preiseAus(st) {
  const s = st || {}, Q = { ...P, bel: P.bel.slice(), sauna: P.sauna.slice() };
  const set = (k, key, lo, hi) => { if (s[key] === undefined || s[key] === null) return; const v = num(s[key]); if (v >= lo && v <= hi) Q[k] = v; };
  set("std", "bkStandard", 20, 2000); set("extra", "tarifExtraPerson", 0, 500); set("weeklyAb", "tarifWeeklyAb", 2, 60);
  set("nonref", "bkNonref", 0, 90); set("weekly", "bkWeekly", 0, 90); set("weeklyOhne", "bkWeeklyOhne", 0, 90); set("genius", "bkGenius", 0, 90);
  set("share", "hpAnteil", 0, 100); set("gb", "gbSatz", 0, 20); set("bkSteuer", "bkSteuerPP", 0, 50); set("prov", "bkProvision", 0, 50);
  set("zahl", "bkZahlung", 0, 20); set("saunaFolgetag", "saunaFolgetag", 0, 500);
  if (s.bkBelegung != null) { const b = String(s.bkBelegung).split(/[;,]\s*/).map(num); if (b.length <= 8 && b.every(x => x >= 0 && x <= 90)) Q.bel = b; }
  if (s.saunaPreise != null) { const l = String(s.saunaPreise).split(/[;,]\s*|\s+/).map(num).filter(x => x > 0); if (l.length && l.length <= 30 && l.every(x => x <= 2000)) Q.sauna = [0, ...l]; }
  if (s.gbKinder != null) Q.gbKinder = !!s.gbKinder;
  return Q;
}
/* was die Homepage zum Rechnen braucht (kommt mit GET /api/frei) */
const PREIS_FELDER = ["std", "bel", "extra", "weeklyAb", "nonref", "weekly", "weeklyOhne", "genius", "share", "gb", "gbKinder", "bkSteuer", "prov", "zahl", "sauna", "saunaFolgetag"];
const preiseOeffentlich = Q => Object.fromEntries(PREIS_FELDER.map(k => [k, Q[k]]));

/* ---------- Belegung ---------- */
const ZU_ART = ["blockiert", "eigennutzung"];
const AKTIV_ZU = ["storniert", "storniert_bezahlt"];
/* Angebot (14.12.2026): individuelles Angebot per E-Mail; hält den Zeitraum bis einschließlich angebotBis frei (Homepage, Booking/Airbnb, Handy-Kalender) */
const angebotOffen = (e, today) => !!e && e.status === "angebot" && !e.abgelehnt && validIso(e.angebotBis) && e.angebotBis >= today;
/* Liefert sortierte, zusammengelegte Zeiträume [anreise, abreise) – Abreisetag ist wieder frei. */
function belegt({ cores = [], notes = [], ext = {}, today, test = false, plat = [] }) {
  const R = [];
  const ids = new Set();
  for (const c of cores) {
    if (!c || !c.a) continue; ids.add(c.id);
    if (c.storniert || c.stoBez || !validIso(c.a) || !validIso(c.ab)) continue;
    R.push([c.a, c.ab]);
  }
  for (const n of notes) {
    if (!n || !ZU_ART.includes(n.art) || !validIso(n.d)) continue;
    const last = validIso(n.bis) && n.bis >= n.d ? n.bis : n.d;
    R.push([n.d, add(last, 1)]);
  }
  for (const [id, e] of Object.entries(ext || {})) {
    if (ids.has(id) || !e || AKTIV_ZU.includes(e.status)) continue;
    if (e.hpTest && !test) continue;
    if (e.channel && e.channel !== "direkt") continue;
    if (!validIso(e.anreise) || !validIso(e.abreise) || e.abreise <= e.anreise) continue;
    /* offene Anfragen halten die Tage 14 Tage lang frei, danach gelten sie als erledigt */
    if ((e.status || "anfrage") === "anfrage" && !(validIso(e.created) && e.created >= add(today, -14))) continue;
    /* unverbindliche Anfragen reservieren nichts – erst die zahlungspflichtige Buchung hält den Zeitraum */
    if ((e.status || "anfrage") === "anfrage" && e.unverbindlich) continue;
    if (e.status === "angebot" && !angebotOffen(e, today)) continue;
    R.push([e.anreise, e.abreise]);
  }
  /* Buchungen bei Booking/Airbnb, die noch nicht im Verwaltungsprogramm stehen (Sicherheitsnetz, ohne Echos der eigenen Einträge) */
  for (const e of plat || []) if (e && validIso(e.a) && validIso(e.b) && e.b > e.a) R.push([e.a, e.b]);
  const bis = add(today, P.vorlauf + 60);
  const L = R.filter(([a, b]) => b > today && a < bis).sort((x, y) => x[0].localeCompare(y[0]));
  const out = [];
  for (const [a, b] of L) { const last = out[out.length - 1]; if (last && a <= last[1]) { if (b > last[1]) last[1] = b; } else out.push([a, b]); }
  return out;
}
const frei = (ranges, a, b) => !ranges.some(([x, y]) => x < b && a < y);

/* ---------- Kalender-Abgleich mit Booking.com und Airbnb (iCal, ab 09.12.2026) ----------
   Export: eine geheime .ics-Adresse, die Booking und Airbnb alle paar Stunden abrufen. Sie enthält nur, was die beiden nicht selbst kennen:
   bestätigte Direkt- und Privatbuchungen sowie „Geschlossen“/„Eigennutzung“ aus dem Kalender. Booking-/Airbnb-Buchungen fehlen bewusst
   (die gleichen die Plattformen untereinander ab – sonst bliebe ein Tag nach deren Storno bei uns gesperrt), offene Anfragen auch
   (damit das Verwaltungsprogramm vor dem Bestätigen sieht, ob dort inzwischen jemand gebucht hat). */
const PLATT = /booking|airbnb/i;
function exportBelegt({ cores = [], notes = [], ext = {}, today }) {
  const R = [], ids = new Set(), von = add(today, -1), bis = add(today, 730);
  for (const c of cores) {
    if (!c || !c.id) continue; ids.add(c.id);
    const e = (ext && ext[c.id]) || {};
    if (c.storniert || c.stoBez || e.hpTest || !validIso(c.a) || !validIso(c.ab) || c.ab <= c.a) continue;
    if (PLATT.test(c.p || "") || (e.channel && e.channel !== "direkt")) continue;
    R.push([c.a, c.ab]);
  }
  for (const n of notes) {
    if (!n || !ZU_ART.includes(n.art) || !validIso(n.d)) continue;
    const last = validIso(n.bis) && n.bis >= n.d ? n.bis : n.d;
    R.push([n.d, add(last, 1)]);
  }
  for (const [id, e] of Object.entries(ext || {})) {
    if (ids.has(id) || !e || e.hpTest || e.abgelehnt || e.unverbindlich) continue;
    if (e.channel && e.channel !== "direkt") continue;
    if (!["bestaetigt", "bezahlt"].includes(e.status) && !angebotOffen(e, today)) continue;
    if (!validIso(e.anreise) || !validIso(e.abreise) || e.abreise <= e.anreise) continue;
    R.push([e.anreise, e.abreise]);
  }
  const L = R.filter(([a, b]) => b > von && a < bis).sort((x, y) => x[0].localeCompare(y[0]));
  const out = [];
  for (const [a, b] of L) { const last = out[out.length - 1]; if (last && a <= last[1]) { if (b > last[1]) last[1] = b; } else out.push([a, b]); }
  return out;
}
/* iCal-Text: ganztägige Termine, Ende = Abreisetag (in iCal exklusiv), keine Namen */
function icsText(ranges, now = new Date(), extra = []) {
  const d = s => s.replace(/-/g, ""), st = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Vulkaneifeloase//Belegung//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Vulkaneifeloase (belegt)"];
  for (const [a, b] of ranges) out.push("BEGIN:VEVENT", `UID:${d(a)}-${d(b)}@fewo-vulkaneifeloase.de`, `DTSTAMP:${st}`, `DTSTART;VALUE=DATE:${d(a)}`, `DTEND;VALUE=DATE:${d(b)}`, "SUMMARY:Belegt", "TRANSP:OPAQUE", "END:VEVENT");
  for (const e of extra) out.push("BEGIN:VEVENT", `UID:${e.uid}@fewo-vulkaneifeloase.de`, `DTSTAMP:${st}`, `DTSTART;VALUE=DATE:${d(e.a)}`, `DTEND;VALUE=DATE:${d(e.b)}`, "SUMMARY:Belegt", "TRANSP:OPAQUE", "END:VEVENT");
  out.push("END:VCALENDAR");
  return out.join("\r\n") + "\r\n";
}
/* Testereignisse (einstellungen.icalTest) nur weit in der Zukunft, um das Verhalten der Plattformen zu prüfen */
const icsTestEv = (arr, today) => (Array.isArray(arr) ? arr : []).filter(e => e && validIso(e.a) && validIso(e.b) && e.b > e.a && e.a >= add(today, 240) && /^[a-z0-9-]{1,24}$/.test(String(e.u || ""))).slice(0, 5).map(e => ({ a: e.a, b: e.b, uid: "test-" + e.u }));
/* Kalender von Booking/Airbnb lesen: [{a, b, s}] mit a = erste Nacht, b = Abreisetag */
function parseIcs(text) {
  const lines = String(text || "").replace(/\r?\n[ \t]/g, "").split(/\r?\n/), out = [];
  const datum = v => { const m = /^(\d{4})(\d{2})(\d{2})/.exec(v || ""); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
  let cur = null;
  for (const l of lines) {
    if (l.trim() === "BEGIN:VEVENT") { cur = {}; continue; }
    if (l.trim() === "END:VEVENT") {
      if (cur && validIso(cur.a)) { const b = validIso(cur.b) && cur.b > cur.a ? cur.b : add(cur.a, 1); out.push({ a: cur.a, b, s: txt(cur.s || "", 60) }); }
      cur = null; if (out.length > 3000) break; continue;
    }
    if (!cur) continue;
    const i = l.indexOf(":"); if (i < 0) continue;
    const key = l.slice(0, i).split(";")[0].trim().toUpperCase(), val = l.slice(i + 1).trim();
    if (key === "DTSTART") cur.a = datum(val); else if (key === "DTEND") cur.b = datum(val);
    else if (key === "SUMMARY") cur.s = val.replace(/\\([,;\\])/g, "$1").replace(/\\n/gi, " ");
  }
  return out;
}
/* Nur Export-Links von Booking.com und Airbnb abrufen */
function importUrlOk(u) {
  try { const x = new URL(String(u || "").trim()); return x.protocol === "https:" && !x.username && !x.password && /(^|\.)(booking\.com|airbnb\.[a-z]{2,3}(\.[a-z]{2})?)$/i.test(x.hostname); }
  catch (_) { return false; }
}
/* Unsere eigenen Einträge kommen über Booking/Airbnb als „Echo“ zurück. Damit sie nach dem Löschen nicht als fremde Buchung erscheinen,
   merkt sich der Server, was er in den letzten 12 Stunden exportiert hat; ein Ereignis, das ganz darin liegt, ist ein Echo. */
const ECHO_STD = 12;
function eigeneMerken(hist, ranges, now = new Date()) {
  const grenze = now.getTime() - ECHO_STD * 3600e3, out = {};
  for (const [k, t] of Object.entries(hist || {})) if (Date.parse(t) >= grenze && /^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/.test(k)) out[k] = t;
  for (const [a, b] of ranges) out[a + "_" + b] = now.toISOString();
  return out;
}
const eigeneListe = hist => Object.keys(hist || {}).map(k => k.split("_")).filter(([a, b]) => validIso(a) && validIso(b));
const ohneEcho = (ev, eigene) => (ev || []).filter(e => !eigene.some(([a, b]) => a <= e.a && e.b <= b));
/* Airbnb meldet außer Buchungen („Reserved“) auch gesperrte Tage als „Airbnb (Not available)“: Vorlaufzeit, Buchungsfenster,
   Sperren und das Echo unseres Kalenders. Davon zählt nichts. Booking schreibt dagegen jede Buchung als „CLOSED - Not available“ –
   dort zählt alles (deshalb muss der Booking-Export auf „Nur gebuchte Daten“ stehen). */
const istBuchung = (q, e) => q !== "airbnb" || !/not available|unavailable|nicht verf|blocked/i.test(String((e && e.s) || ""));
/* Ereignisse aus dem gespeicherten Abruf (fewoverwaltung/plattformKalender), höchstens 48 Stunden alt */
function plattformEreignisse(doc, now = new Date()) {
  const R = [];
  for (const q of ["booking", "airbnb"]) {
    const x = doc && doc[q];
    if (!x || !Array.isArray(x.ev) || !x.evAm || now.getTime() - Date.parse(x.evAm) > 48 * 3600e3) continue;
    for (const e of x.ev) if (e && validIso(e.a) && validIso(e.b) && e.b > e.a && istBuchung(q, e)) R.push({ a: e.a, b: e.b, q });
  }
  return R;
}

/* ---------- Eingaben prüfen ---------- */
const LANGS = ["de", "en", "fr", "nl"];
const ANK = ["17:00", "18:00", "19:00", "20:00", "21:00", "22:00"];
const EMAIL = /^[^\s@<>(),;:"\[\]\\]{1,64}@[^\s@<>(),;:"\[\]\\]{1,190}\.[a-z]{2,24}$/i;
/* Text säubern: Steuerzeichen raus, Länge begrenzen; Zeilenumbrüche nur wo erlaubt */
function txt(v, max, multi) {
  if (v == null) return "";
  let s = String(v).normalize("NFC").replace(multi ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, " ");
  s = multi ? s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n") : s.replace(/\s+/g, " ");
  return s.trim().slice(0, max);
}
const int = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };

/* Anschrift: drei Felder (Straße, PLZ, Ort); ältere Seiten schicken ein Feld „adr“. Ein angehängter Ländername (Autovervollständigen des Browsers) fällt weg, das Land steht eigenes. */
const LAENDER_RE = /[\s,]*(germany|deutschland|nederland|netherlands|niederlande|belgi(?:ë|e|um|que|en)|france|frankreich|luxemb(?:o)?urg)\s*$/i;
function adresse(f) {
  const t1 = (v, n) => txt(v, n).replace(/\s+/g, " ").trim().replace(LAENDER_RE, "").trim();
  let str = t1(f.str, 120), plz = t1(f.plz, 12), ort = t1(f.ort, 80);
  if (!str && !plz && !ort && f.adr) {                                    /* altes Einzelfeld: „Straße 1, 12345 Ort“ zerlegen, wenn es geht */
    const a = t1(f.adr, 200), m = /^(.*?)[,\s]+(\d{4,5}(?:\s?[A-Z]{2})?)\s+(.+)$/.exec(a);
    if (m) { str = m[1].trim(); plz = m[2]; ort = m[3].trim(); } else str = a;
  }
  return { str, plz, ort, adr: [str, [plz, ort].filter(Boolean).join(" ")].filter(Boolean).join(", ") };
}
function pruefeAnfrage(body, today, Q = P) {
  const f = body || {};
  const e = k => ({ ok: false, err: k });
  if (txt(f.hp, 50)) return e("spam");                                  /* Honigtopf-Feld muss leer sein */
  if (!(Number(f.ms) >= 2500)) return e("spam");                        /* in unter 2,5 s ausgefüllt = Bot */
  const lang = LANGS.includes(f.lang) ? f.lang : "de";
  const a = f.a, b = f.b;
  if (!validIso(a) || !validIso(b)) return e("dates");
  const n = diff(a, b);
  if (a < add(today, P.minVor) || a > add(today, P.vorlauf) || n < P.minN || n > P.maxN) return e("dates");
  const erw = int(f.erw, 1, 3), kind = int(f.kind, 0, 2);
  if (erw == null || kind == null || erw + kind > 3) return e("persons");   /* 4. Person nur per Angebot (Tills Wunsch 21.12.2026) */
  const sauna = int(f.sauna ?? 0, 0, n); if (sauna == null) return e("sauna");
  const nr = f.rate === "nr";
  const name = txt(f.name, 80), email = txt(f.email, 160).toLowerCase();
  if (name.length < 2 || /https?:|www\.|<|>/i.test(name)) return e("name");
  if (!EMAIL.test(email)) return e("email");
  const beruf = f.beruf === true, firma = txt(f.firma, 300, true);
  if (beruf && firma.length < 2) return e("firma");
  const vb = f.art === "frage";                                         /* unverbindliche Anfrage: keine Buchung, keine AGB nötig */
  if (!vb && (f.agb !== true || f.wid !== true)) return e("agb");
  /* Beim zahlungspflichtigen Buchen braucht es eine Postanschrift (Storno, Schäden, Kaution); bei der unverbindlichen Anfrage nicht */
  const A = adresse(f);
  if (!vb && (A.str.length < 3 || A.plz.length < 3 || A.ort.length < 2)) return e("adr");
  if (!vb && txt(f.tel, 40).replace(/\D/g, "").length < 6) return e("tel");          /* Telefon Pflicht beim Buchen (Tills Wunsch 21.12.2026) */
  const d = { vb, lang, a, b, n, erw, kind, sauna, nr, name, email, beruf, firma: beruf ? firma : "",
    tel: txt(f.tel, 40), land: txt(f.land, 60), adr: A.adr, str: A.str, plz: A.plz, ort: A.ort, msg: txt(f.msg, 2000, true),
    hund: f.hund === true, eauto: f.eauto === true, stamm: f.art !== "frage" && f.stamm === true, ankunft: f.art !== "frage" && ANK.includes(f.ankunft) ? f.ankunft : "",
    total: Number(f.total) || 0 };
  d.q = quote(d, Q);
  /* Preis hat sich geändert, seit die Seite geladen wurde → der Gast soll den neuen Preis sehen, bevor er bucht */
  if (d.total > 0 && Math.abs(d.total - d.q.total) > 0.005) return { ok: false, err: "preis", total: d.q.total };
  return { ok: true, d };
}

function pruefeKontakt(body) {
  const f = body || {};
  if (txt(f.hp, 50) || !(Number(f.ms) >= 2500)) return { ok: false, err: "spam" };
  const name = txt(f.name, 80), email = txt(f.email, 160).toLowerCase(), msg = txt(f.msg, 4000, true);
  if (name.length < 2 || /https?:|www\.|<|>/i.test(name)) return { ok: false, err: "name" };
  if (!EMAIL.test(email)) return { ok: false, err: "email" };
  if (msg.length < 3) return { ok: false, err: "msg" };
  return { ok: true, d: { name, email, msg, lang: LANGS.includes(f.lang) ? f.lang : "de" } };
}


/* ---------- Posteingang info@ (Tills Wunsch 21.12.2026): eingehende Mails im Verwaltungsprogramm ----------
   postEintrag: aus einer zerlegten Mail (mailparser) den Eintrag für fewopost/<id> machen; null = nicht übernehmen.
   Eigene Mails (Absender info@, z. B. Benachrichtigungen und Kopien an info@) werden übersprungen. */
const POST_TEXT_MAX = 20000;
const adrOf = a => { const v = a && a.value && a.value[0]; return v ? { adr: String(v.address || "").trim().toLowerCase(), name: String(v.name || "").trim().slice(0, 120) } : { adr: "", name: "" }; };
function postZuordnen(adr, ext, today) {
  if (!adr) return "";
  const treffer = Object.entries(ext || {}).filter(([, e]) => e && String(e.gEmail || "").trim().toLowerCase() === adr && !e.abgelehnt);
  if (!treffer.length) return "";
  /* mehrere Buchungen desselben Gastes: die nächste kommende, sonst die zuletzt vergangene */
  const an = e => String(e.anreise || e.created || "");
  const kommend = treffer.filter(([, e]) => String(e.abreise || "") >= today).sort((a, b) => an(a[1]).localeCompare(an(b[1])));
  if (kommend.length) return kommend[0][0];
  return treffer.sort((a, b) => an(b[1]).localeCompare(an(a[1])))[0][0];
}
function postEintrag(p, { eigen, ext, today, am }) {
  const von = adrOf(p.from), rt = adrOf(p.replyTo);
  if (!von.adr || von.adr === eigen) return null;
  if (/^(mailer-daemon|postmaster)@/.test(von.adr)) return null;
  let text = String(p.text || "").replace(/\r\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
  if (text.length > POST_TEXT_MAX) text = text.slice(0, POST_TEXT_MAX) + "\n…";
  const antwortAn = rt.adr && rt.adr !== eigen ? rt.adr : von.adr;
  const anh = (p.attachments || []).filter(a => a && a.contentDisposition !== "inline").slice(0, 20).map(a => ({ name: String(a.filename || "Anhang").slice(0, 120), kb: Math.max(1, Math.round((a.size || 0) / 1024)) }));
  const d = p.date instanceof Date && !isNaN(p.date) ? p.date.toISOString() : (am || new Date().toISOString());
  return { art: "mail", am: d, von: von.adr, name: von.name, antwortAn, betreff: String(p.subject || "").replace(/[\r\n]+/g, " ").slice(0, 300), text,
    anh, bid: postZuordnen(antwortAn, ext, today) || postZuordnen(von.adr, ext, today), gelesen: false, msgId: String(p.messageId || "").slice(0, 300) };
}
/* Mail aus dem Spam-Ordner übernehmen? Nur bekannte Adressen (Buchung, schon angeschrieben) oder echte Antworten auf unsere Mails */
function postBekannt(p, e, bekannt, eigen) {
  if (bekannt.has(e.von) || bekannt.has(e.antwortAn)) return true;
  const dom = "@" + String(eigen).split("@")[1], ref = [p.inReplyTo, ...[].concat(p.references || [])].filter(Boolean).join(" ").toLowerCase();
  return ref.includes(dom + ">") || ref.endsWith(dom);
}
/* Zitierten Verlauf („Am … schrieb …“, „On … wrote:“, „>“-Zeilen, „-----Original Message-----“) abtrennen – für die kurze Anzeige */
function ohneZitat(text) {
  const z = String(text || "").split("\n");
  const start = z.findIndex((l, i) => /^\s*>/.test(l) && (z.slice(i).filter(x => x.trim()).every(x => /^\s*>/.test(x) || x.trim().length < 3) || i > 0)
    || /^(Am|On|Op|Le) .{6,160}(schrieb|wrote|schreef|écrit)[^\n]{0,80}:?\s*$/i.test(l)
    || /^.{0,120}<[^<>\s]+@[^<>\s]+>.{0,20}\b(schrieb|wrote|schreef|a écrit)\b/i.test(l)
    || /^-{2,}\s*(Original(nachricht| Message)|Ursprüngliche Nachricht|Oorspronkelijk bericht|Message d'origine)/i.test(l)
    || /^(Von|From|Van|De):\s.+@/.test(l) && /^(Gesendet|Sent|Verzonden|Envoyé|Date|Datum):/i.test(z[i + 1] || ""));
  if (start <= 0) return { kurz: String(text || "").trim(), zitat: false };
  return { kurz: z.slice(0, start).join("\n").trim(), zitat: true };
}
const POST_TAGE = 365;

/* ---------- Gästebuch (Tills Vorgaben 08.12.2026: nur Text, Code aus der Dankes-Mail, erst nach Freigabe sichtbar) ---------- */
const GB_TAGE = 120;   /* Code gilt ab der Anreise bis 120 Tage nach der Abreise */
function pruefeGb(body) {
  const f = body || {};
  if (txt(f.hp, 50) || !(Number(f.ms) >= 2500)) return { ok: false, err: "spam" };
  const code = normCode(f.code), name = txt(f.name, 60), text = txt(f.text, 2000, true);
  if (code.length < 6) return { ok: false, err: "code" };
  if (name.length < 2 || /https?:|www\.|<|>|@/i.test(name)) return { ok: false, err: "name" };
  if (text.length < 10 || /<\s*(script|iframe|a)\b/i.test(text)) return { ok: false, err: "text" };
  if (f.ok !== true) return { ok: false, err: "ok" };
  return { ok: true, d: { code, name, text, lang: LANGS.includes(f.lang) ? f.lang : "de" } };
}
/* Buchung zum Gästebuch-Code: Test-Buchungen nur auf der Test-Website; echte nur mit Haushaltsbuch-Kern, nicht storniert */
function gbBuchung({ ext = {}, cores = [], code, today, test }) {
  const hit = Object.entries(ext || {}).find(([, e]) => e && e.gbCode && normCode(e.gbCode) === code);
  if (!hit) return { err: "code" };
  const [id, e] = hit, c = cores.find(x => x && x.id === id);
  if (/booking|airbnb/i.test(`${e.channel || ""} ${(c && c.p) || ""}`)) return { err: "code" };   /* nur Homepage-/Direktbuchungen */
  if (/^storniert/.test(e.status || "") || e.abgelehnt || (e.hpTest ? !test : (!c || c.storniert || c.stoBez))) return { err: "code" };
  const a = (c && c.a) || e.anreise, ab = (c && c.ab) || e.abreise;
  if (!validIso(a) || !validIso(ab)) return { err: "code" };
  if (today < a) return { err: "frueh" };
  if (today > add(ab, GB_TAGE)) return { err: "alt" };
  return { id, e, a, ab };
}
/* Was die Homepage zeigt: nur freigegebene Einträge, Test-Einträge nur auf der Test-Website, neueste zuerst */
function gbOeffentlich(m, test) {
  return Object.values(m || {}).filter(x => x && x.status === "ok" && (test || !x.test))
    .sort((x, y) => String(y.monat || "").localeCompare(String(x.monat || "")) || String(y.am || "").localeCompare(String(x.am || "")))
    .map(x => ({ name: x.name, text: x.text, monat: x.monat || "", antwort: x.antwort || "" }));
}
function mailGbHost(g, { test, appUrl, label }) {
  return { subject: `${test ? "[TEST] " : ""}Neuer Gästebuch-Eintrag: ${g.name}`,
    text: [test ? "TEST von der Test-Website." : null, test ? "" : null,
      `${g.name} hat ins Gästebuch geschrieben (Aufenthalt ${label}, Sprache ${g.lang.toUpperCase()}):`, "", g.text, "",
      "Der Eintrag ist noch NICHT sichtbar. Bitte im Verwaltungsprogramm (Übersicht → Gästebuch) veröffentlichen oder nicht veröffentlichen:",
      `${appUrl || ""}#gaestebuch`].filter(x => x !== null).join("\n") };
}

/* ---------- Mail aus dem Verwaltungsprogramm (Antwortfeld) ---------- */
const MAIL_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAIL_MAX = 8 * 1024 * 1024;   /* Anhänge zusammen */
function pruefeMail(body) {
  const f = body || {};
  const an = txt(f.an, 160).toLowerCase();
  if (!EMAIL.test(an)) return { ok: false, err: "an" };
  const betreff = txt(f.betreff, 200), text = txt(f.text, 20000, true);
  if (!betreff || !text) return { ok: false, err: "leer" };
  const buchung = typeof f.buchung === "string" && /^[A-Za-z0-9_-]{2,60}$/.test(f.buchung) ? f.buchung : "frei";
  const dat = Array.isArray(f.dateien) ? f.dateien : [];
  if (dat.length > 5) return { ok: false, err: "anhang" };
  let sum = 0; const anh = [];
  for (const x of dat) {
    if (!x || !MAIL_TYPES.includes(x.type) || typeof x.data !== "string" || !/^[A-Za-z0-9+/=]+$/.test(x.data)) return { ok: false, err: "anhang" };
    const content = Buffer.from(x.data, "base64"); sum += content.length;
    if (sum > MAIL_MAX) return { ok: false, err: "groesse" };
    anh.push({ filename: txt(x.name, 120).replace(/[\\/:*?"<>|]+/g, "_") || "Anhang", content, contentType: x.type });
  }
  /* optional: HTML-Fassung (z. B. mit der Buchungsbestätigung), von den Gastgebern erzeugt – trotzdem Skripte & Co. entfernen */
  let html = "";
  if (typeof f.html === "string" && f.html.trim()) {
    if (f.html.length > 600000) return { ok: false, err: "groesse" };
    html = f.html.replace(/<(script|iframe|object|embed|form|style)[\s\S]*?<\/\1\s*>/gi, "").replace(/<(script|iframe|object|embed|link|meta|base)\b[^>]*>/gi, "")
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
  }
  return { ok: true, d: { an, betreff, text, html, kopie: f.kopie === true, buchung, anh } };
}

/* ---------- Gästemappe ---------- */
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const normCode = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
/* PIN für den Schlüsselkasten nach einer Regel, die NUR in der Datenbank steht (homepage/gaestemappe → pinRegel).
   Platzhalter: TT (Tag), MM (Monat), JJ / JJJJ (Jahr) aus dem Anreisedatum, dazu feste Ziffern. Ohne gültige Regel: keine PIN. */
function pinNach(regel, datum) {
  if (typeof regel !== "string" || !/^(JJJJ|JJ|TT|MM|\d)+$/.test(regel) || !validIso(datum)) return null;
  const [y, m, d] = datum.split("-");
  return regel.replace(/JJJJ|JJ|TT|MM/g, k => ({ JJJJ: y, JJ: y.slice(2), TT: d, MM: m })[k]);
}

/* Zahlungsfrist wie auf der Homepage: flexibel bis zum Ende der kostenlosen Stornierung,
   sonst „direkt nach Bestätigung“ = binnen 5 Tagen, spätestens am Tag vor der Anreise */
function zahlFrist(d, today) {
  if (d.q.frei && d.q.frei > today) return d.q.frei;
  const x = add(today, 5), y = add(d.a, -1);
  return x < y ? x : (y > today ? y : today);
}

/* ---------- Handy-Kalender (Google-Kalender „Ferienwohnung“) ----------
   Titel wie Till/Patrick ihn bisher von Hand schreiben: „Gäste/Anreisezeit Land Plattform“, z. B. „3/17 🇸🇮 Airbnb ✅“
   (AO = Anreisezeit noch offen, ✅ = Meldeschein liegt vor). Ganztägig von Anreise bis einschließlich Abreisetag. */
const LAND_ISO = { deutschland: "DE", niederlande: "NL", holland: "NL", belgien: "BE", luxemburg: "LU", frankreich: "FR", österreich: "AT", oesterreich: "AT",
  schweiz: "CH", italien: "IT", spanien: "ES", portugal: "PT", polen: "PL", tschechien: "CZ", "tschechische republik": "CZ", slowakei: "SK", slowenien: "SI",
  kroatien: "HR", ungarn: "HU", rumänien: "RO", bulgarien: "BG", griechenland: "GR", dänemark: "DK", schweden: "SE", norwegen: "NO", finnland: "FI",
  island: "IS", irland: "IE", "vereinigtes königreich": "GB", großbritannien: "GB", grossbritannien: "GB", england: "GB", schottland: "GB", estland: "EE",
  lettland: "LV", litauen: "LT", serbien: "RS", "bosnien und herzegowina": "BA", montenegro: "ME", albanien: "AL", nordmazedonien: "MK", türkei: "TR",
  ukraine: "UA", malta: "MT", zypern: "CY", liechtenstein: "LI", monaco: "MC", usa: "US", "vereinigte staaten": "US", kanada: "CA", australien: "AU",
  neuseeland: "NZ", israel: "IL", japan: "JP", china: "CN", indien: "IN", brasilien: "BR", mexiko: "MX", südafrika: "ZA",
  netherlands: "NL", nederland: "NL", belgium: "BE", "belgië": "BE", belgique: "BE", france: "FR", luxembourg: "LU", germany: "DE", austria: "AT",
  switzerland: "CH", italy: "IT", spain: "ES", poland: "PL", "czech republic": "CZ", slovenia: "SI", croatia: "HR", denmark: "DK", sweden: "SE",
  norway: "NO", "united kingdom": "GB", uk: "GB", ireland: "IE", "united states": "US" };
function flagge(land) {
  const s = String(land || "").trim(); if (!s) return "";
  const iso = /^[A-Za-z]{2}$/.test(s) ? s.toUpperCase() : LAND_ISO[s.toLowerCase()];
  if (!iso) return s;                                                   /* unbekanntes Land: Name statt Flagge */
  return String.fromCodePoint(...[...iso].map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
}
const ankunftKurz = t => { const m = /^(\d{1,2})(?::(\d{2}))?/.exec(String(t || "").trim()); if (!m) return "AO"; return m[2] && m[2] !== "00" ? `${+m[1]}:${m[2]}` : String(+m[1]); };
const platOf = (p, ch, quelle) => /booking/i.test(p || ch || "") ? "Booking" : /airbnb/i.test(p || ch || "") ? "Airbnb" : quelle === "homepage" ? "Homepage" : "privat";
const KAL_NOTIZ = { blockiert: "Geschlossen", eigennutzung: "Eigennutzung" };

/* Soll-Zustand des Handy-Kalenders aus Haushaltsbuch-Kernen (fewo/JJJJ), Verwaltungsdaten und Kalender-Notizen */
function kalenderEintraege({ cores = [], ext = {}, notes = [], today, appUrl = "", zahlTage }) {
  const von = add(today, -400), R = [], ids = new Set();
  const zt = zahlTage === "" || zahlTage == null || !Number.isFinite(+zahlTage) ? 7 : Math.max(0, Math.round(+zahlTage));
  const dmy = d => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
  const eintrag = (id, e, core) => {
    const a = core ? core.a : e.anreise, ab = core ? core.ab : e.abreise;
    if (!validIso(a) || !validIso(ab) || ab <= a || ab < von) return;
    const erw = core ? (+core.erw || 0) : (+e.erw || 0), ki = core ? (+core.ki || 0) : (+e.kinder || 0);
    const anfrage = !core && ["anfrage", "angebot"].includes(e.status || "anfrage");
    const plat = platOf(core && core.p, e.channel, e.quelle);
    const titel = `${anfrage ? (e.status === "angebot" ? "Angebot: " : "Anfrage: ") : ""}${erw + ki || "?"}/${ankunftKurz(e.ankunft || e.hpAnkunft)} ${flagge(e.gLand) || ""} ${plat}${e.meldeOk ? " ✅" : ""}`.replace(/\s+/g, " ").trim();
    const n = diff(a, ab);
    /* Datensparsam (Tills Wunsch 07.12.2026): keine Namen und Telefonnummern im Google-Kalender – die stehen nur im Verwaltungsprogramm */
    const text = [`${n} ${n === 1 ? "Nacht" : "Nächte"}, ${erw} Erw.${ki ? `, ${ki} ${ki === 1 ? "Kind" : "Kinder"}` : ""}`,
      anfrage ? "Noch nicht bestätigt." : "", e.meldeOk ? "Meldeschein liegt vor." : ab >= today ? "Meldeschein fehlt noch." : "",
      appUrl ? `Im Verwaltungsprogramm: ${appUrl}#buchung=${id}` : ""].filter(Boolean).join("\n");
    R.push({ k: "b:" + id, titel, start: a, ende: add(ab, 1), text });
    if (!anfrage && !e.meldeOk && a >= today) {
      const tag = add(a, -2) >= today ? add(a, -2) : today, direkt = plat === "Homepage" || plat === "privat";
      R.push({ k: "m:" + id, titel: `🔔 Meldeschein prüfen: ${titel}`, start: tag + "T09:00:00", ende: tag + "T09:15:00", zeit: true,
        text: ["Im AVS-Portal nachsehen, ob sich der Gast schon eingetragen hat, und dann im Verwaltungsprogramm abhaken – dann verschwindet dieser Termin.",
          direkt ? (e.gEmail ? "Ist um 18 Uhr noch nicht abgehakt, bekommt der Gast automatisch eine Erinnerungsmail." : "Keine E-Mail-Adresse hinterlegt – Gast bitte selbst erinnern.")
            : `Gast bitte über ${plat} erinnern.`,
          appUrl ? `Im Verwaltungsprogramm: ${appUrl}#buchung=${id}` : ""].filter(Boolean).join("\n") });
    }
    /* Zahlung prüfen (Tills Wunsch 08.12.2026): Direktbuchungen mit Status „Bestätigt“, am Tag nach der Zahlungsfrist um 9 Uhr
       (überfällig: heute), bis die Buchung auf „Bezahlt“ steht. Frist wie calc() im Verwaltungsprogramm: eigene Frist oder Anreise − zahlTage */
    if (!anfrage && (plat === "Homepage" || plat === "privat") && e.status === "bestaetigt" && ab >= today) {
      const frist = validIso(e.zahlFrist) ? e.zahlFrist : add(a, -zt), tag = add(frist, 1) >= today ? add(frist, 1) : today;
      R.push({ k: "z:" + id, titel: `💶 Zahlung prüfen: ${titel}`, start: tag + "T09:00:00", ende: tag + "T09:15:00", zeit: true,
        text: [`Zahlungsfrist: ${dmy(frist)}. Im Konto nachsehen, ob das Geld da ist, und die Buchung im Verwaltungsprogramm auf „Bezahlt“ setzen – dann verschwindet dieser Termin.`,
          "Fehlt das Geld: Zahlungserinnerung aus dem Verwaltungsprogramm schicken (Buchung → E-Mails, 7 Tage Nachfrist).",
          appUrl ? `Im Verwaltungsprogramm: ${appUrl}#buchung=${id}` : ""].filter(Boolean).join("\n") });
    }
  };
  for (const c of cores) {
    if (!c || !c.id) continue; ids.add(c.id);
    if (c.storniert || c.stoBez) continue;
    const e = (ext && ext[c.id]) || {};
    if (e.hpTest) continue;
    eintrag(c.id, e, c);
  }
  for (const [id, e] of Object.entries(ext || {})) {
    if (ids.has(id) || !e || e.hpTest || e.abgelehnt || e.unverbindlich) continue;
    if (AKTIV_ZU.includes(e.status)) continue;
    if (e.channel && e.channel !== "direkt") continue;                 /* Plattform-Buchungen kommen über den Kern */
    if ((e.status || "anfrage") === "anfrage" && !(validIso(e.created) && e.created >= add(today, -14))) continue;
    if (e.status === "angebot" && !angebotOffen(e, today)) continue;
    eintrag(id, e, null);
  }
  for (const n of notes) {
    if (!n || !KAL_NOTIZ[n.art] || !validIso(n.d)) continue;
    const last = validIso(n.bis) && n.bis >= n.d ? n.bis : n.d;
    if (last < von) continue;
    R.push({ k: "n:" + (n.id || n.d), titel: `${KAL_NOTIZ[n.art]}${n.t ? ": " + String(n.t).slice(0, 80) : ""}`, start: n.d, ende: add(last, 1), text: "Aus dem Kalender im Verwaltungsprogramm." });
  }
  return R.sort((x, y) => x.start.localeCompare(y.start) || x.k.localeCompare(y.k));
}

/* ---------- Meldeschein (AVS-Online-Check-in) ----------
   2 Tage vor Anreise: um 9 Uhr Erinnerungstermin für Till/Patrick im Handy-Kalender (verschwindet, sobald abgehakt),
   um 18 Uhr – wenn noch nicht abgehakt – automatische Erinnerungsmail an Direktgäste (Homepage/privat) mit E-Mail. */
const DIREKT_OK = ["bestaetigt", "bezahlt"];
function meldeFaellig({ cores = [], ext = {}, today }) {
  const ziel = add(today, 2), byId = new Map(cores.filter(c => c && c.id).map(c => [c.id, c])), R = [];
  for (const [id, e] of Object.entries(ext || {})) {
    if (!e || (e.channel && e.channel !== "direkt") || e.abgelehnt || e.unverbindlich || !DIREKT_OK.includes(e.status)) continue;
    const c = byId.get(id);
    if (c && (c.storniert || c.stoBez || /booking|airbnb/i.test(c.p || ""))) continue;
    const a = c ? c.a : e.anreise;
    if (a !== ziel || e.meldeOk || e.meldeErinnertAm) continue;
    const an = String(e.gEmail || "").trim().toLowerCase();
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(an)) continue;
    R.push({ id, an, e, a });
  }
  return R;
}
function mailMelde(e, { checkin, objName = "Vulkaneifeloase", vName = "", a, test = false }) {
  const l = ["de", "en", "fr", "nl"].includes(e.hpLang) ? e.hpLang : ["de", "en", "nl"].includes(e.lang) ? e.lang : "de";
  const T = (de, en, fr, nl) => ({ de, en, fr, nl })[l];
  const frist = fmtD(add(a, -1), l), tag = fmtD(a, l), name = String(e.gName || "").replace(/^TEST – /, "").trim();
  const subject = (test ? "[TEST] " : "") + T(`Erinnerung: Online-Check-in für Ihre Anreise am ${tag}`, `Reminder: online check-in for your arrival on ${tag}`,
    `Rappel : enregistrement en ligne pour votre arrivée le ${tag}`, `Herinnering: online inchecken voor uw aankomst op ${tag}`);
  const text = [
    test ? "TEST von der Test-Website." : null, test ? "" : null,
    T(`Guten Tag${name ? " " + name : ""},`, `Dear ${name || "guest"},`, `Bonjour${name ? " " + name : ""},`, `Beste ${name || "gast"},`), "",
    T("in zwei Tagen ist es so weit – wir freuen uns auf Sie!", "Only two more days – we are looking forward to welcoming you!",
      "Plus que deux jours – nous nous réjouissons de vous accueillir !", "Nog twee dagen – we kijken ernaar uit u te verwelkomen!"), "",
    T(`Bitte füllen Sie bis spätestens ${frist} den digitalen Meldeschein (Online-Check-in) aus. Er ist für Übernachtungsgäste vorgeschrieben und dauert nur wenige Minuten:`,
      `Please complete the digital registration form (online check-in) by ${frist} at the latest. It is required for overnight guests and only takes a few minutes:`,
      `Merci de remplir la fiche d'enregistrement numérique (enregistrement en ligne) au plus tard le ${frist}. Elle est obligatoire pour les hôtes et ne prend que quelques minutes :`,
      `Vul uiterlijk ${frist} het digitale meldingsformulier (online inchecken) in. Dit is verplicht voor overnachtende gasten en duurt maar een paar minuten:`),
    checkin, "",
    T("Danach erhalten Sie per E-Mail Ihre digitale Gästekarte. Sie kann u. a. für Bus und Bahn in der Region genutzt werden und bringt Vergünstigungen bei vielen Ausflugszielen.",
      "You will then receive your digital guest card by e-mail. Among other things it can be used for buses and trains in the region and gives discounts at many attractions.",
      "Vous recevrez ensuite par e-mail votre carte d'hôte numérique. Elle permet notamment d'utiliser les bus et trains de la région et donne des réductions dans de nombreux sites.",
      "Daarna ontvangt u per e-mail uw digitale gastenkaart. Die kunt u onder meer gebruiken voor bus en trein in de regio en geeft korting bij veel uitstapjes."), "",
    T("Die Angaben sind gesetzlich vorgeschrieben – ohne vollständigen Meldeschein dürfen wir Ihnen leider keinen Zugang zur Unterkunft gewähren. Klappt etwas nicht, antworten Sie einfach auf diese E-Mail, wir helfen gern.",
      "The details are required by law – without a complete registration we unfortunately cannot give you access to the accommodation. If anything does not work, simply reply to this e-mail and we will be glad to help.",
      "Ces informations sont obligatoires – sans fiche complète, nous ne pouvons malheureusement pas vous donner accès au logement. En cas de problème, répondez simplement à cet e-mail, nous vous aiderons volontiers.",
      "De gegevens zijn wettelijk verplicht – zonder volledig formulier kunnen we u helaas geen toegang tot de accommodatie geven. Lukt er iets niet, beantwoord dan gewoon deze e-mail, we helpen graag."), "",
    T("Falls Sie das schon erledigt haben: vielen Dank – dann ist diese E-Mail gegenstandslos.", "If you have already done this: thank you – please disregard this e-mail.",
      "Si c'est déjà fait : merci – vous pouvez ignorer cet e-mail.", "Heeft u dit al gedaan? Hartelijk dank – dan kunt u deze e-mail negeren."), "",
    T("Viele Grüße", "Kind regards", "Bien cordialement", "Met vriendelijke groet"), vName || null, objName, "info@fewo-vulkaneifeloase.de",
  ].filter(x => x !== null).join("\n");
  return { subject, text };
}

/* offene unverbindliche Anfragen derselben E-Mail-Adresse – werden geschlossen, sobald der Gast zahlungspflichtig bucht */
function offeneFragen(ext, email, test) {
  const em = String(email || "").toLowerCase();
  return Object.entries(ext || {}).filter(([, e]) => e && e.unverbindlich && (e.status || "anfrage") === "anfrage" && !e.hpTest === !test
    && String(e.gEmail || "").toLowerCase() === em).map(([id]) => id);
}

/* ---------- Datensatz fürs Verwaltungsprogramm (fewoverwaltung/buchungen → m.<id>) ---------- */
function newId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
const LAND_DE = { "Nederland": "Niederlande", "België": "Belgien", "France": "Frankreich", "Luxembourg": "Luxemburg" };
function extRecord(d, { today, test, id, vorher }) {
  const q = d.q;
  const notiz = [
    test ? "TEST-ANFRAGE von der Test-Website – bitte nicht bestätigen, nur zum Ausprobieren. Wird nie ins Haushaltsbuch übernommen." : "",
    d.vb ? `UNVERBINDLICHE ANFRAGE über die Homepage am ${today} (Sprache ${d.lang.toUpperCase()}) – noch keine Buchung, der Zeitraum ist nicht reserviert. Zum Buchen muss der Gast selbst auf der Homepage „Zahlungspflichtig buchen“ wählen.`
      : `Über die Homepage gebucht am ${today} (Sprache ${d.lang.toUpperCase()}).`,
    vorher && vorher.length ? `Hatte vorher unverbindlich angefragt (Nr. ${vorher.join(", ")}) – diese Anfrage ist damit erledigt.` : "",
    `Rate: ${d.nr ? "nicht erstattbar" : `flexibel, kostenlos stornierbar bis ${q.frei}`}.`,
    `Gesamtpreis laut Homepage: ${q.total.toFixed(2).replace(".", ",")} € (Unterkunft ${q.acc} €, Gästebeitrag ${q.gb} €, Sauna ${q.sauna} €, Hund ${q.dog} €).`,
    Math.abs(d.total - q.total) > 0.5 ? `Achtung: Die Seite hat ${d.total} € angezeigt, der Server rechnet ${q.total} €.` : "",
    d.ankunft ? `Ankunft ca. ${d.ankunft} Uhr.` : "",
    d.vb ? "" : d.stamm ? "War schon einmal zu Gast – kontaktlose Anreise möglich." : "Erster Besuch – möglichst persönlich begrüßen.",
    d.hund ? "Möchte einen Hund mitbringen – Freigabe nötig, Preis vorher mit dem Gast absprechen und im Verwaltungsprogramm eintragen (Homepage-Preis ohne Hund)." : "",
    d.eauto ? "Möchte das E-Auto laden (Preis nach Absprache)." : "",
    d.tel ? `Telefon: ${d.tel}` : "",
    d.msg ? `Nachricht des Gastes: ${d.msg}` : "",
  ].filter(Boolean).join("\n");
  return {
    id, created: today, channel: "direkt", status: "anfrage", lang: d.lang === "fr" ? "en" : d.lang,
    gTyp: d.beruf ? "firma" : "privat", gFirma: d.beruf ? d.firma.split("\n")[0].slice(0, 120) : "", gFirmaAdr: d.beruf ? d.firma : "",
    gName: (test ? "TEST – " : "") + d.name, gStrasse: d.str || d.adr, gPlz: d.plz || "", gOrt: d.ort || "", gLand: LAND_DE[d.land] || (d.land === "Deutschland" ? "Deutschland" : d.land),
    gEmail: d.email, gTel: d.tel,
    anreise: d.a, abreise: d.b, erw: d.erw, kinder: d.kind,
    preisModus: "gesamt", preis: String(q.acc), hund: d.hund, hundAnz: 1, hundGeb: P.dog,
    extras: [], saunaOpt: true, saunaTage: d.sauna, kautionArt: "keine", kautionBetrag: "", kautionZahlung: "ueberweisung",
    zahlFrist: zahlFrist(d, today), vertragDatum: d.vb ? "" : today, stoTage: d.nr ? 0 : P.storno, notizen: notiz, sonder: "",
    meldeOk: false, meldeOkAm: "",
    quelle: "homepage", hpNachricht: d.msg || "", ...(d.vb ? { unverbindlich: true } : {}), ...(vorher && vorher.length ? { ausAnfrage: vorher[0] } : {}), hpLang: d.lang, ankunft: d.ankunft, hpAnkunft: d.ankunft, hpStamm: d.stamm, hpEauto: d.eauto, hpTotal: q.total,
    ...(test ? { hpTest: true } : {}),
  };
}

/* ---------- Gästedaten nach 12 Monaten löschen (täglich, Tills Wunsch 08.12.2026; so steht es in der Datenschutzerklärung) ----------
   Kontaktdaten (wie der Knopf im Verwaltungsprogramm, PURGE_KEYS) plus Nachricht und Telefonzeile in den Notizen; Anfragen ohne Buchung
   (offen, unverbindlich, abgelehnt – nie mit Haushaltsbuch-Kern, nie Booking/Airbnb) werden zusätzlich anonymisiert. Name und Beträge
   echter Buchungen bleiben (Aufbewahrungspflicht). Im Mail-Verlauf wird die Empfängeradresse geleert. */
const BEREINIGT = ["gStrasse", "gPlz", "gOrt", "gLand", "gGeb", "gEmail", "gTel", "begleit", "hpNachricht"];
function bereinigung({ ext = {}, cores = [], maillog = {}, today }) {
  const grenze = add(today, -365), kern = new Map(cores.filter(c => c && c.id).map(c => [c.id, c])), aend = [], mail = [];
  const leer = v => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
  for (const [id, e] of Object.entries(ext || {})) {
    if (!e || typeof e !== "object") continue;
    const c = kern.get(id), last = [e.abreise, c && c.ab, e.created].filter(validIso).sort().pop();
    if (!last || last >= grenze) continue;
    const f = {};
    for (const k of BEREINIGT) if (!leer(e[k])) f[k] = Array.isArray(e[k]) ? [] : "";
    const ohneBuchung = !c && (e.channel || "direkt") === "direkt" && (e.abgelehnt || e.unverbindlich || ["anfrage", "angebot"].includes(e.status || "anfrage"));
    if (ohneBuchung) {
      if (e.gName && e.gName !== "Gelöschte Anfrage") f.gName = "Gelöschte Anfrage";
      for (const k of ["gFirma", "gFirmaAdr", "notizen", "sonder"]) if (!leer(e[k])) f[k] = "";
    } else if (typeof e.notizen === "string") {
      const n = e.notizen.split("\n").filter(z => !/^(Telefon|Nachricht des Gastes):/.test(z)).join("\n");
      if (n !== e.notizen) f.notizen = n;
    }
    if (!Object.keys(f).length) continue;
    f.datenGeloescht = today; aend.push({ id, f });
    const ml = maillog && maillog[id];
    if (Array.isArray(ml) && ml.some(x => x && x.an)) mail.push({ id, liste: ml.map(x => (x && x.an ? { ...x, an: "" } : x)) });
  }
  /* Antworten ohne Buchung („frei“) und Verlauf gelöschter Buchungen: Empfängeradresse nach 12 Monaten leeren */
  for (const [id, ml] of Object.entries(maillog || {})) {
    if ((ext || {})[id] || !Array.isArray(ml) || !ml.some(x => x && x.an && String(x.am || "").slice(0, 10) < grenze)) continue;
    mail.push({ id, liste: ml.map(x => (x && x.an && String(x.am || "").slice(0, 10) < grenze ? { ...x, an: "" } : x)) });
  }
  return { aend, mail };
}

/* ---------- E-Mail-Texte ---------- */
const LOC = { de: "de-DE", en: "en-GB", fr: "fr-FR", nl: "nl-NL" };
const fmtD = (s, l) => new Date(pd(s)).toLocaleDateString(LOC[l], { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtS = (s, l) => new Date(pd(s)).toLocaleDateString(LOC[l], { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const eur = (x, l) => new Intl.NumberFormat(LOC[l], { style: "currency", currency: "EUR" }).format(x);
const SIGN = "Patrick Morbach & Till Größges\nVulkaneifeloase · 54552 Üdersdorf\ninfo@fewo-vulkaneifeloase.de · https://fewo-vulkaneifeloase.de";

function mailGast(d, test) {
  const l = d.lang, q = d.q, T = (de, en, fr, nl) => ({ de, en, fr, nl })[l], C = l === "fr" ? "\u00a0:" : ":";
  const pers = T(`${d.erw} ${d.erw === 1 ? "Erwachsener" : "Erwachsene"}${d.kind ? `, ${d.kind} ${d.kind === 1 ? "Kind" : "Kinder"}` : ""}`,
    `${d.erw} adult${d.erw > 1 ? "s" : ""}${d.kind ? `, ${d.kind} child${d.kind > 1 ? "ren" : ""}` : ""}`,
    `${d.erw} adulte${d.erw > 1 ? "s" : ""}${d.kind ? `, ${d.kind} enfant${d.kind > 1 ? "s" : ""}` : ""}`,
    `${d.erw} volwassene${d.erw > 1 ? "n" : ""}${d.kind ? `, ${d.kind} kind${d.kind > 1 ? "eren" : ""}` : ""}`);
  const rate = d.nr ? T("Nicht erstattbar", "Non-refundable", "Non remboursable", "Niet restitueerbaar")
    : T(`Flexibel – kostenlos stornierbar bis ${fmtS(q.frei, l)}`, `Flexible – free cancellation until ${fmtS(q.frei, l)}`,
      `Flexible – annulation gratuite jusqu'au ${fmtS(q.frei, l)}`, `Flexibel – gratis annuleren tot en met ${fmtS(q.frei, l)}`);
  const vb = d.vb;
  const subject = (test ? "[TEST] " : "") + (vb ? T("Ihre Anfrage bei der Vulkaneifeloase", "Your enquiry at Vulkaneifeloase", "Votre demande à la Vulkaneifeloase", "Uw aanvraag bij de Vulkaneifeloase")
    : T("Ihre Buchung bei der Vulkaneifeloase", "Your booking at Vulkaneifeloase", "Votre réservation à la Vulkaneifeloase", "Uw boeking bij de Vulkaneifeloase")) + ` (${fmtS(d.a, l)} – ${fmtS(d.b, l)})`;
  const lines = [
    test ? T("DIES IST EIN TEST von der Test-Website. Es wurde nichts gebucht.", "THIS IS A TEST from the test website. Nothing has been booked.", "CECI EST UN TEST du site de test. Rien n'a été réservé.", "DIT IS EEN TEST van de testwebsite. Er is niets geboekt.") : null,
    test ? "" : null,
    T(`Guten Tag ${d.name},`, `Dear ${d.name},`, `Bonjour ${d.name},`, `Beste ${d.name},`), "",
    ...(vb ? [
      T("vielen Dank für Ihre unverbindliche Anfrage. Wir melden uns per E-Mail, meist noch am selben Tag.",
        "Thank you for your non-binding enquiry. We will get back to you by e-mail, usually on the same day.",
        "Merci pour votre demande sans engagement. Nous vous répondrons par e-mail, généralement le jour même.",
        "Hartelijk dank voor uw vrijblijvende aanvraag. We reageren per e-mail, meestal nog dezelfde dag."), "",
      T("Bitte beachten Sie: Das ist noch keine Buchung, und der Zeitraum ist noch nicht für Sie reserviert.",
        "Please note: this is not yet a booking, and the dates are not yet reserved for you.",
        "Attention : ce n'est pas encore une réservation, et les dates ne sont pas encore bloquées pour vous.",
        "Let op: dit is nog geen boeking en de periode is nog niet voor u gereserveerd."), "",
      T("Ihre Anfrage", "Your enquiry", "Votre demande", "Uw aanvraag") + C,
    ] : [
      T("vielen Dank für Ihre Buchung. Sie ist bei uns eingegangen und wir prüfen sie jetzt.",
        "Thank you for your booking. We have received it and are checking it now.",
        "Merci pour votre réservation. Nous l'avons bien reçue et la vérifions maintenant.",
        "Hartelijk dank voor uw boeking. We hebben hem ontvangen en controleren hem nu."), "",
      T("Ihre Angaben", "Your details", "Vos informations", "Uw gegevens") + C,
    ]),
    `${T("Anreise", "Arrival", "Arrivée", "Aankomst")}${C} ${fmtD(d.a, l)} (${T("17–22 Uhr", "5–10 pm", "17 h–22 h", "17–22 uur")})`,
    `${T("Abreise", "Departure", "Départ", "Vertrek")}${C} ${fmtD(d.b, l)} (${T("bis 14 Uhr", "by 2 pm", "avant 14 h", "tot 14 uur")})`,
    `${T("Gäste", "Guests", "Voyageurs", "Gasten")}${C} ${pers}`,
    `${T("Rate", "Rate", "Tarif", "Tarief")}${C} ${rate}`,
    d.sauna ? `${T("Sauna vorab", "Sauna booked", "Sauna réservé", "Sauna vooraf")}${C} ${d.sauna} ${T(d.sauna === 1 ? "Tag" : "Tage", d.sauna === 1 ? "day" : "days", d.sauna === 1 ? "jour" : "jours", d.sauna === 1 ? "dag" : "dagen")}` : null,
    d.hund ? T("Hund: angefragt – Freigabe und Preis sprechen wir vor der Bestätigung mit Ihnen ab, er ist im Gesamtpreis noch nicht enthalten", "Dog: requested – we will agree approval and price with you before confirming; it is not yet included in the total", "Chien : demandé – nous conviendrons avec vous de l'accord et du prix avant la confirmation ; il n'est pas encore inclus dans le total", "Hond: aangevraagd – toestemming en prijs spreken we vóór de bevestiging met u af; hij zit nog niet in de totaalprijs") : T("Haustiere: keine (nur auf Anfrage)", "Pets: none (only on request)", "Animaux : aucun (uniquement sur demande)", "Huisdieren: geen (alleen op aanvraag)"),
    `${vb ? T("Preis laut Homepage", "Price shown on our website", "Prix indiqué sur notre site", "Prijs volgens onze website") : T("Gesamtpreis", "Total price", "Prix total", "Totaalprijs")}${C} ${eur(q.total, l)}${d.beruf ? "" : T(" inkl. Gästebeitrag", " incl. guest contribution", " taxe de séjour incluse", " incl. toeristenbijdrage")}`, "",
    T("So geht es weiter", "What happens next", "La suite", "Hoe het verder gaat") + C,
    ...(vb ? [
      T("1. Wir beantworten Ihre Anfrage per E-Mail.", "1. We will answer your enquiry by e-mail.", "1. Nous répondons à votre demande par e-mail.", "1. We beantwoorden uw aanvraag per e-mail."),
      T("2. Wenn Sie buchen möchten, buchen Sie auf unserer Homepage mit „Zahlungspflichtig buchen“. In unserer Antwort finden Sie dafür einen Link, in dem Ihre Daten schon eingetragen sind.",
        "2. If you would like to book, please book on our website with “Book with obligation to pay”. Our reply will contain a link with your details already filled in.",
        "2. Si vous souhaitez réserver, réservez sur notre site avec « Réserver avec obligation de paiement ». Notre réponse contiendra un lien avec vos données déjà saisies.",
        "2. Wilt u boeken, boek dan op onze website met „Boeken met betalingsverplichting”. In ons antwoord staat daarvoor een link waarin uw gegevens al zijn ingevuld."),
      T("3. Erst mit unserer Bestätigung dieser Buchung ist sie verbindlich; danach erhalten Sie die Zahlungsinformationen.",
        "3. The booking only becomes binding with our confirmation; you will then receive the payment details.",
        "3. La réservation ne devient définitive qu'avec notre confirmation ; vous recevrez ensuite les informations de paiement.",
        "3. Pas met onze bevestiging is de boeking definitief; daarna ontvangt u de betaalgegevens."),
    ] : [
      T("1. Wir bestätigen Ihre Buchung per E-Mail, meist innerhalb eines Tages. Erst mit unserer Bestätigung ist sie verbindlich.",
        "1. We will confirm your booking by e-mail, usually within a day. It only becomes binding with our confirmation.",
        "1. Nous confirmons votre réservation par e-mail, en général sous 24 heures. Elle ne devient définitive qu'avec notre confirmation.",
        "1. We bevestigen uw boeking per e-mail, meestal binnen een dag. Pas met onze bevestiging is hij definitief."),
      T("2. Mit der Bestätigung erhalten Sie die Zahlungsinformationen, die genaue Adresse, den Link zum Online-Check-in und den Zugang zur digitalen Gästemappe.",
        "2. With the confirmation you will receive the payment details, the exact address, the link to online check-in and access to the digital guest folder.",
        "2. Avec la confirmation, vous recevrez les informations de paiement, l'adresse exacte, le lien d'enregistrement en ligne et l'accès au livret d'accueil numérique.",
        "2. Met de bevestiging ontvangt u de betaalgegevens, het exacte adres, de link voor online inchecken en toegang tot de digitale gastenmap."),
    ]), "",
    vb ? null : T("Es gelten unsere Mietbedingungen, die Sie bei der Buchung akzeptiert haben. Sie können sie hier ansehen, ausdrucken oder speichern:",
      "Our rental terms, which you accepted when booking, apply. You can view, print or save them here:",
      "Nos conditions de location, que vous avez acceptées lors de la réservation, s'appliquent. Vous pouvez les consulter, les imprimer ou les enregistrer ici :",
      "Onze huurvoorwaarden, die u bij het boeken heeft geaccepteerd, zijn van toepassing. U kunt ze hier bekijken, afdrukken of opslaan:"),
    vb ? null : `${test ? "https://fewo-vulkaneifeloase-test.web.app" : "https://fewo-vulkaneifeloase.de"}/#mietbedingungen`, vb ? null : "",
    T("Bei Fragen antworten Sie einfach auf diese E-Mail.", "If you have any questions, simply reply to this e-mail.", "Pour toute question, répondez simplement à cet e-mail.", "Heeft u vragen? Beantwoord dan gewoon deze e-mail."), "",
    T("Herzliche Grüße", "Kind regards", "Bien cordialement", "Hartelijke groet"), SIGN,
  ];
  return { subject, text: lines.filter(x => x !== null).join("\n") };
}

function mailHost(d, { test, id, appUrl, vorher }) {
  const q = d.q, kurz = x => new Date(pd(x)).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  const subject = `${test ? "[TEST] " : ""}${d.vb ? "Unverbindliche Anfrage" : "Neue Buchung"} über die Homepage: ${fmtS(d.a, "de")}–${fmtS(d.b, "de")}, ${d.name}`;
  const pers = `${d.erw} ${d.erw === 1 ? "Erwachsener" : "Erwachsene"}${d.kind ? `, ${d.kind} ${d.kind === 1 ? "Kind" : "Kinder"}` : ""}`;
  const SPR = { de: "Deutsch", en: "Englisch", fr: "Französisch", nl: "Niederländisch" };
  const text = [
    test ? "TEST von der Test-Website – zum Ausprobieren gern bestätigen, danach löschen. Kommt nie ins Haushaltsbuch." : null,
    test ? "" : null,
    d.vb ? `${d.name} fragt unverbindlich an – noch KEINE Buchung, der Zeitraum ist nicht blockiert.`
      : `${d.name} hat zahlungspflichtig gebucht. Verbindlich wird es erst mit eurer Bestätigung.`,
    vorher && vorher.length ? "Hatte vorher unverbindlich angefragt – diese Anfrage wurde automatisch geschlossen." : null, "",
    `➜ ${d.vb ? "Antworten" : "Bestätigen oder ablehnen"}: ${appUrl}#buchung=${id}`, "",
    "AUFENTHALT",
    `${kurz(d.a)}${d.ankunft ? ` (ca. ${d.ankunft} Uhr)` : ""} bis ${kurz(d.b)} · ${q.n} ${q.n === 1 ? "Nacht" : "Nächte"}`,
    pers,
    d.sauna ? `Sauna: ${d.sauna} ${d.sauna === 1 ? "Tag" : "Tage"} vorab gebucht` : null,
    d.hund ? "Hund angefragt – Freigabe und Preis vorher absprechen" : "Keine Haustiere (nur auf Anfrage)",
    d.eauto ? "E-Auto laden angefragt" : null,
    d.beruf ? `Beruflich: ${d.firma.replace(/\n/g, ", ")}` : null,
    d.vb ? null : (d.stamm ? "War schon einmal da (kontaktlos möglich)" : "Erster Besuch – persönlich begrüßen"), "",
    "PREIS",
    `${eur(q.total, "de")} gesamt`,
    `Unterkunft ${eur(q.acc, "de")} · Gästebeitrag ${eur(q.gb, "de")}${q.sauna ? ` · Sauna ${eur(q.sauna, "de")}` : ""}${q.dog ? ` · Hund ${eur(q.dog, "de")}` : ""}`,
    d.nr ? "Nicht erstattbar" : `Flexibel – kostenlos stornierbar bis ${fmtS(q.frei, "de")}`,
    Math.abs(d.total - q.total) > 0.5 ? `ACHTUNG: Die Seite hat ${eur(d.total, "de")} angezeigt.` : null, "",
    "GAST",
    d.name,
    d.adr ? d.adr : null,
    d.land || null,
    d.email,
    d.tel || null,
    `Sprache: ${SPR[d.lang] || d.lang.toUpperCase()}`,
    d.msg ? "" : null, d.msg ? "NACHRICHT" : null, d.msg || null, "",
    "Bitte nicht aus dem privaten Postfach antworten – sonst sieht der Gast eure private Adresse. Antworten immer über das Verwaltungsprogramm (geht über info@).",
    `Nr. ${id}`,
  ];
  return { subject, text: text.filter(x => x !== null).join("\n") };
}

function antwortLink(appUrl, d) {
  return `${appUrl}#antwort=${encodeURIComponent(JSON.stringify({ an: d.email, n: d.name, l: d.lang, m: d.msg.slice(0, 600) }))}`;
}
function mailKontakt(d, test, appUrl) {
  return { subject: `${test ? "[TEST] " : ""}Kontaktformular: ${d.name}`,
    text: [test ? "TEST von der Test-Website." : null, test ? "" : null, `Von: ${d.name} <${d.email}> (Sprache ${d.lang.toUpperCase()})`, "", d.msg, "",
      `Antworten (öffnet das Verwaltungsprogramm mit fertigem Entwurf): ${antwortLink(appUrl || "", d)}`, "",
      "Bitte nicht aus dem privaten Postfach antworten – sonst sieht der Gast eure private Adresse. Antworten immer über das Verwaltungsprogramm (geht über info@)."].filter(x => x !== null).join("\n") };
}

/* Puffer in Stücke teilen (nächtliche Sicherung) */
const stuecke = (buf, max) => { const r = []; for (let i = 0; i < buf.length; i += max) r.push(buf.subarray(i, i + max)); return r; };

module.exports = { stuecke, angebotOffen, adresse, exportBelegt, icsText, icsTestEv, parseIcs, importUrlOk, istBuchung, eigeneMerken, eigeneListe, ohneEcho, plattformEreignisse, ECHO_STD, P, preiseAus, preiseOeffentlich, kalenderEintraege, meldeFaellig, bereinigung, mailMelde, flagge, ankunftKurz, r2, add, diff, heute, validIso, privat, saunaPrice, quote, belegt, frei, txt, pruefeAnfrage, pruefeKontakt,
  CODE_ABC, normCode, pinNach, newId, pruefeGb, gbBuchung, gbOeffentlich, mailGbHost, GB_TAGE, offeneFragen, extRecord, mailGast, mailHost, mailKontakt, antwortLink, pruefeMail, postEintrag, postBekannt, postZuordnen, ohneZitat, POST_TAGE };
