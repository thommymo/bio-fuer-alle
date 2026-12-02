# Sammelbestellung bei biofüralle.ch

Wöchentliche Sammelbestellung bei [biofueralle.ch](https://biofueralle.ch) fürs Büro.

## So funktioniert's

- Alle melden sich mit Google (@smartive.ch) an und wählen Stückzahlen. Jede Person wird in der DB registriert (`users`).
- **Produkte fügen die Bestellenden selbst hinzu:** Link von biofueralle.ch einfügen. Die App prüft den Link und übernimmt Name, Preis, Artikelnummer, Bild, Verfügbarkeit sowie die Regeln des Shops (**Mindestabnahme** und **Abnahmeintervall** = Kartongrösse). Vergriffene Artikel ohne Mengenangabe können erst hinzugefügt werden, wenn sie wieder lieferbar sind.
- **Bestellschluss: jeden Freitag 17:00** (Europe/Zurich). Danach startet automatisch die nächste Runde. Geliefert wird am Donnerstag darauf zu smartive.
- Bestellt wird nur, was die Regeln von biofüralle erfüllt: ein Vielfaches des Abnahmeintervalls (ganze Kartons) und mindestens die Mindestabnahme.
- Was nicht in einen vollen Karton passt, fällt raus, und zwar **wer zuletzt bestellt hat zuerst**. Wer seine Menge später erhöht, steht mit den zusätzlichen Stück hinten an. Die Reststücke gehen mit ihrem ursprünglichen Vorrang in die nächste Runde.
- Bestellt wird erst ab **CHF 300 Bestellwert** (gratis Versand). Wird der Wert bis Freitag nicht erreicht, wird die ganze Runde in die nächste Woche übernommen.
- **Admin** (`/admin`):
  - Bestellliste mit Artikelnummern und Kartons fürs Einkaufen bei biofüralle
  - Aufteilung pro Person mit Betrag
  - „Bei biofüralle bestellt“ markieren
  - Runde vorzeitig abschliessen (ab CHF 300)
  - „Alle von biofüralle aktualisieren“: Preise, Regeln und Verfügbarkeit neu vom Shop holen
  - Werte von Hand korrigieren, Produkte ausblenden („Aktiv“ abwählen)

## Lokal starten

```bash
npm install
cp .env.example .env.local   # AUTH_SECRET setzen, ADMIN_EMAILS eintragen
npm run db:setup             # Tabellen + 7 Testprodukte anlegen (lokal in ./.pglite)
npm run dev
```

`db:setup` = `db:migrate` (nur Tabellen) + `db:seed` (Testprodukte aus `scripts/test-products.ts`). Der Dev-Server muss dabei gestoppt sein, weil PGlite nur einen Prozess gleichzeitig verträgt.

Mit `AUTH_DEV_LOGIN=true` gibt es auf `/login` einen Test-Login ohne Google: beliebiger Name und eine @smartive.ch-Adresse. In Produktion ist er immer deaktiviert.

## Deployment (Vercel + Neon)

1. **Repo zu GitHub pushen** und in Vercel importieren.
2. **Datenbank:** Vercel → Projekt → *Storage* → *Neon* (Free Plan reicht). Die Integration setzt `DATABASE_URL`.
3. **Google OAuth-Client** in der [Google Cloud Console](https://console.cloud.google.com/apis/credentials) anlegen:
   - *OAuth consent screen* → User Type **Internal** (nur smartive-Workspace)
   - *Credentials* → *Create OAuth client ID* → *Web application*
   - Authorized redirect URI: `https://<deine-domain>/api/auth/callback/google` (für lokal zusätzlich `http://localhost:3000/api/auth/callback/google`)
4. **Env-Variablen** in Vercel setzen: `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ADMIN_EMAILS`, `CRON_SECRET` (siehe `.env.example`).
5. Deployen. `vercel-build` führt automatisch die Migrationen aus. Die Produktionsdatenbank startet **ohne Produkte**: Die Bestellenden fügen sie auf der Bestellseite per biofüralle-Link hinzu. Testprodukte werden in Produktion nie angelegt (`db:seed` bricht bei `VERCEL_ENV=production` ab).

Der Cron in `vercel.json` schliesst die Runde jeden Freitag um 16:05 UTC (17:05 Winterzeit, 18:05 Sommerzeit). Ohne Cron passiert dasselbe beim nächsten Seitenaufruf nach der Deadline.

## Technik

- Next.js 16 (App Router, Server Actions), Tailwind 4
- Auth.js v5 (Google, JWT-Sessions)
- Drizzle ORM: Neon Postgres in Produktion, PGlite lokal
- Kernlogik: `src/lib/allocation.ts` (Mindestmenge, Kartons, Zuteilung, 300-CHF-Grenze) und `src/lib/rounds.ts` (Runden, Abschluss, Übertrag)
- Produkt-Link prüfen und Shopseite auslesen: `src/lib/biofueralle.ts` (nur Links auf biofueralle.ch, auch bei Weiterleitungen)
- Testprodukte: `scripts/test-products.ts` (Stand 30.11.2026)

Schema ändern: `src/db/schema.ts` anpassen → `npm run db:generate` → `npm run db:migrate`.
