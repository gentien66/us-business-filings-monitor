/**
 * US New Business Filings Monitor — Apify Actor entry point.
 *
 * Reads newly formed business entities from official state open-data APIs:
 *   - Colorado  (data.colorado.gov)   Business Entities
 *   - Connecticut (data.ct.gov)       Business Registry — Business Master
 *   - New York  (data.ny.gov)         Corporations and Other Entities: All Filings
 *   - Oregon    (data.oregon.gov)     Active Businesses (principal place of business)
 *
 * On each run it returns only records that were not processed on an earlier
 * run (scheduled "only new" mode). State is kept in a named key-value store.
 *
 * No login, no API key, no proxy, no HTML scraping: every source is an
 * official Socrata open-data JSON API published by the state government.
 */
import { Actor, log } from 'apify';
import { normalizeInput } from './lib/config.js';
import { processRows } from './lib/pipeline.js';
import { fetchSocrataRows } from './lib/socrata.js';
import { computeWindowStart } from './lib/state.js';
import { SOURCES } from './sources/index.js';

const ACTOR_VERSION = '1.0.0';
const PAGE_SIZE = 1000;
/** Safety cap on rows scanned per state per run (keeps one run cheap and bounded). */
const MAX_SCAN_ROWS_PER_STATE = 5000;

await Actor.init();

try {
    const rawInput = await Actor.getInput();
    const input = normalizeInput(rawInput ?? {});
    const now = new Date();

    const stateStore = await Actor.openKeyValueStore(input.stateStoreName);

    const summary = {
        actor: 'us-new-business-filings-monitor',
        version: ACTOR_VERSION,
        runAt: now.toISOString(),
        stateStoreName: input.stateStoreName,
        input: {
            states: input.states,
            lookbackDays: input.lookbackDays,
            overlapDays: input.overlapDays,
            maxItemsPerState: input.maxItemsPerState,
            keywords: input.keywords,
            excludeKeywords: input.excludeKeywords,
            entityTypeGroups: input.entityTypeGroups,
            includeForeignEntities: input.includeForeignEntities,
            since: input.since,
            resetState: input.resetState,
        },
        sources: {},
        totals: { scanned: 0, delivered: 0, duplicates: 0, filtered: 0, invalid: 0, errors: 0, requests: 0 },
    };

    const allRecords = [];

    for (const stateId of input.states) {
        const source = SOURCES[stateId];
        try {
            const prevState = input.resetState ? null : await stateStore.getValue(stateId);
            const windowStart = computeWindowStart({ input, state: prevState, now });
            const maxScanRows = Math.max(PAGE_SIZE, Math.min(MAX_SCAN_ROWS_PER_STATE, input.maxItemsPerState * 10));

            const { rows, requests, capped } = await fetchSocrataRows({
                apiBaseUrl: source.apiBaseUrl,
                params: source.buildParams({ since: windowStart }),
                maxRows: maxScanRows,
                pageSize: PAGE_SIZE,
            });

            const result = processRows({
                source,
                rows,
                prevState,
                input,
                now,
                fetchCapped: capped,
            });

            allRecords.push(...result.records);
            await stateStore.setValue(stateId, result.nextState);

            summary.sources[stateId] = {
                label: source.label,
                datasetPageUrl: source.datasetPageUrl,
                windowStart,
                requests,
                rowsFetched: rows.length,
                ...result.stats,
            };
            summary.totals.scanned += result.stats.scanned;
            summary.totals.delivered += result.stats.delivered;
            summary.totals.duplicates += result.stats.duplicates;
            summary.totals.filtered += result.stats.filtered;
            summary.totals.invalid += result.stats.invalid;
            summary.totals.requests += requests;

            log.info(
                `${stateId.toUpperCase()}: since ${windowStart} — scanned ${result.stats.scanned}, ` +
                    `new ${result.stats.delivered}, filtered ${result.stats.filtered}, ` +
                    `duplicates ${result.stats.duplicates}, watermark ${result.nextState.watermarkDate}` +
                    (result.stats.truncated ? ' (truncated: more rows remain for the next run)' : ''),
            );
        } catch (err) {
            log.error(`${stateId.toUpperCase()} source failed: ${err?.message || err}`);
            summary.sources[stateId] = {
                label: source.label,
                datasetPageUrl: source.datasetPageUrl,
                error: err?.message || String(err),
            };
            summary.totals.errors += 1;
        }
    }

    if (allRecords.length > 0) {
        await Actor.pushData(allRecords);
    }
    await Actor.setValue('SUMMARY', summary);

    if (summary.totals.errors === input.states.length) {
        await Actor.fail(`All selected state sources failed. See SUMMARY in the key-value store.`);
    }

    log.info(
        `Done: ${summary.totals.delivered} new business records delivered from ` +
            `${input.states.length - summary.totals.errors}/${input.states.length} state source(s).`,
    );
    await Actor.exit();
} catch (err) {
    log.error(`Actor failed: ${err?.stack || err}`);
    try {
        await Actor.setValue('SUMMARY', {
            actor: 'us-new-business-filings-monitor',
            version: ACTOR_VERSION,
            runAt: new Date().toISOString(),
            error: err?.message || String(err),
        });
    } catch {
        // ignore secondary failure when writing the summary
    }
    await Actor.fail(err?.message || String(err));
}
