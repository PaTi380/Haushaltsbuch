# Haushaltsbuch Till & Patrick – Projektwissen für Claude

> **An Claude:** Diese Datei enthält alles, was du brauchst, um an dieser App weiterzuarbeiten, auch ohne den früheren Chatverlauf. Lies sie ganz, bevor du etwas änderst. Antworte Till auf **Deutsch**, kurz und verständlich (er ist kein Programmierer). Wenn GitHub verknüpft ist, lade Änderungen selbst ins Repository `pati380/Haushaltsbuch` hoch (Branch `main`, GitHub Pages veröffentlicht automatisch); sonst liefere die fertigen Dateien (`index.html` bzw. `fewo.html`), die er hochlädt.

## 1. Worum es geht

Haushaltsbuch für den Zwei-Personen-Haushalt **Till** und **Patrick** in Üdersdorf (Eifel). Es ersetzt/ergänzt Tills Excel „Finanzierungspläne“ (.xlsm mit Makros). Die App kann diese Excel inkl. Makros wieder exportieren.

Inhalte: Monatsplanung je Person (Girokonto, Tagesgeld), gemeinsames Haushaltskonto mit Rücklagen, Budgets Essen/Sonstiges, Ferienwohnung (Buchungen, Urlaubskonto, Gästebeitrag), Kredite (Sparda-Hauskredit, ING-Gemeinschaftskredit, Bausparvertrag, Szenario Ablösung durch Tills Mutter), Vermögen (ETF, Gold), Stromkonto, Ausblick bis 2040 mit „Was wäre wenn“, KI-Schnelleingabe.

## 2. Betrieb (wo läuft was)

| Teil | Wo | Zweck |
|---|---|---|
| App | GitHub Pages, Konto **pati380** (Repository laut Einrichtung `haushaltsbuch`) → `https://pati380.github.io/…` | statische Dateien: `index.html`, `config.js`, `vorlage.js`, `manifest.json`, `icon.svg` |
| Daten | Firebase-Projekt **haushaltsbuch-b4f70**, Firestore (europe-west3), Anmeldung mit Google | alle Daten, Echtzeit-Sync zwischen Handy/PC und zwischen Till und Patrick |
| Zugriff | Firestore-Regeln (`2_Firebase/firestore-regeln.txt`) | nur die freigegebenen Google-Adressen dürfen lesen/schreiben |
| KI | Gemini (Google AI Studio, eigener Schlüssel) oder Claude-API; Schlüssel liegt in Firestore `privat/ki` | Schnelleingabe, Buchung auslesen, Fragen/Was-wäre-wenn |
| Live-Daten | Die App holt täglich Goldpreis (gold-api.com + frankfurter EUR-Kurs) → `config/live` | Goldpreis automatisch |

`config.js` enthält die Firebase-Web-Konfiguration (öffentlich, kein Geheimnis). **Nie neu erzeugen/überschreiben**, außer das Firebase-Projekt ändert sich.

Updates einspielen: nur die neue `index.html` im GitHub-Repository hochladen (Add file → Upload files → Commit). Nach ~1 Minute online. Datenbank bleibt unberührt.

Frühere Artifact-Version auf claude.ai (Datenspeicher nur mit Pro) ist abgelöst.

## 3. Quellcode und Build

Ordner `3_Quellcode/`. Kein Framework, kein npm. Alles wird zu **einer** HTML-Datei zusammengesetzt:

```
bash 3_Quellcode/build.sh   → 1_App-fuer-GitHub/index.html  (+ 3_Quellcode/testversion.html)
```

Reihenfolge der Skripte (wichtig, ein gemeinsamer Scope): `core.js views1.js fewo.js views2.js views3.js whatif.js strom.js backup.js export.js mig.js hilfe.js main.js`. `fb.js` steht davor in einem eigenen `<script>` im `<head>` (Firebase-Adapter).

| Datei | Inhalt |
|---|---|
| `style.css`, `extra.css` | Design (Farb-Token in `:root`, hell/dunkel). Neue Regeln unten an `extra.css` anhängen. |
| `body.html` | HTML-Gerüst aller Reiter (`<section id="p-…">`), Intro-Animation (Buch). |
| `core.js` | Zustand `S`, Grundbeträge/Formeln (`gv`, `gn`, `vars`, `compileF`, `entryVal`), Monatsrechnung `calcAll`, fortgeschriebene Monate (`fillVirtual`), eigene Posten (`injectCustom`), Speichern mit Rückgängig (`save`, `savePlan`, `setGrund`), Diagramme (`lineChart`, `barChart`), `kpi`. |
| `views1.js` | Reiter **Übersicht** (`rHeute`: Budgets, Überweisung, Kontostände, FeWo-Gutschrift) und **Monat** (`rMonat`, Festschreiben, Abschließen, Tendenz, echtes Gehalt), **Schnelleingabe** (KI-Prompt + Aktionen). |
| `fewo.js` | Ferienwohnung: Buchungen, Gebühren (Booking/Airbnb), Gästebeitrag, Urlaubskonto, Auszahlungs-Zettel, KI-Auslesen. |
| `views2.js` | **Kredite** (Sparda-Tilgungsplan, ING, Bauspar), **Vermögen**, **Einstellungen** (Grundbeträge in Spalten Till/Patrick/Gemeinsam, neue Posten, Budgets, FeWo-Regeln). |
| `views3.js` | **Ausblick**: Phasen („was sich dauerhaft ändert“), Kontoverlauf-Diagramm, Rücklagen, Ereignisse, Wirkungsdialog `askGrund`/`impact`. |
| `whatif.js` | „Fragen & Was wäre wenn“ (KI + Durchrechnen ohne Speichern). |
| `strom.js` | Stromkonto (Plan/Echt-Verbrauch, Jahre 2027–2040). PV-Modell ist deaktiviert (Karte entfernt). |
| `backup.js` | Sicherung speichern/wiederherstellen (JSON aller Firestore-Dokumente). |
| `export.js` | Excel-Export (.xlsm) auf Basis `vorlage.js` (Base64 der Original-Excel inkl. Makros). |
| `hilfe.js` | Hilfe-Karte ganz unten in den Einstellungen: `HILFE` = Bedienungsanleitung in Abschnitten (Klapp-Liste + Wissen für die KI-Frage). **Bei jeder neuen oder geänderten Funktion hier den passenden Abschnitt aktualisieren.** |
| `mig.js` | Einmalige Datenumstellungen (Flags in `config/einstellungen.mig`). |
| `main.js` | Start, Firestore-Listener, Reiter-Umschaltung, `render()`. |
| `fb.js` | Adapter `window.claude.use('db'|'downloads'|'sample')` auf Firebase/Gemini/Claude-API, Login-Seite, Karte „KI-Zugang“ in den Einstellungen. |
| `mock.js`, `testdaten.js` | Nur für die Testversion (Datenbank im Speicher, Beispieldaten). |

**Stolperfallen**
- `core.js` … `main.js` laufen in einer IIFE. Globale Hilfen zum Testen: `window.__S` (Zustand), `window.__goto('JJJJ-MM')`.
- Grundbetrag-Objekte haben ein Feld **`c`** = Excel-Zelle (z. B. `"D2"`). Eigene Posten nutzen deshalb **`cu`**, nie `c`.
- Eingaben werden nicht neu gezeichnet, solange sie den Fokus haben (`contains(document.activeElement)`); nach Aktionen ggf. `document.activeElement.blur()`.
- Nach jeder Änderung: `bash build.sh` und im Browser (Playwright) testen: keine `pageerror`, Reiter durchklicken, Handy-Breite 390 px ohne horizontales Scrollen.

