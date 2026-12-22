"use strict";
/* Baut aus site/ die öffentliche Homepage nach live/ (macht der Workflow bei jedem Hochladen; live/ steht in .gitignore).
   site/ bleibt die Test-Website (noindex). Unterschiede live: kein Test-Hinweis, je Sprache eine eigene Adresse
   (/ = Deutsch, /en, /fr, /nl) mit fertig übersetztem HTML, Titel, Beschreibung, hreflang, strukturierte Daten, Sitemap. */
const fs = require("fs"), path = require("path");
const SITE = path.join(__dirname, "site"), OUT = path.join(__dirname, "live"), BASE = "https://fewo-vulkaneifeloase.de";
const LANGS = ["de", "en", "fr", "nl"], PFAD = { de: "/", en: "/en", fr: "/fr", nl: "/nl" };
const TITEL = {
  de: "Ferienwohnung mit Sauna in Üdersdorf bei Daun, Eifel | Vulkaneifeloase",
  en: "Holiday apartment with sauna near Daun, Eifel | Vulkaneifeloase",
  fr: "Appartement de vacances avec sauna, Eifel, Daun | Vulkaneifeloase",
  nl: "Vakantieappartement met sauna bij Daun, Eifel | Vulkaneifeloase" };
const TEXT = {
  de: "Ferienwohnung für bis zu 3 Gäste in der Vulkaneifel: rund 80 m², 2 Schlafzimmer, Garten, eigener Eingang und private Sauna (optional). Direkt beim Gastgeber buchen.",
  en: "Holiday apartment for up to 3 guests in the Volcanic Eifel: about 80 m², 2 bedrooms, garden, own entrance and private sauna (optional). Book directly with the hosts.",
  fr: "Appartement de vacances pour 3 personnes maximum dans l'Eifel volcanique : env. 80 m², 2 chambres, jardin, entrée privée et sauna privé (en option). Réservation directe.",
  nl: "Vakantieappartement voor maximaal 3 gasten in de Vulkaaneifel: ca. 80 m², 2 slaapkamers, tuin, eigen ingang en privésauna (optioneel). Boek direct bij de gastheren." };
const attr = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

global.window = {}; require(path.join(SITE, "i18n.js")); const ST = global.window.T_STATIC;
let html = fs.readFileSync(path.join(SITE, "index.html"), "utf8");

/* Element ab Position p (Anfang des Tags) samt passendem Ende finden */
function element(s, p) {
  const auf = /^<([a-zA-Z0-9]+)[^>]*>/.exec(s.slice(p)); if (!auf) throw new Error("Tag nicht erkannt: " + s.slice(p, p + 80));
  const re = new RegExp(`<(/?)${auf[1]}\\b[^>]*>`, "g"); re.lastIndex = p; let tiefe = 0, m;
  while ((m = re.exec(s))) { tiefe += m[1] ? -1 : 1; if (!tiefe) return { a: p, i0: p + auf[0].length, i1: m.index, b: re.lastIndex }; }
  throw new Error("Kein Ende für " + auf[0]);
}
const stelle = (s, k) => { const i = s.indexOf(`data-t="${k}"`); return i < 0 ? -1 : s.lastIndexOf("<", i); };
/* nur für die Testversion gedachte Elemente entfernen */
for (const k of ["testbar", "m_test", "gb_test"]) { const p = stelle(html, k); if (p < 0) throw new Error("fehlt: " + k); const e = element(html, p); html = html.slice(0, e.a) + html.slice(e.b); }
for (let p; (p = stelle(html, "k_demo")) >= 0;) { const e = element(html, p); html = html.slice(0, e.a) + html.slice(e.a, e.i0).replace("k_demo", "k_min") + "Mindestaufenthalt 2 Nächte." + html.slice(e.i1); }

