# US New Business Filings Monitor — Official State Registry Leads (CO, CT, NY, OR)

Track newly formed businesses the day they appear in official state registries. This Actor reads four **official government open-data APIs** — Colorado, Connecticut, New York and Oregon — normalizes them into one schema, and on scheduled runs returns **only records that are new since your last run**.

No login, no API key, no proxy, no HTML scraping: every source is a Socrata open-data JSON API published by the state itself.

- **Use it for:** B2B lead generation (new LLCs and corporations are the freshest local-business leads), market and competitor research, KYB / onboarding pipelines, economic-development dashboards, CRM enrichment.
- **Why "only new" matters:** a daily scheduled run costs you only for the records delivered that day — runs with nothing new deliver nothing and are not charged per record. State is kept in a named key-value store which you can reuse across scheduled runs.

> This Actor is an independent tool. It is not affiliated with, endorsed by, or sponsored by the Colorado Secretary of State, Connecticut Secretary of the State, New York Department of State, or Oregon Secretary of State. Data is published under each state portal's open-data terms — see the dataset page links below.

---

## Data sources

| Code | Official dataset | What is read | Date field |
| --- | --- | --- | --- |
| `co` | [Business Entities in Colorado](https://data.colorado.gov/Business/Business-Entities-in-Colorado/4ykn-tg5h) — Colorado Secretary of State | Entity name, entity code/type, status, formation date, principal address, jurisdiction, registered-agent organization | `entityformdate` |
| `ct` | [Connecticut Business Registry — Business Master](https://data.ct.gov/Business/Connecticut-Business-Registry-Business-Master/n7gp-d28j) — Connecticut Secretary of the State | Business name, business type, status, registration date, principal billing address, citizenship (domestic/foreign), jurisdiction, NAICS | `date_registration` |
| `ny` | [Corporations and Other Entities: All Filings](https://data.ny.gov/Corporate-and-Other-Entities/Corporations-and-Other-Entities-All-Filings/63wc-4exh) — New York Department of State | New-formation filings only: `ARTICLES OF ORGANIZATION` (LLC), `CERTIFICATE OF INCORPORATION` (corporation), `APPLICATION OF AUTHORITY` (foreign qualification). Corporation id, film number, company name, entity type, filing type, filing date, principal-office county | `date_filed` |
| `or` | [Active Businesses - ALL](https://data.oregon.gov/Business/Active-Businesses-ALL/tckn-sxa6) — Oregon Secretary of State | `PRINCIPAL PLACE OF BUSINESS` rows only (one per entity): registry number, business name, entity type, registry date, principal address, jurisdiction, official lookup link | `registry_date` |

**Typical daily volume (observed 2026-12-16):** Colorado ~600–700 new entities/day, Connecticut ~70–170/day, New York ~950 new-formation filings on its latest published day, Oregon ~590/day. State portals batch-load records and can lag 0–3 days; the Actor's overlap window (default 2 days) plus per-record id dedupe handles late publications without ever delivering the same entity twice.

## Input

All fields are optional. With no input, it watches all four states with a 7-day first-run lookback.

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `states` | array (`co`, `ct`, `ny`, `or`) | all four | State registries to read. |
| `keywords` | string[] | `[]` | Include only names containing any keyword (case-insensitive, substring). |
| `excludeKeywords` | string[] | `[]` | Skip names containing any keyword. |
| `entityTypeGroups` | string[] | `[]` | Keep only `LLC`, `Corporation`, `Nonprofit`, `Partnership`, `Assumed Name` or `Other`. |
| `includeForeignEntities` | boolean | `true` | Keep foreign-registered entities (qualified from another state/country). |
| `maxItemsPerState` | integer 1–1000 | `500` | Max delivered records per state per run. Caps cost; the rest is delivered on the next run. |
| `lookbackDays` | integer 1–60 | `7` | Days back to read on the first run (or after `resetState`). |
| `overlapDays` | integer 0–14 | `2` | Each run re-reads this many days before the saved watermark to catch late-loaded records (duplicates are skipped by id). |
| `since` | string `YYYY-MM-DD` | — | Explicit window start for a one-off backfill. Overrides the automatic window. |
| `resetState` | boolean | `false` | Ignore saved watermark/seen ids for this run (re-baseline). |
| `stateStoreName` | string | `business-filings-state` | Named key-value store holding per-state state. Keep the same name across scheduled runs; change it for an independent watchlist. |

### Example input

```json
{
  "states": ["co", "ny", "or"],
  "keywords": ["roofing", "restaurant", "logistics"],
  "entityTypeGroups": ["LLC", "Corporation"],
  "includeForeignEntities": false,
  "maxItemsPerState": 200
}
```

Backfill example:

```json
{
  "states": ["ct"],
  "since": "2026-12-01",
  "maxItemsPerState": 1000
}
```

## Output

One dataset item per new business record (the dataset includes a `New business filings` view and a `Verification & metadata` view in Console).

| Field | Description |
| --- | --- |
| `source` | `co`, `ct`, `ny` or `or` |
| `sourceName` | Official dataset name |
| `entityId` | Unique record id in this source (CO entity id, CT account number, NY film number, OR registry number) |
| `corpId` | Registry corporation/record id where published (NY DOS id, CT record id), else `null` |
| `name` | Business entity name |
| `entityType` | Entity type exactly as published by the state |
| `entityTypeGroup` | Normalized: `LLC`, `Corporation`, `Nonprofit`, `Partnership`, `Assumed Name`, `Other` |
| `status` | Registry status where published (e.g. `Good Standing`, `Active`), else `null` |
| `formationDate` | Formation / registration / filing date (`YYYY-MM-DD`) |
| `filingType` | Filing document type (New York only, e.g. `ARTICLES OF ORGANIZATION`), else `null` |
| `isForeign` | `true` when formed outside this state/country and registered here |
| `address`, `city`, `state`, `zip`, `country` | Principal business address where the state publishes one |
| `county` | Principal-office county (New York only) |
| `jurisdiction` | State/country of formation/jurisdiction |
| `naics` | NAICS industry label + code (Connecticut only) |
| `registeredAgentOrg` | Registered-agent organization when the agent is a company (Colorado only; never a person's name) |
| `officialUrl` | Official state registry page to verify the entity (Colorado detail page, Oregon lookup page); `null` where no stable deep link exists |
| `datasetRecordUrl` | Direct JSON URL of the source record |
| `sourceDataset` | Official dataset landing page |
| `firstSeenAt` | ISO timestamp when this Actor first delivered the record |

### Example output (from a live run, 2026-12-16)

```json
{
  "source": "co",
  "sourceName": "Colorado Secretary of State — Business Entities (official open data)",
  "entityId": "20268511819",
  "corpId": null,
  "name": "Nova Gaming Inc",
  "entityType": "DPC",
  "entityTypeGroup": "Corporation",
  "status": "Good Standing",
  "formationDate": "2026-12-16",
  "filingType": null,
  "isForeign": false,
  "address": "950 17th Street",
  "city": "Denver",
  "state": "CO",
  "zip": "80202",
  "country": "US",
  "county": null,
  "jurisdiction": "CO",
  "naics": null,
  "registeredAgentOrg": "Rocky Mountain RA LLC",
  "officialUrl": "https://www.coloradosos.gov/biz/BusinessEntityDetail.do?masterFileId=20268511819",
  "datasetRecordUrl": "https://data.colorado.gov/resource/4ykn-tg5h.json?entityid=20268511819",
  "sourceDataset": "https://data.colorado.gov/Business/Business-Entities-in-Colorado/4ykn-tg5h",
  "firstSeenAt": "2026-12-16T14:53:05.844Z"
}
```

A New York record (no street address is published in that dataset — county is provided instead):

```json
{
  "source": "ny",
  "entityId": "261214005396",
  "corpId": "8156334",
  "name": "NESH PRODUCTION STUDIOS LLC",
  "entityType": "DOMESTIC LIMITED LIABILITY COMPANY",
  "entityTypeGroup": "LLC",
  "status": null,
  "formationDate": "2026-12-14",
  "filingType": "ARTICLES OF ORGANIZATION",
  "isForeign": false,
  "county": "Kings",
  "jurisdiction": "NY",
  "datasetRecordUrl": "https://data.ny.gov/resource/63wc-4exh.json?film_num=261214005396",
  "firstSeenAt": "2026-12-16T14:53:05.844Z"
}
```

Every run also writes a `SUMMARY` record to the default key-value store: window start, rows fetched/scanned, delivered, filtered, duplicates, watermark before/after, truncation flag and per-source errors.

## How the "only new" monitoring works

1. Each state keeps a state record in a named key-value store (default `business-filings-state`):
   `{ watermarkDate, seenIds[], lastRunAt }`.
2. On a run, the first date read is `watermarkDate − overlapDays` (or `today − lookbackDays` on the first run, or `since` if you pass it).
3. Rows are read newest-first from the official API (up to 5,000 scanned rows per state per run).
4. Records already in `seenIds` are skipped (**counted as duplicates, not delivered, not charged**).
5. New records that pass your filters are delivered, up to `maxItemsPerState` per state. Anything left over is flagged `truncated` in SUMMARY and delivered on the next run — nothing is lost.
6. Records that fail a keyword/type filter are remembered too, so they are never re-evaluated (use `since` or `resetState` to re-check a window).

### Scheduling

Create an Apify **Schedule** (e.g. daily at 06:00 local time) and run the Actor with the same `stateStoreName`. Keep `maxItemsPerState` at or above your expected daily volume if you want every record; lower it to cap daily cost and let the carry-over work through the backlog.

## Privacy & compliance

- **Public open data only.** Every source is an official state-government open-data API. The Actor does not scrape HTML pages, does not bypass access controls, and uses no proxies or logins.
- **No personal data fields.** The Actor deliberately excludes individual registered-agent names, officer names and email addresses that some state exports contain (e.g. Colorado agent first/last name, Connecticut `business_email_address`, Oregon agent/representative rows). Only business-entity fields and business addresses are emitted; Colorado's `registeredAgentOrg` is an organization name.
- **Public-record caveat.** In most US states, a business filing is a public record, and the registered address of a small business may coincide with its owner's address. Use the data lawfully for your jurisdiction (e.g. anti-spam / ePrivacy rules apply to how you use lead lists; do not use the data for unlawful profiling).
- **State terms.** Each dataset page (linked above) states the portal's terms of use and license. Check them for your use case; attribution to the state is good practice.
- **Rate limits.** The public Socrata tier throttles unauthenticated requests per IP. The Actor makes one sequential request per page (1,000 rows), retries HTTP 429/5xx with backoff, and caps each state at 5,000 scanned rows per run.

## Pricing — pay per event

The rates below are the ones published on this Actor's Pricing tab and the ones billed per run.

| Event | Price | Notes |
| --- | --- | --- |
| `apify-default-dataset-item` (one new business record delivered) | **$2.50** / 1,000 records ($0.0025) on Silver | No discount (Free) plan $4.00 / 1,000 ($0.004); Bronze $3.00 / 1,000; Silver $2.50 / 1,000; Gold $2.00 / 1,000 |
| Actor start (`apify-actor-start`) | $0.00005 per event | same rate on every plan tier |
| Duplicates, filtered-out records, invalid rows, errors | **$0** | never written to the dataset, never charged |

You pay only for records actually delivered to your dataset. A scheduled run that finds nothing new costs only the start event.

Example: watching Colorado only (~600 new entities/day) with no filter ≈ 18,000 records/month ≈ **$45/month** on the Silver rate ($2.50 / 1,000); $72/month on the Free plan ($4.00 / 1,000). A keyword-filtered watchlist (e.g. "roofing", "restaurant") delivering ~20 records/day ≈ **$1.50/month**. 

See `LISTING.md` in this repository for the Store listing copy, pricing rationale and the maintenance checklist.

## Limits & honest notes

- **Data lag:** state portals publish with a 0–3 day lag and sometimes batch-load a weekend; use `overlapDays` (default 2) to catch late arrivals. New York's dataset publishes new-formation filings in batches — when a batch lands, many rows share the same `date_filed`.
- **New York** does not publish a street address in the filings dataset; `county` is provided instead. Only new-formation document types are included; amendments, biennial statements and cancellations are excluded.
- **Oregon** rows are limited to `PRINCIPAL PLACE OF BUSINESS`; assumed business names (`Assumed Name`) are included and may share a registry number with an existing entity's filing.
- **Colorado** `entityType` uses state codes (`DPC`, `DLLC`, …); `entityTypeGroup` normalizes them.
- **No email/phone/website enrichment** — the Actor does not invent or scrape contact details; it returns what the official registry publishes.
- **Scan cap:** 5,000 rows per state per run (5 pages). With default `maxItemsPerState` and daily schedules this is ample; for large backfills run multiple times or use a later `since`.

## Local development & tests

```bash
npm install
npm test          # 38 unit tests (node:test) — no network
npm run test:live # live end-to-end against all four official state APIs (needs internet)
```

- `npm test` covers normalization, entity-type classification, filters, state/watermark logic, Socrata pagination/retry and the Actor schema files.
- `npm run test:live` seeds a local `INPUT.json`, runs `src/main.js` twice with Apify's local storage (`CRAWLEE_STORAGE_DIR`), and verifies: 4/4 state sources return records, required fields are valid, no personal-data fields leak, state files are saved, and the second run delivers only unseen records. Evidence is written to `logs/live-e2e-summary.json` and `logs/sample-items.json`.

## Deploy

```bash
npm install -g apify-cli   # if not installed
apify login                # with the account that will publish the Actor
apify push                 # builds from this folder using .actor/actor.json + Dockerfile
```

This Actor is published in Apify Store (`deolil/us-business-filings-monitor`). To ship a change, run `apify push` from this folder (or start a build from the Console's Builds tab); the Store README and input schema follow the new build. Pricing (pay per event, primary event `apify-default-dataset-item`, tiers as listed above) and the Store categories (`LEAD_GENERATION`, `BUSINESS`) are edited in Console → Actor → Pricing / Publication.

## Changelog

- **1.0 (2026-12-16)** — first release. Four official state sources (CO, CT, NY, OR), normalized schema, only-new watermark + seen-id dedupe, keyword/type filters, backfill `since`, per-state caps, SUMMARY output. 38 unit tests + live E2E passed.