## 4. Datenmodell (Firestore)

| Pfad | Inhalt |
|---|---|
| `plan/JJJJ-MM` | Monatsplan `{TILL:{C,E,I,K,…}, PATRICK:{…}, HAUS:{G,I}, zu, zuAm, gold, notiz}` |
| `budget/JJJJ-MM` | `{e:[…], s:[…]}` Einkäufe Essen/Sonstiges `{id,b,n,w}` |
| `fewo/JJJJ` | `{b:[Buchung…]}`; `fewo/alt` Altbestand |
| `config/grund` | `{items:[{k,l,g,v,hist?,fmt?,am?,bis?,cu?}]}` Grundbeträge |
| `config/archiv` | Kontostände bis Sep 2026 aus der Excel `{TILL:{ym:[giro,tg,null,gesamt]},PATRICK,HAUS:{ym:[k]},start}` |
| `config/kredit` | `{sparda:{stand,standNach,zins,rate,sonder,szenario},ing:{betrag,zins,rate,sonder,ziel},bauspar:{summe,saldo,stand,monat,zuteilProz,alsSonder}}` |
| `config/urlaub`, `config/strom`, `config/budget`, `config/einstellungen`, `config/steuer`, `config/live` | Urlaubskonto, Stromkonto `{start,m:{ym:{spar,verbrauch,ist,verg}}}`, Budget-Regeln (`dauerauftrag`, `sonstAbzug`), Einstellungen (`fewo`-Regeln, `mig`), Steuer, Live-Gold |
| `privat/ki` | `{anbieter:'gemini'|'claude', key, model}` – **nicht** in der Sicherung |

**Monatsblöcke:** Person: `C` Girokonto-Ausgaben, `E` Girokonto-Eingänge, `I` Tagesgeld-Entnahmen, `K` Tagesgeld-Einzahlungen. Haus: `G` Abbuchungen, `I` Einzahlungen (Anteile Till/Patrick je Hälfte).
Eintrag: `{l, v, f?, fest?, p?, lk?, fix?, gk?, _c?, cm?}`
- `f` Formel wie in Excel, z. B. `='Dashboard (Patrick, Till)'!$C$19`, `=Pausch_Till`, `=IF(DATE(2028,4,1)>=Gemeinschaftskredit_Start,Gemeinschaftskredit,0)`. Variablen in `vars()`.
- `=GIROAUSGLEICH`: automatisch so viel, dass das Girokonto auf 0 endet. Festschreiben (📌) setzt `v`, `fix=Datum` und `snap:{am,giro,tg}` im Personenblock → daraus die **Tendenz** „mehr/weniger ausgegeben als geplant“. ↺ löst.
- `=RESTGEHALT` in `K`: Gehalt − Giroausgleich; fehlt Geld, erscheint „vom Tagesgeld / ans Girokonto“.
- `p`: aus der Pauschale bezahlt → Pauschale schrumpft entsprechend.
- `lk`: verknüpfte Tagesgeld→Giro→Ausgabe-Paare.
- Personenblock kann `gehIst` (echtes Gehalt dieses Monats), `etfIst` (echter Depotwert) haben.
- `Abgleich Kontostand`: Differenz zum echten Kontostand beim Monatsende-Abgleich.

**Abschließen** (je Block Till/Patrick/Haushaltskonto einzeln, `blk.zu`; alle drei → `P.zu`): alle Formeln werden zu festen Werten, `zu:true`, `zuAm`, `gold` (Goldpreis zu dem Zeitpunkt). Abgeschlossene Monate ändern sich nicht mehr durch Grundbeträge/Goldpreis.

**Fortgeschriebene Monate (2033–2040):** existieren nicht in Firestore; `fillVirtual()` kopiert jeweils denselben Monat des Vorjahres (Flag `_virt`), passt `DATE(…)` an, lässt Gemeinschaftskredit nach der letzten ING-Rate weg. Wird so ein Monat geändert, wird er normal gespeichert.

**Eigene Posten** (Einstellungen → „+ Neuer Posten“): Grundbetrag mit `cu:{art:'aus'|'ein', rh:'m'|'j', ab, an?, lg?}` und optional `bis`. `injectCustom()` setzt bei jeder Rechnung Einträge `{gk,_c:1}` ans Ende der passenden Liste (nicht gespeichert; `savePlan` entfernt `_c`). Gemeinsame Posten laufen über `HAUS.G` und erhöhen die Anteile (Variable `J20`). Beim Abschließen werden sie als `{fest:true, cm:1}` fest übernommen. Beispiel: „Rückgabe an Till“ 300 €/Monat bis 01/2027 mit Gegenbuchung „Rückgabe von Patrick“ bei Till.

**Grundbeträge:** `hist:[{ab,v}]` = Änderung ab Monat; `bis` = danach 0; Löschen = überall 0 (offene Monate). Verknüpft: `h_tilgung` ↔ `kredit.sparda.rate`, `ing_rate` ↔ `kredit.ing.rate`, `s_pauschale` → Strom-Anteile.

## 5. Fachliche Regeln (von Till festgelegt)

- Tills Gehalt: netto 2.837,96 € − IGBCE-Beitrag (Grundbetrag `t_igbce`, 41,91 €) = 2.796,05 €. Patricks Gehalt schwankt (Spesen) → pro Monat „echtes Gehalt“ eintragbar, Planung nutzt festes Gehalt.
- Haushaltskonto: Jahres-/Quartalsposten werden monatlich angespart; Wasserabgabe und Grundsteuer gehen per Dauerauftrag (zählen nicht zur Überweisung Haushalt→Giro). Grundsteuer 401,16 €/Jahr in 4 Raten (15.02., 15.05., 15.08., 15.11.). Wasser: Abschlag 2026 = 721,94 € (Feb 181,94 €, sonst 180 €); Grundbetrag steht auf 812,70 € (inkl. Nachzahlung 2025) – Till entscheidet, ob er ihn senkt.
- Essen-Budget = `h_essen`; Sonstiges = `h_s_frei` − 100 € (Kredit-Sparen) bis 04/2027. Ausgleich mit Minusbetrag; mit „Wer“ auch beim Girokonto der Person.
- Ferienwohnung – Bargeld vor Ort (`barUrlaub`): `true`/leer = wie Auszahlung aufteilen (Spartopf + Urlaubskonto), `'voll'` = komplett aufs Urlaubskonto ohne Spartopf-Abzug, `false` = bleibt außen vor.
- „Haus, sonst.“ (Till/Patrick) und „Anteil Till/Patrick“ hängen per Formel an `D_C19`/`D_D19` (Summe aller Haus-Grundbeträge / 2). Okt–Dez 2026 haben aus der Excel einen festen Zuschlag (+63,32 €) in der Formel.
- Ferienwohnung: Gästebeitrag nur für Erwachsene (Kinder zählen bei Gästen mit), Spartopf 30 % + 5 €, Rest aufs Urlaubskonto. Auszahlung Booking 2 Tage nach Abreise, Airbnb 2 Tage nach Anreise.
- Sparda: Zinsbindung bis 03/2053, Sondertilgungen max. 17.250 €/Jahr; „Rate Sondertilgung Haus“ in den Plänen wird als Sondertilgung (Jahresende) gerechnet. Bausparvertrag kann bei Zuteilung als Sondertilgung genutzt werden.
- ING-Gemeinschaftskredit: Rate je zur Hälfte, erste Rate 11/2026, Ende laut Plan 10/2036.
- Barbeträge der Ferienwohnung werden **nicht** aus der Steuer-Übersicht herausgerechnet (bewusste Ablehnung, nicht umbauen).
- Farben: Till blau (`--till`), Patrick orange (`--pat`), gemeinsam grün (`--gem`), Gold/Anlagen goldene Kästen, Sparda blau, ING orange, Bausparen gelb.
- Stil: kurze, verständliche Texte; keine Fachsprache; Beträge deutsch formatiert; alles muss am Handy gut gehen.

