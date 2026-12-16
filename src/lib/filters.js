/**
 * Record-level filters applied before a new filing is delivered to the dataset.
 * Filtered-out records are remembered (their id joins the state), so the same
 * record is never reconsidered on later runs unless `resetState` is used.
 */

/**
 * @param {object} record Normalized record
 * @param {object} input Normalized actor input (see lib/config.js)
 * @returns {boolean} true when the record should be delivered
 */
export function applyFilters(record, input) {
    const name = (record.name || '').toLowerCase();

    if (input.keywords.length > 0) {
        const hasAny = input.keywords.some((kw) => name.includes(kw.toLowerCase()));
        if (!hasAny) return false;
    }

    if (input.excludeKeywords.length > 0) {
        const hasExcluded = input.excludeKeywords.some((kw) => name.includes(kw.toLowerCase()));
        if (hasExcluded) return false;
    }

    if (input.entityTypeGroups.length > 0) {
        const wanted = input.entityTypeGroups.some(
            (g) => g.toLowerCase() === (record.entityTypeGroup || '').toLowerCase(),
        );
        if (!wanted) return false;
    }

    if (!input.includeForeignEntities && record.isForeign) return false;

    return true;
}
