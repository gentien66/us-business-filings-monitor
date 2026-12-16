/**
 * Normalize the free-form / coded entity types published by each state
 * registry into a small, consistent set of groups that can be filtered
 * the same way across states.
 *
 * Groups:
 *   LLC, Corporation, Nonprofit, Partnership, Assumed Name, Other
 */

const GROUPS = ['LLC', 'Corporation', 'Nonprofit', 'Partnership', 'Assumed Name', 'Other'];

/** Colorado publishes short codes instead of words. */
const COLORADO_CODES = {
    DLLC: 'LLC',
    FLLC: 'LLC',
    DPC: 'Corporation',
    FPC: 'Corporation',
    'DPC-PBC': 'Corporation',
    'DLCA-PBC': 'Corporation',
    DNC: 'Nonprofit',
    FNC: 'Nonprofit',
    DLLP: 'Partnership',
    DLLLP: 'Partnership',
    DLP: 'Partnership',
    FLP: 'Partnership',
    FLLP: 'Partnership',
    FO: 'Other',
};

/** Connecticut's business_type values are a mix of words and short labels. */
const CONNECTICUT_TYPES = {
    LLC: 'LLC',
    Stock: 'Corporation',
    'Non-Stock': 'Nonprofit',
    Religious: 'Nonprofit',
    'Limited Partnership': 'Partnership',
    LLP: 'Partnership',
    'General Partnerships': 'Partnership',
    'Limited Liability Partnership': 'Partnership',
};

/**
 * @param {string|null|undefined} raw Entity type as published by the registry.
 * @param {string} sourceId One of: co, ct, ny, or.
 * @returns {'LLC'|'Corporation'|'Nonprofit'|'Partnership'|'Assumed Name'|'Other'}
 */
export function classifyEntityType(raw, sourceId) {
    if (!raw) return 'Other';
    const text = String(raw).trim();
    const upper = text.toUpperCase();

    if (sourceId === 'co') {
        if (COLORADO_CODES[upper]) return COLORADO_CODES[upper];
    }
    if (sourceId === 'ct') {
        const ct = CONNECTICUT_TYPES[text] || CONNECTICUT_TYPES[upper];
        if (ct) return ct;
    }

    if (/ASSUMED\s+(BUSINESS\s+)?NAME|DBA|FICTITIOUS/.test(upper)) return 'Assumed Name';
    if (/NON[\s-]?PROFIT|NOT[\s-]?FOR[\s-]?PROFIT|NON[\s-]?STOCK|RELIGIOUS/.test(upper)) return 'Nonprofit';
    if (/LIMITED\s+LIABILITY\s+(COMPANY|PARTNERSHIP)|\bLLC\b|\bPLLC\b|\bLP\b|\bLLP\b|\bLLLP\b|PARTNERSHIP/.test(upper)) {
        // "DOMESTIC PROFESSIONAL SERVICE LIMITED LIABILITY COMPANY" and similar
        // professional service variants are still LLCs.
        return /PARTNERSHIP|\bLP\b|\bLLP\b|\bLLLP\b/.test(upper) ? 'Partnership' : 'LLC';
    }
    if (/CORPORATION|\bCORP\b|\bINCORPORATED\b|\bINC\.?\b/.test(upper)) return 'Corporation';

    return 'Other';
}

export { GROUPS as ENTITY_TYPE_GROUPS };