## 6. Wenn Till mit einer Änderung kommt

0. **Versionsnummer** in `core.js` (`APPV={nr,datum}`): **nur an einem neuen Tag** hochzählen (z. B. 2.0 → 2.1) und das Datum anpassen. Alle Änderungen am selben Tag bleiben unter derselben Nummer. Die Nummer steht oben in der App und in Einstellungen → App.

1. ZIP entpacken, `3_Quellcode` bearbeiten (nie direkt die gebaute `index.html`).
2. Bei Datenänderungen in bestehenden Dokumenten: einmalige Umstellung in `mig.js` mit neuem Flag, idempotent, abgeschlossene Monate (`zu`) nicht anfassen.
3. `bash build.sh`, testen (Testversion `testversion.html` öffnet ohne Firebase).
4. Till die neue `1_App-fuer-GitHub/index.html` geben (+ Hinweis: vorher „Sicherung speichern“). Idealerweise auch ein aktualisiertes ZIP inkl. dieser Datei (Abschnitt 7 ergänzen).
5. Wenn Till eine Sicherungsdatei (`Haushaltsbuch-Sicherung-….json`) mitschickt: das ist der aktuelle Datenstand (`docs` = Firestore-Dokumente) – daraus kann man z. B. Testdaten machen (`window.__SEED={...docs}` in `testdaten.js`).

## 7. Änderungsverlauf (Kurzfassung)

- 09/2026: Umzug von claude.ai-Artifact auf GitHub Pages + Firebase, KI über Gemini.
- 27.09.2026: Übersicht (statt „Heute“) mit Tendenz, FeWo-Gutschrift-Kachel; Festschreiben deutlich sichtbar; Plan bis 2040; Kredite-Karten + Filter; Vermögen/Strom-Filter; Einstellungen in Spalten mit Gruppen, eigene Posten, Ende/Entfernen; echtes Gehalt je Monat; Stromkonto Plan/Echt; September 2026 als Monat ergänzt; Grundsteuer-Februarrate ergänzt; Goldpreis gilt überall außer in abgeschlossenen Monaten. Gemini weicht bei Überlastung automatisch auf 3.7/3.6/3.5 Flash aus. Excel-Export überspringt eigene Posten bei den Grundbeträgen.
- **Version 2.0 (28.09.2026)** – erste Version nach dem Umzug, die live geht (Zwischenstände 1.5–2.3 waren nur Testversionen). Enthält u. a.: Versionsanzeige (`APPV` in core.js; erst an einem neuen Tag hochzählen, z. B. 2.1); FeWo-Bargeld-Modus (aufteilen/komplett/nicht); Zettel mit Brutto oben, alle Beträge antippbar (`J`, `gb`/`gbM`, `spO`, `uO`, Brutto via `bm`), Buchungen > 14 Tage nach Abreise nur lesbar, Hinweis bei vergessenem Kind; Monatsabschluss je Block (`blk.zu`, alle drei → `P.zu`, Helfer `bzu`); „Haus, sonst.“/Anteile Okt–Dez 2026 an Grundbeträge gekoppelt (+63,315 € Heizöl-Zuschlag); Grundsteuer-Aprilrate aus Excel entfernt; IGBCE als Grundbetrag `t_igbce`; Sicherungs-Erinnerung (`config/sicherung`); Excel-Export bis 2040 (`extendBlocks`, Strom-Tabelle erweitert); Wasser-Abschlag `h_wasser_ab`, ADAC verknüpft.
- **Bescheide (Wasser, Grundsteuer):** `item.bsch={JJJJ:{f,r}}` auf `h_wasser` bzw. `h_grundst`. Ab Februar des Jahres: Raten = f (Feb) / r (Mai, Aug, Nov) über `rateOf()` (Variablen `Wasser_Abschlag`, `Grundsteuer_Rate`, Einträge per `mig.gstrate` umgestellt); Ansparen fürs Folgejahr `annOf()` = Gesamtbetrag laut Bescheid (f + 3 × r), Januar wird in `vjRate()` verrechnet; Ausgleich `bsAusgleich()`: im Vorjahr angespart vs. zu zahlen → im Februar je Hälfte als Zeilen bei Till/Patrick (C) und Haushaltskonto (I) („Nachzahlung … (Anteil)“ bzw. „übrig vom Ansparen …“, negativ), eingesetzt von `injectBescheid()` (nicht gespeichert, wie eigene Posten). Rücklagen-Balken für Wasser/Grundsteuer: Vorjahres-Ansparung Jan–Dez. Eingabe: Einstellungen → Gemeinsam → „📄 Bescheide“ oder Schnelleingabe (art `bescheid`).
- **Neue Jahresbeiträge** (Wohngebäude, Hausrat, Haftpflicht, Abfall, ADAC; `BSJ`): `item.bsch={JJJJ:{j:Jahresbetrag, ab:'JJJJ-MM' Fälligkeit}}`; `gv()` liefert ab `ab` den neuen Betrag (Zahlung + Ansparen danach). Ausgleich `bjAusgleich()` = neuer Betrag − in den 12 Monaten davor Angespartes, je Hälfte im Fälligkeitsmonat (gleiche Zeilen wie oben). Schnelleingabe art `beitrag`.
- Außerdem in 2.0: Monatsauswahl per Kalender (Klick auf den Monatsnamen, `mPick`); Übersicht zeigt „Haus, sonst.“ je Person und die nächste Änderung mit Grund (`hausInfo`, `hsOf`, `jOf` = J-Werte eines Monats); Überweisungsliste zeigt Daueraufträge ausgegraut; Einstellungen: Summe „Haus, sonst.“ in Gemeinsam, keine Anzahlen an Gruppen, Goldpreis unter den Bescheiden (tägliche Aktualisierung über fb.js → `config/live`).

## Textbefehle ohne KI (ab 2.1)
- `views1.js`: `qParse1()` erkennt einzelne Befehle per Regeln (Budget, Urlaubskonto, Tagesgeld, Gehalt, Strom, Sondertilgung, Restschuld, Bescheid, Jahresbeitrag, Giro-Ausgabe, Buchungsänderung). `qLocal()` teilt an `;`/Zeilenumbruch/„und dann“ – nur wenn ALLE Teile erkannt werden, läuft es ohne KI.
- `qRun()` = erst lokal, sonst `qPrompt` an die KI; `qShow()` zeigt die Vorschau (Container `.qprev`, Bestätigen über `data-qok`).
- FeWo-Feld: lokal → allgemeine KI (kurzer Text, keine neue Buchung) → sonst `fwAuslesen`. Übersicht reicht neue Buchungen (`qIsNewBooking`) an den FeWo-Reiter weiter.
- Neue Aktion `urlaub` {datum, betrag (Abheben negativ), grund} → `saveUrlaub`.
- „ich/mein“ = angemeldete Adresse (`window.__me`, gesetzt in fb.js).

