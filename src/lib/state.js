/**
 * "Only new" bookkeeping.
 *
 * For each state source the actor keeps one small JSON record in a named
 * key-value store:
 *
 *   {
 *     "version": 1,
 *     "source": "co",
 *     "watermarkDate": "2026-12-16",   // latest formation date ever processed
 *     "seenIds": ["20268511819", ...], // bounded list of processed entity ids
 *     "lastRunAt": "2026-12-16T15:00:00.000Z"
 *   }
 *
 * The next run starts reading from (watermarkDate - overlapDays) so that
 * records published late (state portals batch-load data) are re-read but
 * never delivered twice, because their ids are already in seenIds.
 */
import { addDays, todayStr } from './dates.js';

export const MAX_SEEN_IDS = 20000;

/**
 * Decide the first calendar date (YYYY-MM-DD, inclusive) to read for a source.
 *
 * Priority:
 *   1. explicit `since` input (backfill / one-off query)
 *   2. saved watermark minus `overlapDays` (incremental, scheduled runs)
 *   3. today minus `lookbackDays` (first run / after resetState)
 *
 * @param {{ input: object, state: object|null, now?: Date }} args
 * @returns {string}
 */
export function computeWindowStart({ input, state, now = new Date() }) {
    if (input.since) return input.since;
    if (state?.watermarkDate && !input.resetState) {
        return addDays(state.watermarkDate, -input.overlapDays);
    }
    return addDays(todayStr(now), -input.lookbackDays);
}

/**
 * Build the next state object after a run.
 *
 * @param {object} args
 * @param {object|null} args.previous Previous state record (or null)
 * @param {string} args.sourceId
 * @param {string|null} args.watermarkDate Latest formation date processed in this run
 * @param {string[]} args.newSeenIds Ids processed in this run (not previously seen)
 * @param {Date} [args.now]
 * @returns {object}
 */
export function buildNextState({ previous, sourceId, watermarkDate, newSeenIds, now = new Date() }) {
    const prevIds = Array.isArray(previous?.seenIds) ? previous.seenIds : [];
    const uniqueNew = [...new Set(newSeenIds)];
    const seenSet = new Set(prevIds);
    for (const id of uniqueNew) seenSet.add(id);
    let seenIds = [...seenSet];
    if (seenIds.length > MAX_SEEN_IDS) seenIds = seenIds.slice(seenIds.length - MAX_SEEN_IDS);

    const prevWatermark = previous?.watermarkDate || null;
    let nextWatermark = prevWatermark;
    if (watermarkDate && (!prevWatermark || watermarkDate > prevWatermark)) nextWatermark = watermarkDate;

    return {
        version: 1,
        source: sourceId,
        watermarkDate: nextWatermark,
        seenIds,
        lastRunAt: now.toISOString(),
    };
}
