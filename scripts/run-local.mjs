#!/usr/bin/env node
/**
 * Live end-to-end local runner for the Apify Actor.
 *
 * It seeds a local Apify key-value store with a real INPUT.json, starts
 * `src/main.js` as a child process with CRAWLEE_STORAGE_DIR pointing at a
 * throw-away local storage directory, reads back the dataset + SUMMARY +
 * named state store, and asserts the actor behaved as designed. Two
 * consecutive runs prove that:
 *   - all four official state APIs answer and return normalized records
 *   - the second run delivers only unseen records (dedupe + maxItems carry-over)
 *   - no personal-data fields are emitted
 *
 * Usage: npm run test:live
 *   (optional) node scripts/run-local.mjs --since 2026-12-14 --max 3 --out logs
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const argValue = (name, fallback) => {
    const i = args.indexOf(name);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const pad = (n) => String(n).padStart(2, '0');
const toDateStr = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (dateStr, days) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + days);
    return toDateStr(dt);
};

const today = toDateStr(new Date());
// State portals publish with a 0-3 day lag and sometimes batch-load a weekend.
// A 4-day backfill window guarantees rows from all four sources on any day.
const since = argValue('--since', addDays(today, -4));
const maxItems = Number(argValue('--max', '3'));
const outDir = path.resolve(root, argValue('--out', 'logs'));
const storageDir = path.join(root, '.local-run', 'storage');
const stateStoreName = 'business-filings-state';

const failures = [];
const checks = [];
const check = (condition, message, detail) => {
    if (condition) {
        checks.push(`PASS  ${message}`);
    } else {
        failures.push(`${message}${detail ? ` — ${detail}` : ''}`);
        checks.push(`FAIL  ${message}${detail ? ` — ${detail}` : ''}`);
    }
};

function resetDir(dir) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
}

function seedInput(input) {
    const kvDir = path.join(storageDir, 'key_value_stores', 'default');
    fs.mkdirSync(kvDir, { recursive: true });
    fs.writeFileSync(path.join(kvDir, 'INPUT.json'), JSON.stringify(input, null, 2));
}

function runActor(label) {
    const res = spawnSync(process.execPath, ['src/main.js'], {
        cwd: root,
        env: { ...process.env, CRAWLEE_STORAGE_DIR: storageDir, APIFY_LOG_LEVEL: 'INFO' },
        encoding: 'utf8',
        timeout: 240000,
    });
    console.log(`\n--- run ${label} (exit ${res.status}) ---`);
    console.log((res.stdout || '').trim().split('\n').slice(-12).join('\n'));
    if (res.stderr) console.log('stderr:', res.stderr.trim().split('\n').slice(-12).join('\n'));
    return res;
}

function readDataset() {
    const dsDir = path.join(storageDir, 'datasets', 'default');
    if (!fs.existsSync(dsDir)) return [];
    return fs
        .readdirSync(dsDir)
        .filter((f) => /^\d+\.json$/.test(f))
        .sort()
        .map((f) => JSON.parse(fs.readFileSync(path.join(dsDir, f), 'utf8')));
}

function readKv(name) {
    const p = path.join(storageDir, 'key_value_stores', 'default', name);
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function readState(sourceId) {
    const p = path.join(storageDir, 'key_value_stores', stateStoreName, sourceId);
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
}

// ---------------------------------------------------------------------------
resetDir(storageDir);
fs.mkdirSync(outDir, { recursive: true });

// Run 1 — explicit backfill window, 3 records per state
const input1 = {
    states: ['co', 'ct', 'ny', 'or'],
    since,
    maxItemsPerState: maxItems,
    keywords: [],
    excludeKeywords: [],
    entityTypeGroups: [],
    includeForeignEntities: true,
};
seedInput(input1);
const run1 = runActor('1 (backfill since ' + since + ')');
check(run1.status === 0, 'run 1 exits 0', run1.stderr?.slice(0, 400));

const items1 = readDataset();
const summary1 = readKv('SUMMARY');
check(Boolean(summary1) && !summary1.error, 'run 1 wrote SUMMARY without error', JSON.stringify(summary1).slice(0, 300));
check(items1.length === summary1?.totals?.delivered, `dataset matches SUMMARY (${items1.length} == ${summary1?.totals?.delivered})`);
check(items1.length > 0, 'run 1 delivered at least one record');

const sourcesSeen1 = new Set(items1.map((i) => i.source));
for (const sid of ['co', 'ct', 'ny', 'or']) {
    check(sourcesSeen1.has(sid), `run 1 has records from ${sid.toUpperCase()}`,
        JSON.stringify(summary1?.sources?.[sid] || null));
    check(summary1?.sources?.[sid]?.error == null, `${sid.toUpperCase()} source returned no error`);
}

const REQUIRED_KEYS = [
    'source', 'sourceName', 'entityId', 'name', 'entityTypeGroup', 'formationDate',
    'firstSeenAt', 'isForeign', 'jurisdiction', 'sourceDataset', 'datasetRecordUrl',
];
for (const item of items1) {
    for (const k of REQUIRED_KEYS) {
        if (!(k in item)) failures.push(`item missing key ${k}: ${JSON.stringify(item).slice(0, 200)}`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.formationDate)) failures.push(`bad formationDate: ${item.formationDate}`);
    if (Number.isNaN(Date.parse(item.firstSeenAt))) failures.push(`bad firstSeenAt: ${item.firstSeenAt}`);
}
check(failures.filter((f) => f.includes('item missing') || f.includes('bad ')).length === 0, 'all run 1 items carry the required fields and valid dates');

const PERSONAL = ['email', 'first_name', 'last_name', 'agentfirstname', 'agentlastname', 'business_email_address'];
const leaked = items1.filter((i) => PERSONAL.some((p) => JSON.stringify(i).toLowerCase().includes(p)));
check(leaked.length === 0, 'no personal-data fields in delivered items', leaked.map((i) => i.name).join(', '));

// State store: one file per state with watermark + seen ids
for (const sid of ['co', 'ct', 'ny', 'or']) {
    const st = readState(sid);
    check(Boolean(st) && Boolean(st.watermarkDate) && st.seenIds.length === items1.filter((i) => i.source === sid).length,
        `state store saved for ${sid.toUpperCase()} (watermark ${st?.watermarkDate}, seen ${st?.seenIds?.length})`);
}

// Run 2 — same window again: must skip everything already seen and deliver the next unseen records.
seedInput(input1);
const run2 = runActor('2 (same window — dedupe + cap carry-over)');
check(run2.status === 0, 'run 2 exits 0', run2.stderr?.slice(0, 400));

const items2 = readDataset();
const summary2 = readKv('SUMMARY');
const ids1 = new Set(items1.map((i) => `${i.source}:${i.entityId}`));
const ids2 = items2.map((i) => `${i.source}:${i.entityId}`);
const overlap = ids2.filter((k) => ids1.has(k));
check(overlap.length === 0, 'run 2 delivered zero duplicates of run 1 records', `overlap=${overlap.join(',')}`);
check((summary2?.totals?.duplicates || 0) >= 4, `run 2 counted duplicates skipped (${summary2?.totals?.duplicates})`);
check(items2.length > 0 && items2.length === summary2?.totals?.delivered, `run 2 delivered the next unseen records (${items2.length})`);
check(
    summary2?.sources && Object.values(summary2.sources).every((s) => s.duplicates >= 1),
    'each state reported at least one duplicate skipped on run 2',
    JSON.stringify(Object.fromEntries(Object.entries(summary2?.sources || {}).map(([k, v]) => [k, v.duplicates]))),
);

// Persist evidence
const evidence = {
    generatedAt: new Date().toISOString(),
    since,
    maxItemsPerState: maxItems,
    run1: { totals: summary1?.totals, sources: summary1?.sources, items: items1.length },
    run2: { totals: summary2?.totals, sources: summary2?.sources, items: items2.length },
    sampleItems: items1.slice(0, 8),
    checks: [...checks, ...failures.map((f) => `FAIL  ${f}`)],
    result: failures.length === 0 ? 'PASS' : 'FAIL',
};
fs.writeFileSync(path.join(outDir, 'live-e2e-summary.json'), JSON.stringify(evidence, null, 2));
fs.writeFileSync(path.join(outDir, 'sample-items.json'), JSON.stringify(items1, null, 2));

console.log('\n' + [...checks, ...failures.map((f) => `FAIL  ${f}`)].join('\n'));
console.log(`\nLIVE E2E: ${failures.length === 0 ? 'PASS' : 'FAIL'} — evidence: ${path.relative(root, outDir)}/live-e2e-summary.json`);
process.exit(failures.length === 0 ? 0 : 1);