## Belegung für Home Assistant (ab 2.2)
- `fewo.js`: `fwPublish()` schreibt `public/belegung` = `{stand, b:[{a,ab,erw,ki}]}` (Buchungen von heute−2 bis heute+400 Tage, ohne stornierte, ohne Namen/Beträge). Schreibt nur bei Änderung.
- `main.js`: wird 3 s nach jedem `fewo`-Snapshot aufgerufen.
- Firestore-Regeln: `match /public/belegung { allow get: if true; }` – einziges Dokument ohne Anmeldung lesbar; schreiben dürfen nur die drei erlaubten Adressen.
- Home Assistant liest das Dokument über die Firestore-REST-Schnittstelle. Pfad und Feldnamen NICHT ändern, sonst bricht die Anbindung.

## Sparda: Werte laut Bank (ab 2.3)
- Die Sparda bucht die Rate am 30. (Februar: Monatsletzter). `spYm(datum)` macht aus einem Kontostand-Datum den Monat der letzten gebuchten Rate. Startwert: `sparda.stand` + `sparda.standAm` (Datum); altes `standNach` nur noch als Ersatz. „Restschuld heute“ = nach der letzten gebuchten Rate (`spHeute()`).
- `config/kredit` → `sparda.bank = [{ym, dat (Stand-Datum), st, rate?, am}]`
- Manuelle Sondertilgungen: `sparda.sonder = [{dat, ym, b}]`, Monat über `spYm(dat)`; liegt `dat` nach `standAm`, aber vor der nächsten Rate, wird sie in der ersten gerechneten Zeile abgezogen; Datum ≤ `standAm` = schon im Kontostand enthalten (wird nicht gerechnet).; Eingabe im Reiter Kredite („Werte laut Sparda“) oder per Textbefehl (Aktion `sparda_bank`).
- `views2.js` `sparda()`: Ist-Werte (ym ≤ heute) werden exakt übernommen; künftige Werte als Korrektur (Bankwert − eigene Rechnung ohne Sondertilgungen), damit Sondertilgungen erhalten bleiben. `rate` gilt ab diesem Monat.

## Storniert, Gast zahlt trotzdem (ab 2.4)
- Buchungsfeld `stoBez:true` (+ `stornoAm`). Anders als `storniert` bleibt die Buchung in `fwList()`: Auszahlung, Spartopf, Urlaubskonto, Steuer und Excel zählen weiter.
- `fwD()`: Gästebeitrag 0 (außer von Hand), `nOcc=0` (keine belegten Nächte in Statistik); `fwPublish()` lässt sie aus der Belegung weg.
- `fwUpdate(...,{stoBez:true|false})`; Knöpfe `data-fwstobez` / `data-fwstobez0` im Zettel; Textbefehl „… storniert, Gast zahlt trotzdem“ bzw. KI-Feld `storno_bezahlt`.
- Sondertilgungs-Rechner (Karte `#k-was`, `rKWas()` in views2.js): rechnet `sparda()`/`ingRows()` mit einer zusätzlichen Sondertilgung (über eine temporär getauschte `S.kredit`-Kopie, `kWithSonder`) und zeigt Zinsersparnis, Fertig-Monat, Rest 03/2053. Speichert nichts. Textbefehl: Aktion `kwas` (Frageform „was bringt / lohnt …“).

## Version 2.5 (26.10.2026)
- Stornofrist 0 Tage = nicht kostenlos stornierbar → `nonref:true`, `sicher:true` sofort (fewo.js `fwD`).
- Monatsabschluss-Check: `closeCheck(sh)` in views1.js, Container `#m-check`; erster Tipp auf „abschließen“ zeigt die Liste, zweiter schließt. `armed` ist blockbezogen (wird beim Blockwechsel zurückgesetzt).
- Automatische Sicherung: `autoBackup(ym)` in backup.js schreibt `sicherung/<JJJJ-MM>` (volle `bkData()`), Index in `config/sicherungen` = `{l:[{id,am,n}]}`, max. 12. Liste + Download unter Einstellungen (`#bk-auto`, `rBkAuto()`), wird in `rEinst()` gerendert. Firestore-Regeln decken `sicherung/*` über `{document=**}` ab.
- `bkAlt()` berücksichtigt auch automatische Sicherungen.
- Sichtbarer Fehlerbalken `showErr()` (main.js) statt stummem Hängen, wenn `render()` oder ein globaler Fehler auftritt.
- Seit Oktober 2026 gibt es eine zweite App „Vulkaneifeloase Verwaltung“ (eigene HTML-Datei, anderer Chat). Sie nutzt DIESELBE Firestore-Datenbank: liest/schreibt `fewo/*` (gleiche Felder, Liste `HB_KEYS` = `strip()`-Liste hier), `config/urlaub`, `config/einstellungen.fewo` (Rechenregeln) und `public/belegung`; ihre eigenen Daten liegen in `fewoverwaltung/*` und `rechnungen/*`. Beim Ändern des Buchungs-Datenmodells (fewo.js `strip`, `fwD`) immer beide Apps anpassen. Sondertilgungen, Kredite, Pläne usw. betreffen nur das Haushaltsbuch.

## Stand der Quellen (26.10.2026, nachmittags)
- Alles liegt im GitHub-Repository `pati380/Haushaltsbuch` (öffentlich): die laufende App im Wurzelverzeichnis (`index.html`, `fewo.html`, `config.js`, `vorlage.js`, `manifest.json`, `icon.svg`), der Quellcode des Haushaltsbuchs in `quellcode/`, der Quellcode des Verwaltungsprogramms in `quellcode-fewo/`, diese Datei und `LIES-MICH-ZUERST.html`.
- Die Quellen in `quellcode/` sind wieder auf dem Stand der gebauten `index.html` (Ferienwohnungs-Umbau, Gutschrift-Karte mit Zurück/Vor, Storno 0 Tage, 2.5-Neuerungen). `bash quellcode/build.sh` baut `index.html` korrekt (schreibt nach `../1_App-fuer-GitHub/index.html` → Ergebnis ins Wurzelverzeichnis kopieren).
- NICHT im Repository (öffentlich!): Firestore-Regeln (`2_Firebase/firestore-regeln.txt`) und Sicherungen (`4_Sicherungen/`, enthalten echte Finanzdaten). Die liegen nur in Tills Komplettpaket-Zip. Nie Finanzdaten, IBAN oder Schlüssel in das Repository legen.
- Arbeitet Till parallel in mehreren Chats: immer zuerst `git pull`, dann an den Quellen ändern, bauen, testen, pushen. Direkte Patches an der gebauten `index.html` vermeiden.

