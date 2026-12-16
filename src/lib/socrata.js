/**
 * Minimal Socrata (SODA) JSON API client used by all four source adapters.
 *
 * - No API key required. Socrata's public tier throttles unauthenticated
 *   requests per IP; the actor sends one page at a time and retries
 *   429 / 5xx responses with a short backoff.
 * - Pages through results with $limit / $offset until fewer rows than the
 *   page size come back or maxRows is reached.
 */

export const DEFAULT_USER_AGENT = 'us-new-business-filings-monitor/1.0 (Apify Actor; official open data)';

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param {object} args
 * @param {string} args.apiBaseUrl e.g. https://data.colorado.gov/resource/4ykn-tg5h.json
 * @param {object} args.params SoQL parameters WITHOUT $limit / $offset
 * @param {number} [args.maxRows=5000] Hard cap on rows fetched for this source
 * @param {number} [args.pageSize=1000]
 * @param {typeof fetch} [args.fetchImpl]
 * @param {number} [args.retries=2]
 * @param {(ms:number)=>Promise<void>} [args.sleep]
 * @param {string} [args.userAgent]
 * @returns {Promise<{ rows: object[], requests: number, capped: boolean }>}
 */
export async function fetchSocrataRows({
    apiBaseUrl,
    params,
    maxRows = 5000,
    pageSize = 1000,
    fetchImpl = globalThis.fetch,
    retries = 2,
    sleep = defaultSleep,
    userAgent = DEFAULT_USER_AGENT,
}) {
    const rows = [];
    let requests = 0;
    let offset = 0;
    let capped = false;

    while (rows.length < maxRows) {
        const limit = Math.min(pageSize, maxRows - rows.length);
        const query = new URLSearchParams();
        for (const [k, v] of Object.entries(params)) {
            if (v === undefined || v === null) continue;
            query.set(k, String(v));
        }
        query.set('$limit', String(limit));
        query.set('$offset', String(offset));
        const url = `${apiBaseUrl}?${query.toString()}`;

        let response = null;
        let lastError = null;
        for (let attempt = 0; attempt <= retries; attempt++) {
            requests += 1;
            try {
                response = await fetchImpl(url, {
                    method: 'GET',
                    headers: { Accept: 'application/json', 'User-Agent': userAgent },
                });
                if (response.ok) break;
                const status = response.status;
                const body = await response.text().catch(() => '');
                lastError = new Error(
                    `Socrata request failed with HTTP ${status} for ${apiBaseUrl}: ${body.slice(0, 200)}`,
                );
                if (attempt < retries && (status === 429 || status >= 500 || status === 408)) {
                    await sleep(500 * 3 ** attempt);
                    response = null;
                    continue;
                }
                throw lastError;
            } catch (err) {
                // fetch() itself threw (network error / DNS / reset).
                if (response === null && attempt < retries && !/HTTP \d+/.test(String(err?.message))) {
                    lastError = err;
                    await sleep(500 * 3 ** attempt);
                    continue;
                }
                throw lastError || err;
            }
        }

        let page;
        try {
            page = await response.json();
        } catch (err) {
            throw new Error(`Socrata returned invalid JSON from ${apiBaseUrl}: ${err.message}`);
        }
        if (!Array.isArray(page)) {
            throw new Error(`Socrata returned an unexpected payload (not an array) from ${apiBaseUrl}`);
        }

        rows.push(...page);
        if (page.length < limit) break;
        offset += page.length;
        if (rows.length >= maxRows) {
            capped = true;
            break;
        }
    }

    return { rows, requests, capped };
}