/* deutsche Texte für den Sprachwechsel auf den übersetzten Seiten */
const DE = {};
for (const m of html.matchAll(/data-t="([^"]+)"/g)) { const e = element(html, html.lastIndexOf("<", m.index)); DE[m[1]] = html.slice(e.i0, e.i1); }
for (const m of html.matchAll(/<[^>]*data-tp="([^"]+)"[^>]*>/g)) DE[m[1]] = /placeholder="([^"]*)"/.exec(m[0])[1];

const daten = l => JSON.stringify({
  "@context": "https://schema.org", "@type": "LodgingBusiness", "@id": BASE + "/#unterkunft", name: "Vulkaneifeloase", url: BASE + PFAD[l], description: TEXT[l], inLanguage: l,
  image: ["u07", "w01", "w02", "w03", "w04", "w05", "w06", "w07", "w08"].map(x => `${BASE}/img/${x}.jpg`), email: "info@fewo-vulkaneifeloase.de",
  address: { "@type": "PostalAddress", postalCode: "54552", addressLocality: "Üdersdorf", addressRegion: "Rheinland-Pfalz", addressCountry: "DE" },
  checkinTime: "17:00", checkoutTime: "14:00", petsAllowed: false,
  amenityFeature: ["Sauna", "WLAN", "Garten", "Kostenloser Parkplatz", "Küche"].map(name => ({ "@type": "LocationFeatureSpecification", name, value: true })),
  containsPlace: { "@type": "Apartment", name: "Vulkaneifeloase", numberOfBedrooms: 2, numberOfBathroomsTotal: 1, occupancy: { "@type": "QuantitativeValue", maxValue: 3 }, floorSize: { "@type": "QuantitativeValue", value: 80, unitCode: "MTK" } },
}).replace(/</g, "\\u003c");

function seite(l) {
  let s = html;
  if (l !== "de") {
    const n = LANGS.indexOf(l) - 1, tr = k => (ST[k] || [])[n] ?? DE[k];
    for (const k of Object.keys(DE)) {
      let ab = 0;
      for (let i; (i = s.indexOf(`data-t="${k}"`, ab)) >= 0;) { const e = element(s, s.lastIndexOf("<", i)); s = s.slice(0, e.i0) + tr(k) + s.slice(e.i1); ab = e.i0; }
    }
    s = s.replace(/<[^>]*data-tp="([^"]+)"[^>]*>/g, (x, k) => x.replace(/placeholder="[^"]*"/, () => `placeholder="${attr(tr(k))}"`)).replace('<html lang="de">', `<html lang="${l}">`);
  }
  const kopf = [`<title>${attr(TITEL[l])}</title>`, /* Google Search Console: nicht entfernen */ `<meta name="google-site-verification" content="Fk_FwkRVplG3nS2BzA2L1jNXS5NAIs_YmbOC2_eJBGA">`, `<meta name="description" content="${attr(TEXT[l])}">`, `<link rel="canonical" href="${BASE}${PFAD[l]}">`,
    ...LANGS.map(x => `<link rel="alternate" hreflang="${x}" href="${BASE}${PFAD[x]}">`), `<link rel="alternate" hreflang="x-default" href="${BASE}/">`,
    `<meta property="og:type" content="website">`, `<meta property="og:site_name" content="Vulkaneifeloase">`, `<meta property="og:title" content="${attr(TITEL[l])}">`,
    `<meta property="og:description" content="${attr(TEXT[l])}">`, `<meta property="og:url" content="${BASE}${PFAD[l]}">`, `<meta property="og:image" content="${BASE}/img/u07.jpg">`,
    `<meta property="og:locale" content="${{ de: "de_DE", en: "en_GB", fr: "fr_FR", nl: "nl_NL" }[l]}">`, `<script type="application/ld+json">${daten(l)}</script>`].join("\n");
  const vor = s.length;
  s = s.replace(/<meta name="robots"[^>]*>\n/, "").replace(/<title>[^<]*<\/title>/, () => kopf).replace('<script src="i18n.js">', '<script src="de.js"></script>\n<script src="i18n.js">');
  if (s.length <= vor || !s.includes('src="de.js"')) throw new Error("Kopf nicht ersetzt");
  if (/noindex|Testversion|Test-Website|EIFEL<|VEO-TEST/.test(s)) throw new Error("Test-Hinweis noch in der Seite " + l);
  return s;
}

fs.rmSync(OUT, { recursive: true, force: true }); fs.cpSync(SITE, OUT, { recursive: true, filter: p => !/mappe\.js$/.test(p) });
fs.writeFileSync(path.join(OUT, "de.js"), "window.DE_TXT=" + JSON.stringify(DE) + ";\nwindow.VEO_PFAD=" + JSON.stringify(PFAD) + ";\nwindow.VEO_TITEL=" + JSON.stringify(TITEL) + ";\n");
for (const l of LANGS) fs.writeFileSync(path.join(OUT, l === "de" ? "index.html" : l + ".html"), seite(l));
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nDisallow: /api/\n\nSitemap: ${BASE}/sitemap.xml\n`);
const alt = LANGS.map(x => `<xhtml:link rel="alternate" hreflang="${x}" href="${BASE}${PFAD[x]}"/>`).join("") + `<xhtml:link rel="alternate" hreflang="x-default" href="${BASE}/"/>`;
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${LANGS.map(l => `<url><loc>${BASE}${PFAD[l]}</loc>${alt}</url>`).join("\n")}\n</urlset>\n`);
console.log("live/ gebaut:", LANGS.map(l => PFAD[l]).join(" "));