## Verwaltungsprogramm „Vulkaneifeloase Verwaltung“ (`fewo.html`)
- Eigene Seite im selben Repository, gleiche Firebase-Anmeldung und -Datenbank. Quelle: `quellcode-fewo/fewo.src.html` (eine Datei: CSS + HTML + JS); `python3 quellcode-fewo/build.py` baut `out/fewo.html` (ergänzt Firebase-Skripte, `config.js`, Manifest). Ergebnis ins Wurzelverzeichnis kopieren.
- Bereiche: Übersicht (Kennzahlen, nächste Gäste, Aufgabenliste, Kontonetto/Jahr, Plattformkosten, Gästebeitrag je Quartal, Steuer/DAC7), Buchungen (KI-Auslesen, Formular, Buchungsbestätigung/E-Mails auf DE/EN/NL, Sperr-Erinnerung), Kalender (Belegung, Notizen, Feiertage RLP + Koningsdag), Preise (Kanalvergleich, Privatpreis, Zusatzgast, Preistabelle, Jahresauswertung), Rechnungen (fortlaufende Nummern per Transaktion, Storno), Garage, Einstellungen, Konto & Daten (Sicherung, Gästedaten-Bereinigung).
- Daten: Buchungen = Haushaltsbuch-Datensatz in `fewo/JJJJ` (Felder wie `strip()`), Zusatzdaten (Gast, Kaution, Sperre, Meldeschein) in `fewoverwaltung/buchungen` (`m.<id>`), Rechnungen `fewoverwaltung/rechnungen` (`r[]`, `next`), Garage `fewoverwaltung/garagen`, Kalender `fewoverwaltung/kalender` (`m.<id>`), Einstellungen `fewoverwaltung/einstellungen`. Rechenregeln (Gästebeitrag, Provision, Spartopf, Airbnb-Gebühr) werden mit `config/einstellungen.fewo` geteilt (`RATE_MAP`). Urlaubskonto `config/urlaub` und `public/belegung` werden beim Speichern einer Buchung aktualisiert (Transaktionen).
- Direktbuchungen zählen erst ab Status „Bestätigt“ fürs Haushaltsbuch; Status „storniert_bezahlt“ bei Direktbuchungen bucht die Stornopauschale (`calc().erhalten`). Stornofrist je Buchung (`stoTage`), 0 = nicht stornierbar.
- Testmodus mit Beispieldaten nur, wenn kein `config.js` geladen ist und die Seite nicht auf github.io läuft; auf der echten Seite erscheint sonst eine Fehlermeldung.
- Tarife: Booking Standard Rate 105 € für 3 Gäste, Belegungsabschläge 10 %/20 %, Non-refundable −10 %, Weekly −8 %, Weekly ohne Storno −15 %, Sauna-Rate 125/118,75/117,50 €, Genius 10 %; Airbnb 98 €/Nacht, Gebühr 15,5 % + MwSt (18,45 %). Gästebeitrag 2,10 € je Erwachsenem/Nacht (unter 18, beruflich, GdB ≥ 50 befreit). Tourismusbeitrag ≈ 2,97 % vom Umsatz (18 % Gewinnsatz × 16,5 % Hebesatz).
- **Logo und Buchungsbestätigung (04.12.2026):** Konstanten `LOGO_QUER` (Briefkopf) und `LOGO_KREIS_WZ` (rundes Logo ohne Hintergrundscheibe, Wasserzeichen) direkt vor `docRechnung` – Schrift als Pfade, IDs mit Präfix `vq`/`vk`. Einstellungen `rgLogo` (Logo auf Rechnung und Bestätigung) und `rgWz` (Wasserzeichen auf Rechnung und Bestätigung, Deckkraft 6 %, im Druck `position:fixed` = Seitenmitte). Neues Dokument `docBestaetigung(b)` (Unterreiter „Bestätigung“ bei Direktbuchungen, Drucken/Word-Art `bestaetigung`): Kacheln An-/Abreise/Gäste, Preis, Zahlung mit Bank, Stornofrist, Online-Check-in, Sauna-Hinweis, Sonderabsprachen; Stile `.bs-*`. Die Annahme-Mail verweist auf die angehängte Bestätigung (PDF). `wordDoc` ersetzt Logo/Wasserzeichen durch den Namen der Unterkunft (Word kann kein Inline-SVG). `printDoc` hängt an die Logo-IDs ein `p` an: Die Vorschau (`#docOut`) ist beim Drucken ausgeblendet, und gleiche IDs ließen den `clipPath` im runden Logo ins Leere laufen (Ring unten verdeckt). Kacheln der Bestätigung: Rahmen am inneren `.bs-tile`, Tabelle nicht breiter als 100 %.
- **Meldeschein abhaken (04.12.2026):** Buchungsfelder `meldeOk`/`meldeOkAm` (nur in `fewoverwaltung/buchungen`, nicht im Haushaltsbuch-Datensatz). `meldeBox(b)` in der Buchungs-Übersicht (oben, wenn Anreise in ≤ 3 Tagen und noch offen, sonst unten), Checkbox `data-mo`. Aufgabe „Meldeschein“ ab 3 Tagen vor Anreise bis zum Abhaken, „überfällig“ nach der Frist (Vortag der Anreise); gilt auch für Booking/Airbnb.
- **Buchungsvertrag entfernt (04.12.2026, Tills Entscheidung):** Direktbuchungen laufen künftig über die Homepage (Gast akzeptiert Mietbedingungen und Hausregeln online, unsere Bestätigung macht die Buchung verbindlich). Entfernt: `docVertrag`, `docKaution` (Kautions-/Haftungsdokument), `hostBlock`, `langTxt`, Unterreiter „Buchungsvereinbarung“ und „Kaution / Haftung“, Mail „Vertrag an den Gast senden“, Status „Vertrag versendet“ (`vertrag` wird beim Laden zu `anfrage`), Aufgabe „Rücksendefrist abgelaufen“, Einstellungen Vertragsschluss/Rücksendefrist/Annahmefrist/Ruhezeiten/Rauchverbot/„Im Preis enthalten“/Objektbeschreibung, Buchungsfelder Geburtsdatum, Mitreisende, „Zusätzliche Dusche“ (alte Werte bleiben gespeichert und werden von der Gästedaten-Bereinigung weiter gelöscht). Kaution bleibt als Betrag mit „zurückgezahlt“-Haken und steht in der Bestätigung. Stornobedingungen (inkl. Staffel, Höchstbetrag, Nachweis geringeren Schadens, kein Widerrufsrecht) stehen jetzt vollständig in `docBestaetigung`; Prüfliste `checksBooking` steht über der Bestätigung. Der alte Vertragstext liegt in der Git-Historie (Commit vor dieser Änderung) und kann für die Mietbedingungen der Homepage genutzt werden. Garagenvertrag bleibt unverändert.
- **Geschlossene Zeiträume im Kalender (04.12.2026):** Kalender-Einträge der Arten `blockiert` (Anzeige „Geschlossen (z. B. Urlaub)“) und `eigennutzung` = `ZU_ART`; gelten für die Nächte `d` bis `bis` (inklusive, Anreise ab `bis`+1). Im Kalender als graue schraffierte Balken (`.ch-zu`), Text optional (Standard „Geschlossen“/„Eigennutzung“). Pro Eintrag `sperre:{booking,airbnb}` (Häkchen `data-nsp` im Tagesfeld); Aufgabe „Kalender sperren …“ (`goN` springt in den Kalender) bis beide abgehakt, nur solange `zuEnde(n)` ≥ heute. Beim Speichern Hinweis auf Überschneidung mit Buchungen, beim Löschen Erinnerung ans Freigeben. Für die Homepage (live) sollen diese Zeiträume später als belegt in den Verfügbarkeitskalender – NICHT in `public/belegung` (Home Assistant heizt danach), sondern als eigenes Feld/Dokument.

