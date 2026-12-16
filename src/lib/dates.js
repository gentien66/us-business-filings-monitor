/**
 * Date helpers. All dates in this actor are calendar dates (YYYY-MM-DD)
 * derived from the official state datasets. State datasets store
 * timezone-naive timestamps, so we treat them as UTC dates.
 */

/** Pad a number to two digits. */
const pad = (n) => String(n).padStart(2, '0');

/**
 * Convert a Date or ISO-like string into a YYYY-MM-DD calendar date.
 * Returns null for missing/invalid dates and for placeholder dates
 * such as "0001-01-01T00:00:00.000" found in some registry exports.
 *
 * @param {Date|string|null|undefined} value
 * @returns {string|null}
 */
export function toDateStr(value) {
    if (value == null || value === '') return null;
    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) return null;
        const y = value.getUTCFullYear();
        if (y < 1900) return null;
        return `${y}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
    }
    const s = String(value).trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return null;
    const y = Number(m[1]);
    if (y < 1900 || y > 2200) return null;
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return `${m[1]}-${m[2]}-${m[3]}`;
}

/**
 * Add (or subtract) whole days to a YYYY-MM-DD string (UTC arithmetic).
 *
 * @param {string} dateStr
 * @param {number} days
 * @returns {string}
 */
export function addDays(dateStr, days) {
    const base = toDateStr(dateStr);
    if (!base) throw new Error(`Invalid date: ${dateStr}`);
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + days);
    return toDateStr(dt);
}

/**
 * Today's UTC calendar date as YYYY-MM-DD.
 * @param {Date} [now]
 * @returns {string}
 */
export function todayStr(now = new Date()) {
    return toDateStr(now);
}

/**
 * Build the Socrata "floating timestamp" literal used in $where clauses.
 * @param {string} dateStr YYYY-MM-DD
 * @returns {string} e.g. 2026-12-14T00:00:00.000
 */
export function toSoqlTimestamp(dateStr) {
    const base = toDateStr(dateStr);
    if (!base) throw new Error(`Invalid date: ${dateStr}`);
    return `${base}T00:00:00.000`;
}
