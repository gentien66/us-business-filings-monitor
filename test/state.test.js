import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeInput } from '../src/lib/config.js';
import { processRows } from '../src/lib/pipeline.js';
import { buildNextState, computeWindowStart, MAX_SEEN_IDS } from '../src/lib/state.js';
import { colorado } from '../src/sources/colorado.js';

const load = (id) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${id}.json`, import.meta.url), 'utf8'));
const NOW = new Date('2026-12-16T15:00:00.000Z');

test('computeWindowStart: explicit since wins', () => {
    const input = normalizeInput({ since: '2026-12-01' });
    assert.equal(computeWindowStart({ input, state: { watermarkDate: '2026-12-15' }, now: NOW }), '2026-12-01');
});

test('computeWindowStart: state watermark minus overlap days', () => {
    const input = normalizeInput({ overlapDays: 2 });
    assert.equal(computeWindowStart({ input, state: { watermarkDate: '2026-12-16' }, now: NOW }), '2026-12-14');
    const zeroOverlap = normalizeInput({ overlapDays: 0 });
    assert.equal(computeWindowStart({ input: zeroOverlap, state: { watermarkDate: '2026-12-16' }, now: NOW }), '2026-12-16');
});

test('computeWindowStart: first run uses lookbackDays from today (UTC)', () => {
    const input = normalizeInput({ lookbackDays: 7 });
    assert.equal(computeWindowStart({ input, state: null, now: NOW }), '2026-12-09');
});

test('computeWindowStart: resetState ignores saved watermark', () => {
    const input = normalizeInput({ resetState: true, lookbackDays: 3 });
    assert.equal(computeWindowStart({ input, state: { watermarkDate: '2025-01-01' }, now: NOW }), '2026-12-13');
});

test('buildNextState merges seen ids, keeps the max watermark and trims old ids', () => {
    const previous = { watermarkDate: '2026-12-10', seenIds: ['a', 'b'] };
    const next = buildNextState({
        previous,
        sourceId: 'co',
        watermarkDate: '2026-12-12',
        newSeenIds: ['c', 'b'],
        now: NOW,
    });
    assert.equal(next.watermarkDate, '2026-12-12');
    assert.deepEqual(next.seenIds, ['a', 'b', 'c']);
    assert.equal(next.lastRunAt, NOW.toISOString());

    const older = buildNextState({ previous, sourceId: 'co', watermarkDate: '2026-12-09', newSeenIds: [], now: NOW });
    assert.equal(older.watermarkDate, '2026-12-10');

    const many = Array.from({ length: MAX_SEEN_IDS + 10 }, (_, i) => `id-${i}`);
    const trimmed = buildNextState({ previous: null, sourceId: 'co', watermarkDate: null, newSeenIds: many, now: NOW });
    assert.equal(trimmed.seenIds.length, MAX_SEEN_IDS);
    assert.equal(trimmed.seenIds[0], 'id-10');
    assert.equal(trimmed.seenIds.at(-1), `id-${MAX_SEEN_IDS + 9}`);
});

test('processRows: first run delivers all new records and saves watermark + seen ids', () => {
    const rows = load('co');
    const input = normalizeInput({ states: ['co'] });
    const { records, nextState, stats } = processRows({
        source: colorado,
        rows,
        prevState: null,
        input,
        now: NOW,
    });
    assert.equal(records.length, 3);
    assert.equal(stats.delivered, 3);
    assert.equal(stats.duplicates, 0);
    assert.equal(stats.filtered, 0);
    assert.equal(records[0].firstSeenAt, NOW.toISOString());
    assert.equal(nextState.watermarkDate, '2026-12-16');
    assert.deepEqual(nextState.seenIds.sort(), ['20268511814', '20268511816', '20268511819'].sort());
});

test('processRows: second run over the same rows delivers nothing (dedupe)', () => {
    const rows = load('co');
    const input = normalizeInput({ states: ['co'] });
    const first = processRows({ source: colorado, rows, prevState: null, input, now: NOW });
    const second = processRows({
        source: colorado,
        rows,
        prevState: first.nextState,
        input,
        now: new Date('2026-12-17T15:00:00.000Z'),
    });
    assert.equal(second.records.length, 0);
    assert.equal(second.stats.duplicates, 3);
    assert.equal(second.stats.delivered, 0);
    assert.equal(second.nextState.watermarkDate, '2026-12-16');
    assert.equal(second.nextState.seenIds.length, 3);
});

test('processRows: maxItemsPerState caps delivery and leaves the rest for the next run', () => {
    const rows = load('co');
    const input = normalizeInput({ states: ['co'], maxItemsPerState: 1 });
    const first = processRows({ source: colorado, rows, prevState: null, input, now: NOW });
    assert.equal(first.records.length, 1);
    assert.equal(first.stats.truncated, true);
    assert.equal(first.nextState.seenIds.length, 1);

    const second = processRows({ source: colorado, rows, prevState: first.nextState, input, now: NOW });
    assert.equal(second.records.length, 1);
    assert.notEqual(second.records[0].entityId, first.records[0].entityId);
});

test('processRows: filtered records are remembered, do not use quota and still advance watermark', () => {
    const rows = load('co');
    const input = normalizeInput({ states: ['co'], keywords: ['logistics'] });
    const first = processRows({ source: colorado, rows, prevState: null, input, now: NOW });
    assert.equal(first.records.length, 1);
    assert.equal(first.records[0].name, 'The choice logistics, LLC');
    assert.equal(first.stats.filtered, 2);
    assert.equal(first.stats.delivered, 1);
    assert.equal(first.nextState.seenIds.length, 3);
    assert.equal(first.nextState.watermarkDate, '2026-12-16');

    const second = processRows({ source: colorado, rows, prevState: first.nextState, input, now: NOW });
    assert.equal(second.records.length, 0);
    assert.equal(second.stats.duplicates, 3);
    assert.equal(second.stats.filtered, 0);
});

test('processRows: invalid rows are skipped and never become records', () => {
    const rows = [{}, { entityid: '1' }, ...load('co')];
    const input = normalizeInput({ states: ['co'] });
    const result = processRows({ source: colorado, rows, prevState: null, input, now: NOW });
    assert.equal(result.stats.invalid, 2);
    assert.equal(result.records.length, 3);
});