## Kontoauszug anonymisieren (2.6, 30.10.2026)
- Quelle `quellcode/anon.js` (in `build.sh` zwischen `strom.js` und `backup.js`), Karte in `body.html` vor „Sicherung“ (Einstellungen), Listener `cfg('anonregeln')` in `main.js`, Stil `.warnrow` in `extra.css`, Hilfe-Abschnitt in `hilfe.js`.
- Liest CSV-Exporte (Sparda, ING u. a.; Spalten werden über die Kopfzeile erkannt, `;`/`,`/Tab, UTF-8 oder Windows-1252, Soll/Haben-Spalte oder Vorzeichen).
- Kategorien `ANON_CATS`, Schlagwörter `ANON_RULES`, erlaubte Firmennamen `ANON_BRANDS`. Von Hand korrigierte Zuordnungen → `config/anonregeln` {wort: kategorie} (nur eigene Datenbank; Wörter, die in vielen Zeilen vorkommen, z. B. eigener Name, werden nicht gelernt).
- **PDF-Kontoauszüge** (seit 30.10.): pdf.js wird bei Bedarf per `import()` von cdn.jsdelivr.net geladen (`ANON_PDFJS`, pdfjs-dist 6.2.108 legacy). `anonPdfPages` baut Zeilen aus Textpositionen, `anonParsePdf` erkennt Buchungen (Zeile beginnt mit Datum + Betrag rechts; Folgezeilen = Verwendungszweck; Kopf-/Fußzeilen über Wiederholung auf mehreren Seiten ausgefiltert). Vorzeichen: `-`/`+`, `S`/`H` oder Soll-/Haben-Spalte aus der Kopfzeile. Jahr aus dem Zeitraum (auch Jahreswechsel). Kontrolle alter + Summe = neuer Kontostand wird angezeigt. Eingescannte PDFs (ohne Text) → Hinweis. Mehrere Dateien gleichzeitig, Dubletten werden entfernt.
- Auswertung `anonAnalyse()`: Einnahmen/Ausgaben, Ausgaben je Kategorie (ohne „Übertrag eigene Konten“), je Monat, größte Ausgaben, wiederkehrende Zahlungen.
- **Konten:** eigene IBAN eines Auszugs (erste IBAN, `anonEnd` → letzte 4 Ziffern) gruppiert die Dateien; Zuordnung Endziffer → Kontoname in `config/anonkonten` (Listener in main.js). Steht in einer Buchung die IBAN eines anderen geladenen Kontos → „Übertrag eigene Konten“. ING-Saldo „… Euro“ wird erkannt. Beträge ohne Vorzeichen gelten als Eingang, wenn der Auszug Abbuchungen mit Minus zeigt (ING).
- **Prüfdatei** (`anonDiag`, Knopf erscheint nur, wenn eine Kontrolle nicht stimmt): Zeilenaufbau der betroffenen Auszüge mit x-Positionen; Wörter unkenntlich (`anonMask`, Fachbegriffe in `ANON_KEEP` bleiben), Daten/Beträge bleiben, IBAN/lange Nummern entfernt. Till lädt sie im Chat hoch → Erkennung anpassen.
- **Hauptzweck: Datei für den Claude-Chat.** Konto je IBAN wählbar (`ANON_ACCTS`), Art der Buchung aus allgemeinen Begriffen (`anonArt`). Export (`anonExport`, .txt): Kopf mit Zeitraum, Konten inkl. Kontostand-Kontrolle, Summen je Kategorie, dann CSV `Datum;Konto;Betrag;Art;Kategorie;Haendler`. Auswertung und Buchungsliste im Tool sind eingeklappt.
- Früher: Export nur `Datum;Betrag;Kategorie;Haendler`; vor dem Export Sicherheitsprüfung gegen IBAN, lange Ziffernfolgen und E-Mail. Alles läuft im Browser, nichts wird hochgeladen.

