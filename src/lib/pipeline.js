/**
 * Pure per-source processing pipeline: map rows -> drop invalid -> skip
 * already-seen -> apply filters -> cap delivery -> update state.
 *
 * Kept free of Apify SDK calls so it can be unit-tested with fixtures.
 */
import { applyFilters } from './filters.js';
import { buildNextState } from './state.js';

/**
 * @param {object} args
 * @param {object} args.source Source adapter (see src/sources/*.js)
 * @param {object[]} args.rows Raw rows returned by the Socrata API
 * @param {object|null} args.prevState Previous state record for this source
 * @param {object} args.input Normalized input (lib/config.js)
 * @param {Date} args.now
 * @param {boolean} [args.fetchCapped=false] True when the fetch hit the scan cap
 * @returns {{ records: object[], nextState: object, stats: object }}
 */
export function processRows({ source, rows, prevState, input, now, fetchCapped = false }) {
    const seenSet = new Set(Array.isArray(prevState?.seenIds) ? prevState.seenIds : []);
    let watermark = prevState?.watermarkDate ?? null;
    const newSeen = [];
    const records = [];

    let scanned = 0;
    let duplicates = 0;
    let filtered = 0;
    let invalid = 0;
    let truncated = Boolean(fetchCapped);

    for (const row of rows) {
        scanned += 1;
        const record = source.mapRow(row);
        if (!record || !record.entityId) {
            invalid += 1;
            continue;
        }

        const id = record.entityId;
        if (seenSet.has(id)) {
            duplicates += 1;
            continue;
        }

        // Watermark advances across every valid, not-yet-seen record (even
        // filtered ones) so the window moves forward on later runs.
        if (record.formationDate && (!watermark || record.formationDate > watermark)) {
            watermark = record.formationDate;
        }

        if (!applyFilters(record, input)) {
            seenSet.add(id);
            newSeen.push(id);
            filtered += 1;
            continue;
        }

        if (records.length >= input.maxItemsPerState) {
            truncated = true;
            break;
        }

        seenSet.add(id);
        newSeen.push(id);
        record.firstSeenAt = now.toISOString();
        records.push(record);
    }

    const nextState = buildNextState({
        previous: prevState,
        sourceId: source.id,
        watermarkDate: watermark,
        newSeenIds: newSeen,
        now,
    });

    return {
        records,
        nextState,
        stats: {
            scanned,
            delivered: records.length,
            duplicates,
            filtered,
            invalid,
            truncated,
            seenAdded: newSeen.length,
            watermarkBefore: prevState?.watermarkDate ?? null,
            watermarkAfter: nextState.watermarkDate,
        },
    };
}
