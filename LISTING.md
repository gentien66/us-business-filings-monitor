# Apify Store Listing — US New Business Filings Monitor

Prepared 2026-12-16. Everything below can be pasted into Apify Console → Actor → Publication settings.

---

## 1. Store metadata

| Field | Value |
| --- | --- |
| Actor name (slug) | `us-business-filings-monitor` (27 chars; allowed chars only) |
| Suggested publisher handle | `deolil` (same handle used for n8n Creator; or the user's Apify username) |
| Store title | **US New Business Filings Monitor — Official State Registry Leads (CO, CT, NY, OR)** |
| Short tagline (Store card) | *New LLCs and corporations from 4 official state registries — only new filings on every scheduled run. No login, no API key.* |
| Categories (Store) | `LEAD_GENERATION`, `BUSINESS` (optionally `AGENTS` once MCP/agent-ready) |
| Tags / keywords | new business filings, new LLC leads, secretary of state, business registry, B2B leads, KYB, Colorado, Connecticut, New York, Oregon, company formation, sales leads, open data |
| Pricing model | **Pay per event (PPE)** — primary event `apify-default-dataset-item` |
| Memory | 256 MB (min), 1024 MB (max) |
| Schedule hint | Daily (any time); first run default lookback 7 days |

### Why this niche (evidence gathered 2026-12-16)

- **Demand exists in the business-registry niche.** The top "Secretary of State business entity search / KYB" Actor has **160 monthly users** (created 2026-09-25, still being updated 2026-12-15). The "US New Business Leads" Actor has **40 monthly users** at $4/1K records.
- **The "new filings monitor" angle is thinly covered.** Searching the Store's public API for new-business-filing monitors returned only three small competitors: *New Business Leads by State — 17 Official Sources* (**7 monthly users**), *Secretary of State Business Search … 28 States* (**7**), *Sunbiz Florida Business Leads* (**13**). The 160-user incumbent is a name-search/KYB lookup, not a "new formation since last run" feed.
- **Adjacent, more crowded niches were rejected:** building permits (10+ Actors in the top-8 search results; top 18 monthly users), government tenders (5+ with dedicated Actors — themineworks, steadyscrape, artsiom_k, rjmacarthy, scrapesage, inovaflow — Nov 2026), SaaS pricing monitors (5+ Actors), ATS job scrapers (top Actor 1,652 monthly users but 8+ competitors, incl. two 200+ user products).
- **Store context (apifystats census, 2026-12-16):** 144,163 Actors / 8,291 publishers; 98% pay-per-event; no monthly-rental listing remains (Apify retired monthly rentals in Oct 2026 per that census) → **PPE is the only viable pricing model**. Lead generation: 46,593 Actors, 577,245 monthly users (12.4 users/Actor).
- **Compliance fit:** official state-government open-data JSON APIs (Socrata) — no HTML scraping, no login, no proxy, no copyrighted content, and the Actor deliberately excludes individual agent/officer names and email addresses present in some exports.

---

## 2. Long description (paste into the Store listing)

**Track new businesses the day they register — from the state's own data.**

US New Business Filings Monitor watches four official state business registries — **Colorado, Connecticut, New York and Oregon** — and gives you one clean, normalized record for every newly formed business entity. Run it on a schedule and it returns **only the filings that are new since your last run**.

Every source is an official government open-data API (Socrata JSON): no login, no API key, no proxies, no HTML scraping, no broken selectors.

### What you get

- **New entity name, type and status** — normalized into `LLC`, `Corporation`, `Nonprofit`, `Partnership`, `Assumed Name` or `Other`, alongside the state's original type value
- **Formation date** (YYYY-MM-DD) and **filing type** (New York: Articles of Organization, Certificate of Incorporation, Application of Authority)
- **Principal business address** where the state publishes one (CO, CT, OR), **county** for New York, jurisdiction, NAICS label for Connecticut
- **Verification links** — the official state lookup page where one exists (Colorado entity detail page, Oregon registry lookup) and a direct JSON URL to the source record
- **Foreign-entity flag** so you can keep only domestic formations
- **Only-new monitoring** — per-state watermark plus a seen-id list stored in a named key-value store; late-loaded records are re-scanned via an overlap window and never delivered twice

### Perfect for

- **B2B lead generation** — new LLCs and corporations are the freshest local-business leads for web design, marketing, insurance, accounting, POS, telecom, staffing and more
- **Sales and GTM triggers** — a new company filing is a signal that a business just started spending
- **KYB / onboarding** — verify that an entity exists and when it was formed
- **Market research** — formation trends by state, entity type, county or keyword

### Filter it to what matters

Use `keywords` (e.g. "roofing", "restaurant", "logistics"), `excludeKeywords`, `entityTypeGroups` and `includeForeignEntities` to keep only matching entities. Filtered-out and duplicate records are **not charged**; only records delivered to your dataset are.

### How scheduling keeps costs near zero

Create an Apify Schedule (for example, daily) and run the Actor with the same `stateStoreName`. The first run reads a 7-day lookback (configurable). Every later run starts from the saved watermark, skips every entity it has already processed, and charges only for genuinely new records. A day with no new rows just returns an empty dataset and a SUMMARY — no per-record charge.

Set `maxItemsPerState` (1–1000, default 500) to cap daily cost; any remaining records are flagged `truncated` in the run SUMMARY and delivered on the following run. Use `since` for a one-off backfill.

---

## 3. Input example

```json
{
  "states": ["co", "ct", "ny", "or"],
  "keywords": [],
  "excludeKeywords": [],
  "entityTypeGroups": [],
  "includeForeignEntities": true,
  "maxItemsPerState": 500,
  "lookbackDays": 7,
  "overlapDays": 2,
  "resetState": false,
  "stateStoreName": "business-filings-state"
}
```

Filtered daily watchlist (example):

```json
{
  "states": ["co", "ny", "or"],
  "keywords": ["roofing", "restaurant", "logistics"],
  "entityTypeGroups": ["LLC", "Corporation"],
  "includeForeignEntities": false,
  "maxItemsPerState": 200
}
```

## 4. Output example (real records from the live local run, 2026-12-16)

Colorado:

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

New York:

```json
{
  "source": "ny",
  "sourceName": "New York Department of State — Corporations and Other Entities: All Filings (official open data)",
  "entityId": "261214005396",
  "corpId": "8156334",
  "name": "NESH PRODUCTION STUDIOS LLC",
  "entityType": "DOMESTIC LIMITED LIABILITY COMPANY",
  "entityTypeGroup": "LLC",
  "status": null,
  "formationDate": "2026-12-14",
  "filingType": "ARTICLES OF ORGANIZATION",
  "isForeign": false,
  "address": null,
  "city": null,
  "state": "NY",
  "zip": null,
  "country": null,
  "county": "Kings",
  "jurisdiction": "NY",
  "naics": null,
  "registeredAgentOrg": null,
  "officialUrl": null,
  "datasetRecordUrl": "https://data.ny.gov/resource/63wc-4exh.json?film_num=261214005396",
  "sourceDataset": "https://data.ny.gov/Corporate-and-Other-Entities/Corporations-and-Other-Entities-All-Filings/63wc-4exh",
  "firstSeenAt": "2026-12-16T14:53:05.844Z"
}
```

Connecticut and Oregon examples are in `logs/sample-items.json` (12 records from the live E2E run).

### Run SUMMARY (key-value store `SUMMARY`, abbreviated from the live run)

```json
{
  "actor": "us-new-business-filings-monitor",
  "version": "1.0.0",
  "runAt": "2026-12-16T14:53:05.712Z",
  "totals": { "scanned": 16, "delivered": 12, "duplicates": 0, "filtered": 0, "invalid": 0, "errors": 0, "requests": 4 },
  "sources": {
    "co": { "windowStart": "2026-12-12", "rowsFetched": 1000, "scanned": 4, "delivered": 3, "truncated": true, "watermarkAfter": "2026-12-16" },
    "ct": { "windowStart": "2026-12-12", "rowsFetched": 396,  "scanned": 4, "delivered": 3, "truncated": true, "watermarkAfter": "2026-12-15" },
    "ny": { "windowStart": "2026-12-12", "rowsFetched": 1000, "scanned": 4, "delivered": 3, "truncated": true, "watermarkAfter": "2026-12-14" },
    "or": { "windowStart": "2026-12-12", "rowsFetched": 599,  "scanned": 4, "delivered": 3, "truncated": true, "watermarkAfter": "2026-12-15" }
  }
}
```

Second run with the same window delivered the **next** 12 unseen records and skipped 12 duplicates (3 per state) — proving dedupe and cap carry-over.

---

## 5. Pricing proposal — Pay Per Event (PPE)

| Event key | Event title | Price (USD per event) | Charged when |
| --- | --- | --- | --- |
| `apify-default-dataset-item` (primary) | New business record delivered | Tiered: **FREE $0.004 · BRONZE $0.003 · SILVER $0.0025 · GOLD $0.002 · PLATINUM $0.0015 · DIAMOND $0.0015** | One normalized record written to the dataset |
| `apify-actor-start` | Actor start | $0.0001 (platform-standard, per GB memory) | Actor starts |
| — | duplicates, filtered-out rows, invalid rows, errors, empty runs | **$0** | never written to the dataset |

**Reasoning**

- 98% of Store Actors and every new listing use pay-per-event; monthly rental was retired in Oct 2026 (apifystats census 2026-12-16). PPE also lets "no news" scheduled runs cost effectively nothing — ideal for a monitor.
- Competitor anchor: the incumbent "US New Business Leads" Actor charges **$4 / 1,000 records on FREE** ($0.004/record) and ~$0.003–0.0036 on paid tiers; the 17-source monitor uses the default-dataset-item primary event. We price at **$0.0025/record on SILVER+** — 37.5% below the $4/1K FREE-tier anchor, with a deliberately higher FREE-tier price ($0.004) because Free-plan users generate no developer revenue and free-tier usage is a cost risk.
- Example bills (at $0.0025/record):
  - All four states, unfiltered, daily: ~2,000–2,400 new records/day → ~$1.50–$1.80 per day (~$45–55/month).
  - One state (Colorado, ~600/day) unfiltered: ~$1.50/day (~$45/month).
  - Keyword-filtered watchlist (e.g. "roofing" + "restaurant", ~20 records/day): ~$0.05/day (~$1.50/month).
  - Weekly run with nothing new: start fee only (< $0.001).
- **Developer economics:** Apify keeps 20%, developer gets 80% (`profit = 0.8 × revenue − platform usage costs`). A single anchor user monitoring all four states daily at list price ≈ $45/month → ~$36 net before compute. Payout: monthly around the 21st–25th, minimum $20 via PayPal/Wise (KYC required).
- Cost control for buyers: `maxItemsPerState` caps records per run; charge happens per delivered dataset item only.

---

## 6. Publish checklist (what remains — needs the user's Apify account)

Publishing is **free** (no card required to list); creating an Actor requires an Apify account login. The Actor has **not** been pushed to any account yet (this session: zero spend, no new external accounts).

1. User: create / log in to an Apify account (apify.com) — e.g. with the Google account or `gentien66@gmail.com`.
2. Local: `cd challenge-day1/apify-actors/01-niche-actor && npm install -g apify-cli && apify login` (browser or token) → `apify push`.
   - Alternatively upload via Apify Console → Actors → Create new → "Push from CLI/Git".
3. Console → Actor → **Pricing**: switch to Pay per event; add primary event `apify-default-dataset-item` with tiered prices above; keep `apify-actor-start` default. (Free plan allows running the Actor in Console with $5/month platform credit for testing.)
4. Console → **Publication**: paste title, tagline, long description (above), categories `LEAD_GENERATION` + `BUSINESS`, tags, input/output examples; README is taken from the repo README.md.
5. Run once in Console (default input) → check dataset + SUMMARY → **Publish to Store** (Apify reviews new Actors; keep the README and input schema as-is — validation already covered by tests).
6. Optional: create a daily Schedule task for the user's own watchlist once a paying use case is chosen.

---

## 7. 짱4 운영 메모 (Korean — for the main agent, not for the Store paste)

- 완성 위치: `challenge-day1/apify-actors/01-niche-actor/` (표준 Apify Actor 구조 + 단위 테스트 38건 + 실제 4개 주 API 라이브 E2E 통과).
- 이번 실행 지출 **0원** (npm 설치는 무료 공개 패키지, 외부 계정 미생성). Apify 게시는 무료이지만 **Apify 계정 로그인 필요** → 사용자 역할로 남김.
- 라이브 E2E: `npm run test:live` → 4개 주 전부 응답, 1회차 12건(4요청)·2회차 12건 신규 + 12건 중복 스킵 확인 (`logs/live-e2e-summary.json`, `logs/sample-items.json`).
- Store 공개 전 가격·카테고리는 Console에서 설정해야 한다(코드가 아닌 설정). README·LISTING 문안 그대로 사용 가능.
- 주의: 수집 대상은 공개 사업자 등록 데이터이며, 등록대리인 개인 이름·이메일은 의도적으로 제외했다. 각 주 데이터 약관은 데이터셋 페이지 참고.