## Version 2.7 (09.11.2026) – Reiter „Familie“: Rechner Familiendarlehen
- Hintergrund: Tills Mutter Petra (geb. April 1964) erbt voraussichtlich ihren Anteil am Haus der Oma (Ratingen, Nießbrauch, Verkauf erst nach Omas Tod, Petras Anteil geschätzt 175.000 €) und leiht Till & Patrick davon ca. 155.000 € (2–2,5 % Zins, 1.000 €/Monat, kein Grundbucheintrag, Risikolebensversicherung vorhanden), um die Sparda zum frühesten Kündigungstermin (§ 489 BGB: Vollauszahlung April 2023 + 10 Jahre + 6 Monate = **Oktober 2033**) abzulösen. Ausführliche Planung: Claude-Doc „Familiendarlehen Mutter – Ablösung Sparda 2033“ und zwei Infobroschüren (Design-Artifact) im Chat vom 08./09.11.2026.
- Quelle `quellcode/familie.js` (in `build.sh` nach `views3.js`), Abschnitt `#p-familie` in `body.html`, Tab `['familie','Familie']` in `core.js`, Icon/`R`/Listener `cfg('familie')` in `main.js`, CSS am Ende von `extra.css` (`.fsteps`, `.fnav`, `.fseg`, `.fin`, `.flist`), Hilfe-Abschnitt in `hilfe.js`.
- Daten: `config/familie` = alle Eingaben (`FDEF` enthält die Vorgaben: erloes, darlehen, geld/geldArt, zins, rate, rateAb 'abl'|'sofort', sonderKorr, bausparAuf, ek (null = Wert aus dem Ausblick), ingFirst, bankZins, pflicht, zahlung, geb, gehalt, renteBrutto, renteArt 'regel'|'66'|'65'|'64'|'63', stop, step). Nichts davon ändert Pläne oder Kredite.
- Rechnung `fCalc()`: Ablösemonat `fAbl()` (Geld ≤ Okt 2033 → Okt 2033, später → +6 Monate). Sparda über `sparda(true)` mit temporär getauschter `S.kredit`-Kopie (Szenario „Mutter übernimmt“ aus, Bauspar-Sondertilgung aus, Tranchen als Sondertilgungen). Bei früherem Geld `fTranchen()`: erst ING komplett, dann je Dezember die volle `sonderMax`, Rest zur Ablösung. Im Ablösejahr schon angespartes Sondertilgungsgeld (`eigJahr`, laut App erst im Dezember überwiesen) wird zur Ablösung abgezogen. Bankrest = Restschuld − Bausparguthaben − Petra − Eigenkapital; Restkredit mit `annuity()` für Pflichtrate und geplante Zahlung. Vergleich „ohne Petra“ = Sparda einfach weiter. Rente: Regelaltersgrenze 67 (Geburtsmonat + 67 Jahre, Rente ab Folgemonat = Mai 2031), früher mit 0,3 %/Monat Abschlag; netto ≈ brutto × 0,885; 45 Beitragsjahre laut Rentenauskunft nicht erreichbar.
- Petras Geburtsmonat ist fest (`PETRA_GEB='1964-04'`, kein Eingabefeld). Arbeitsende `stopArt` 'geld' (sobald das Geld da ist – Vorgabe, weil das Petras Bedingung ist) | 'rente' | 'monat' (+`stop`). Eure Rate an Petra beginnt im Monat nach dem Arbeitsende (`rateStart`), frühestens nach der ersten Auszahlung; davor nur Zinsen. Lücke bis zur Rente: Bedarf = heutiges Netto, gedeckt aus Rate + Reserve (`lueckeKosten`); Warnung, wenn die Reserve nicht reicht.
- Früher Verkauf: Petras Tranchen füllen die Sparda-Grenze (17.250 €/Jahr) allein; die eigenen „Rate Sondertilgung Haus“-Beträge ab dem Verkaufsjahr werden NICHT überwiesen, sondern als gespart gerechnet (`fEigen`, in `fSparda` über negative Sondertilgungs-Einträge neutralisiert) und zur Ablösung als Eigenkapital eingesetzt (`eigSpar`, mit `eigJahr` = Jan–Ablösemonat). `extraEk` = nur gespartes Sondertilgungsgeld (`eigSparEk`). Die wegfallende ING-Rate und die Zahlungen an Petra vor der Ablösung werden NICHT ins Eigenkapital gerechnet (Till: zu komplex) – sie erscheinen als monatliche Wirkung in „Tragbar je Person?“. Ergebnis zeigt die Zwischenphase-Belastung (`zwischen`) mit Hinweis auf die Stellschrauben.
- Ampel `fAmpel()`/`fAmpelHTML()` (Schritt 1 klein, Ergebnis mit Gründen): 0–100 Punkte aus Bankrest (35 %), Mehrbelastung bis zur Ablösung (25 %), Petras Reserve (20 %), Zinsersparnis (20 %); ≥ 70 günstig, ≥ 45 mittel, sonst ungünstig. CSS `.fampel`.
- Tragbarkeit `fPers(ym)` (Rest Gehalt = `=RESTGEHALT`-Eintrag in K, ING-Rate, Sondertilgungs-Rate je Person aus dem Plan) und `fTragbar(f,c)`: Jahresdurchschnitt rateStart–Ablösung („mit Petra“ = rest + ING − Anteil Rate [+ Sondertilgung, wenn `eigenArt='streichen'`]) und erster Monat nach Ablösung (rest + ING + Sondertilgung + (h_tilgung − Bankrate)/2 − Anteil). `anteilTill` (50/60/70 %), `eigenArt` 'sparen'|'streichen' (streichen → `eigSparEk=0`, Bankrest größer). `fHausAlt()` = Grundbetrag `h_tilgung` (1.628 €, was wirklich vom Haushaltskonto an Sparda + Bausparkasse geht) statt sparda.rate + bauspar.monat. Ampel bezieht den schlechtesten Personenwert (`tr`, 25 %) mit ein.
- Gestaffelte Rate: `rateVor` (null = wie `rate`) gilt bis zum Rentenbeginn, `rate` ab Rente (`fRateVor`, in pRows je Monat `rateOf`). `bedarf` (null = Gehalt) = was Petra monatlich braucht; Lücke: `lueckeRate` aus eurer Rate, `lueckeKosten` aus der Reserve. `rateAbl` = Petra-Rate im Monat nach der Ablösung (für Belastung). Tragbarkeit nutzt den Anteil je Monat (`shareOf`). Chips `data-fent` (Entnahme aus der Reserve 0–500 €/Monat) setzen `rateVor = bedarf − Entnahme` (≥ `rate` → null).
- Dritte Stufe `rateMitte` (null = Vorschlag `mitteVorschlag` = max(⌈(Bedarf − Rente netto)/50⌉·50, ⌈Zinsen/50⌉·50 + 50)) gilt von `mStart` = max(rateStart, Rentenbeginn) bis zur Ablösung, nur wenn `hatMitte`. `rateAt(ym)` liefert die Rate je Monat, `phasen[]` = {von,bis,rate,was} für Texte (Vertrag, Ablauf, Empfehlung). Chip `data-fmitte0` setzt auf den Vorschlag zurück. Belastung vor der Ablösung je Phase: `zwVor`, `zwMitte`.
- Klappen im Ergebnis merken ihren Zustand in `FOPEN` (Map nach Überschrift), sonst würden sie beim Neuzeichnen zuklappen.
- `fEigenVgl(f)`/`fEigenVglHTML(f)`: rechnet `fCalc` mit `eigenArt` sparen und streichen und zeigt Luft je Person/Monat, Bankrest, Bank-fertig-Monat, Zinsen und Unterschiede (Schritt 3 und Tragbar-Karte, nur bei frühem Geld).
- Ergebnis (seit 09.11. nachmittags): Ampel → Karte „Was das für euch bedeutet“ (Klartext: Belastung heute / laut Plan im Ablösemonat `vorAblPlan` inkl. Sondertilgungs-Raten / Pflicht / geplant, Rest je Person, Termine, Zinsen, Petra) → Rest als `<details class="fdet">` (Zeitplan offen, Bank-Vergleich, Ablauf+Belastung, Tragbar, Diagramm, Empfehlung offen). KPI-Kacheln entfernt. Beim Öffnen der Diagramm-Klappe wird neu gezeichnet (toggle-Listener). Karte „Auf einen Blick“ (chronologisch sortierte Termine) und `fBankVgl(f,c)` = Vergleich der Bank-Zahlungen (Pflicht, 700, 900, aktuelle, 1.150, 1.500; mindestens Zins+1) mit Fertig-Monat, Zinsen, gesamt, schuldenfrei; Chips `data-fzahl` setzen `zahlung`.
- Monatsfelder (`fYmIn`) sind zwei `<select>` (Monat, Jahr) in `.fym[data-fym=id]` statt `type="month"` – das sprang am PC beim Tippen zurück; der change-Handler setzt das Feld erst, wenn beide gewählt sind.
- Reihenfolge der Schritte seit 09.11. nachmittags: Geld → Rente (Petras Arbeit/Rente/Bedarf) → Petra (Zins, Raten) → Tilgung → Eigenkapital → Bank → Ergebnis (`FSTEPS`/`FKEYS`, Nummern in Texten über `FNR(key)`).
- Bedienung: Eingaben (Zahl/Monat/Checkbox) speichern bei `change`; Knöpfe/Chips über `data-fstep|fgeld|frente|fstop|fanteil|feigen|fzahl|fekauto`. Leere Felder `ek`, `rateVor`, `bedarf` → null (= Vorgabe). Vor dem Neuzeichnen wird der Fokus entfernt (`blur`), sonst bleibt die Anzeige stehen.

