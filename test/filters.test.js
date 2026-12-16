import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInput } from '../src/lib/config.js';
import { applyFilters } from '../src/lib/filters.js';

const baseRecord = {
    name: 'Acme Roofing LLC',
    entityTypeGroup: 'LLC',
    isForeign: false,
};

test('keyword include matches names case-insensitively (any keyword)', () => {
    const input = normalizeInput({ keywords: ['roofing'] });
    assert.equal(applyFilters(baseRecord, input), true);
    assert.equal(applyFilters({ ...baseRecord, name: 'Best HVAC Corp' }, input), false);

    const any = normalizeInput({ keywords: ['hvac', 'ROOF'] });
    assert.equal(applyFilters({ ...baseRecord, name: 'Best HVAC Corp' }, any), true);
    assert.equal(applyFilters(baseRecord, any), true);
});

test('exclude keywords drop matching names', () => {
    const input = normalizeInput({ excludeKeywords: ['roofing'] });
    assert.equal(applyFilters(baseRecord, input), false);
    assert.equal(applyFilters({ ...baseRecord, name: 'Acme Plumbing LLC' }, input), true);
});

test('entity type group filter and foreign filter work', () => {
    const groups = normalizeInput({ entityTypeGroups: ['LLC', 'Corporation'] });
    assert.equal(applyFilters(baseRecord, groups), true);
    assert.equal(applyFilters({ ...baseRecord, entityTypeGroup: 'Nonprofit' }, groups), false);

    const domesticOnly = normalizeInput({ includeForeignEntities: false });
    assert.equal(applyFilters(baseRecord, domesticOnly), true);
    assert.equal(applyFilters({ ...baseRecord, isForeign: true }, domesticOnly), false);

    const withForeign = normalizeInput({ includeForeignEntities: true });
    assert.equal(applyFilters({ ...baseRecord, isForeign: true }, withForeign), true);
});

test('normalizeInput applies defaults and clamps numbers', () => {
    const input = normalizeInput({});
    assert.deepEqual(input.states, ['co', 'ct', 'ny', 'or']);
    assert.equal(input.lookbackDays, 7);
    assert.equal(input.overlapDays, 2);
    assert.equal(input.maxItemsPerState, 500);
    assert.equal(input.includeForeignEntities, true);
    assert.equal(input.since, null);
    assert.equal(input.resetState, false);
    assert.equal(input.stateStoreName, 'business-filings-state');

    const clamped = normalizeInput({ lookbackDays: 999, overlapDays: -5, maxItemsPerState: 99999 });
    assert.equal(clamped.lookbackDays, 60);
    assert.equal(clamped.overlapDays, 0);
    assert.equal(clamped.maxItemsPerState, 1000);
});

test('normalizeInput accepts comma/newline separated keyword strings and dedupes states', () => {
    const input = normalizeInput({ keywords: 'roofing, hvac\nplumbing', states: ['CO', 'co', 'ny'] });
    assert.deepEqual(input.keywords, ['roofing', 'hvac', 'plumbing']);
    assert.deepEqual(input.states, ['co', 'ny']);
});

test('normalizeInput rejects unknown states, dates and type groups', () => {
    assert.throws(() => normalizeInput({ states: ['tx'] }), /Unknown state/);
    assert.throws(() => normalizeInput({ since: 'yesterday' }), /Invalid "since" date/);
    assert.throws(() => normalizeInput({ entityTypeGroups: ['Trust'] }), /Unknown entityTypeGroups/);
});
