/**
 * Input normalization and validation.
 */
import { toDateStr } from './dates.js';
import { ENTITY_TYPE_GROUPS } from './classify.js';

export const SOURCE_IDS = ['co', 'ct', 'ny', 'or'];
export const DEFAULT_STATE_STORE = 'business-filings-state';

const clampInt = (value, fallback, min, max) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.trunc(n)));
};

const toStringList = (value) => {
    if (value == null) return [];
    if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
    return String(value)
        .split(/[\n,]/)
        .map((v) => v.trim())
        .filter(Boolean);
};

/**
 * @param {object} raw Input from Actor.getInput()
 * @returns {object} fully populated input
 * @throws {Error} on invalid input (caller wraps it as ActorInputError)
 */
export function normalizeInput(raw = {}) {
    const input = raw && typeof raw === 'object' ? raw : {};

    let states = Array.isArray(input.states) && input.states.length > 0
        ? input.states.map((s) => String(s).trim().toLowerCase())
        : [...SOURCE_IDS];
    states = [...new Set(states)];
    const unknown = states.filter((s) => !SOURCE_IDS.includes(s));
    if (unknown.length > 0) {
        throw new Error(`Unknown state code(s): ${unknown.join(', ')}. Allowed: ${SOURCE_IDS.join(', ')}.`);
    }

    let since = null;
    if (input.since != null && input.since !== '') {
        since = toDateStr(input.since);
        if (!since) throw new Error(`Invalid "since" date: ${input.since}. Use YYYY-MM-DD.`);
    }

    const entityTypeGroups = toStringList(input.entityTypeGroups);
    const unknownGroups = entityTypeGroups.filter(
        (g) => !ENTITY_TYPE_GROUPS.some((valid) => valid.toLowerCase() === g.toLowerCase()),
    );
    if (unknownGroups.length > 0) {
        throw new Error(
            `Unknown entityTypeGroups value(s): ${unknownGroups.join(', ')}. Allowed: ${ENTITY_TYPE_GROUPS.join(', ')}.`,
        );
    }

    const stateStoreName = String(input.stateStoreName || DEFAULT_STATE_STORE).trim() || DEFAULT_STATE_STORE;

    return {
        states,
        lookbackDays: clampInt(input.lookbackDays, 7, 1, 60),
        overlapDays: clampInt(input.overlapDays, 2, 0, 14),
        maxItemsPerState: clampInt(input.maxItemsPerState, 500, 1, 1000),
        keywords: toStringList(input.keywords),
        excludeKeywords: toStringList(input.excludeKeywords),
        entityTypeGroups,
        includeForeignEntities: input.includeForeignEntities !== false,
        since,
        resetState: input.resetState === true,
        stateStoreName,
    };
}