## FeWo-Homepage fewo-vulkaneifeloase.de (ab 06.12.2026)
- **Domain** `fewo-vulkaneifeloase.de` bei IONOS (Vertrag „Mail Basic 1“, Inhaber Patrick Morbach). Postfach `info@fewo-vulkaneifeloase.de`, Weiterleitung an die private Telekom-Adresse – die private Adresse darf nirgends öffentlich erscheinen (Absender aller Mails ist info@). DNS bei IONOS: `A @ 199.36.158.100`, `TXT @ hosting-site=fewo-vulkaneifeloase`, `CNAME www fewo-vulkaneifeloase.web.app`. MX/SPF/DKIM/DMARC/autodiscover von IONOS **nicht anfassen**.
- **Hosting:** Firebase Hosting, eigene Website `fewo-vulkaneifeloase` im Projekt haushaltsbuch-b4f70 (Projektnummer 63840596336); www leitet auf die Adresse ohne www um.
- **Quelle:** Ordner `_homepage/` (`firebase.json`, `.firebaserc` mit Zielen `live` → Website `fewo-vulkaneifeloase` = Ordner `public/` (Platzhalter „Bald online“) und `test` → Website `fewo-vulkaneifeloase-test` = Ordner `site/` (komplette Homepage DE/EN/FR/NL, erreichbar unter fewo-vulkaneifeloase-test.web.app). Schriften Fraunces und Nunito Sans liegen selbst gehostet in `site/fonts/` (Teilmengen als WOFF, Lizenz OFL) – keine Google-Fonts-Server. Der Inhalt der Gästemappe steht in `site/mappe.js`, die per `.gitignore` gesperrt ist und vom Workflow geprüft wird; ohne die Datei zeigt die Gästemappe einen Hinweis. Der Unterstrich sorgt dafür, dass GitHub Pages (Jekyll) den Ordner nicht veröffentlicht – **keine `.nojekyll` anlegen**. Bis zum Livegang sendet `firebase.json` `X-Robots-Tag: noindex` und `robots.txt` sperrt alles.
- **Hochladen:** GitHub Action `.github/workflows/homepage-deploy.yml` läuft bei Push auf `main` mit Änderungen in `_homepage/` (oder manuell). Anmeldung ohne Schlüssel über Workload Identity Federation: Pool/Provider `github` (Bedingung: `repository_id == 1389756228` und `ref == refs/heads/main`), Dienstkonto `github-deploy@haushaltsbuch-b4f70.iam.gserviceaccount.com` mit Rollen Firebase Hosting-Administrator und API-Schlüsselbetrachter. Für Cloud Functions später weitere Rollen nötig.
- **Stand 06.12.2026:** Live: Platzhalterseite mit Impressum (Patrick Morbach und Till Größges) und kurzem Datenschutztext. Test-Website mit kompletter Homepage (Buchungsablauf noch als Demo, Gästemappe leer). Die Testversion mit Gästemappen-Inhalt liegt zusätzlich als claude.ai-Artefakt. Saunapreise wie im Verwaltungsprogramm: 1–7 Tage 20/40/55/70/90/110/125 €, ab Tag 8 je 15 €.
- **Vor dem Livegang:** Gästemappe-Inhalt (Schlüsselübergabe, WLAN-Hinweis) **nie** nach `_homepage/public` – das Repository ist öffentlich; ausliefern nur über eine Function nach Codeprüfung. Rechtstexte prüfen.
- **Server-Funktion `api` (ab 07.12.2026):** `_homepage/functions/` (Node 22, 2nd Gen, europe-west3, max. 3 Instanzen), über Hosting-Rewrite `/api/**` nur auf der Test-Website (live erst beim Livegang ergänzen). Reine Logik in `lib.js`, lokal testbar mit `node test.js` (prüft auch, dass die Preise `P`/`privat()`/`saunaPrice()` exakt `site/app.js` entsprechen – beide Stellen immer gemeinsam ändern). Wege: `GET /api/frei` (belegte Zeiträume [Anreise, Abreise) aus `fewo/JJJJ` ohne storniert/stoBez, Kalender-Sperren `blockiert`/`eigennutzung`, offene Homepage-Anfragen 14 Tage; 60 s Cache), `POST /api/anfrage` (prüft Eingaben, Honigtopf `hp` + Mindestzeit `ms`, Belegung, rechnet den Preis selbst; schreibt `fewoverwaltung/buchungen` → `m.<id>` mit Status `anfrage`, `quelle:"homepage"`, `hp*`-Feldern; Mail an `hpMail` aus den Verwaltungs-Einstellungen bzw. info@ und Eingangsbestätigung an den Gast in DE/EN/FR/NL), `POST /api/kontakt` (Mail an die Gastgeber), `POST /api/mappe` (Code → Inhalt aus `homepage/gaestemappe` Feld `json` + PIN nach der Regel im Feld `pinRegel` desselben Dokuments; nur bestätigte Direktbuchungen bis Abreise+1). **Die PIN-Regel und der Mappe-Inhalt stehen nur in der Datenbank – nie ins Repository, in Code-Kommentare oder in diese Datei schreiben.**. Tageslimits in `homepage/zaehler`. Mails über `smtp.ionos.de:465` als info@, Passwort im Secret Manager `IONOS_SMTP_PASS` (Funktion liest immer die neueste Version über die REST-Schnittstelle; Version 1 = Platzhalter). Gastgeber-Mails haben Reply-To info@, damit nie aus dem privaten Postfach geantwortet wird.
- **Test-Website:** Anfragen von `fewo-vulkaneifeloase-test.web.app` bekommen `hpTest:true` und „TEST – “ vor dem Namen; Gäste-Mails nur an die drei Google-Adressen und info@. Gästemappe testen: Test-Buchung im Verwaltungsprogramm bestätigen → deren Code gilt nur auf der Test-Website. Das Verwaltungsprogramm schreibt `hpTest`-Buchungen **nie** ins Haushaltsbuch (`persistCore`), sie lassen sich gefahrlos bestätigen und dann löschen.
- **Konten/Rechte:** Laufzeitkonto `fewo-functions@…` (nur Cloud Datastore-Nutzer + Secret Manager Secret Accessor). `github-deploy@…` zusätzlich: Cloud Functions-Admin, Cloud Run-Administrator, Secret Manager-Betrachter, Service Usage-Nutzer, Artifact Registry-Administrator sowie Dienstkontonutzer auf `fewo-functions`, dem App-Engine- und dem Compute-Standardkonto. APIs Cloud Functions, Cloud Build, Artifact Registry, Cloud Run, Secret Manager, Eventarc, Firebase Extensions, Cloud Billing sind aktiv. Firestore-Regeln unverändert (Admin-SDK umgeht sie; nur `public/belegung` öffentlich).
- **Verwaltungsprogramm dazu:** Einstellungen → „Homepage“ (`hpUrl`, `hpMail`, `hpMappe`). Bestätigte Direktbuchungen (Abreise ≥ heute) bekommen beim Speichern einen 8-stelligen Gästemappe-Code `mappeCode` (`ensureMappe`), Anzeige „Gästemappe“ mit „Link kopieren“ (`#mappe=CODE`), in der Buchungsbestätigung erst wenn `hpMappe` an ist (Test-Buchungen immer, mit Test-Adresse). Liste zeigt „Homepage“/„Test“.
- **Homepage-Seite:** Server-Modus nur auf den echten Adressen (`HAS_API`), im Artefakt/lokal weiter Demo mit Beispielbelegung, Code EIFEL und `mappe.js`. Button „Zahlungspflichtig buchen“; danach echte Eingangsseite statt Simulation. Gästebuch ist noch Demo.
- **Noch offen:** Antwortfeld im Verwaltungsprogramm (Antwort über info@), Stripe (Testmodus, Konto auf Patrick), Gästebuch, beim Livegang: Rewrite `/api/**` auch für `live`, `site/` als live veröffentlichen, noindex/robots weg, `hpMappe` einschalten, Rechtstexte.
