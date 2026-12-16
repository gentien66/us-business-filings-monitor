/** Small string helpers shared by the source adapters. */

/** Trim a value; empty strings become null. */
export function str(value) {
    if (value == null) return null;
    const s = String(value).trim();
    return s === '' ? null : s;
}

/** Join non-empty address parts with ", ". */
export function joinParts(...parts) {
    const clean = parts.map(str).filter(Boolean);
    return clean.length > 0 ? clean.join(', ') : null;
}

/** Upgrade an http(s) URL to https; return null for anything else. */
export function toHttpsUrl(value) {
    const s = str(value);
    if (!s) return null;
    if (s.startsWith('https://')) return s;
    if (s.startsWith('http://')) return `https://${s.slice('http://'.length)}`;
    return null;
}
