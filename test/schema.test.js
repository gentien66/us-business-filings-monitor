import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCE_LIST } from '../src/sources/index.js';
import { normalizeInput } from '../src/lib/config.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

test('actor.json declares the required Apify Actor structure', () => {
    const actor = readJson('.actor/actor.json');
    assert.equal(actor.actorSpecification, 1);
    assert.match(actor.name, /^[a-z0-9][a-z0-9-]*$/);
    assert.ok(actor.name.length <= 30, `actor name too long: ${actor.name.length}`);
    assert.match(actor.version, /^\d+\.\d+$/);
    assert.ok(actor.title.length > 0);
    assert.ok(actor.description.length > 0);
    assert.equal(actor.input, './input_schema.json');
    assert.equal(actor.dockerfile, '../Dockerfile');
    assert.equal(actor.storages.dataset, './dataset_schema.json');
    assert.ok(fs.existsSync(path.join(root, '.actor/input_schema.json')));
    assert.ok(fs.existsSync(path.join(root, '.actor/dataset_schema.json')));
    assert.ok(fs.existsSync(path.join(root, 'Dockerfile')));
    assert.ok(fs.existsSync(path.join(root, 'README.md')));
});

test('input_schema.json is a valid schemaVersion 1 object with all runtime inputs documented', () => {
    const schema = readJson('.actor/input_schema.json');
    assert.equal(schema.schemaVersion, 1);
    assert.equal(schema.type, 'object');
    assert.ok(schema.title && schema.description);
    const props = schema.properties;
    for (const key of [
        'states',
        'keywords',
        'excludeKeywords',
        'entityTypeGroups',
        'includeForeignEntities',
        'maxItemsPerState',
        'lookbackDays',
        'overlapDays',
        'since',
        'resetState',
        'stateStoreName',
    ]) {
        assert.ok(props[key], `missing input property: ${key}`);
    }
    for (const [key, prop] of Object.entries(props)) {
        assert.equal(typeof prop.title, 'string', `${key}.title`);
        assert.equal(typeof prop.description, 'string', `${key}.description`);
        assert.ok(['string', 'array', 'boolean', 'integer', 'object'].includes(prop.type), `${key}.type`);
    }
    assert.deepEqual(props.states.items.enum, ['co', 'ct', 'ny', 'or']);
    assert.deepEqual(props.states.default, ['co', 'ct', 'ny', 'or']);
    assert.equal(props.maxItemsPerState.minimum, 1);
    assert.equal(props.maxItemsPerState.maximum, 1000);
    assert.deepEqual(props.entityTypeGroups.items.enum, [
        'LLC',
        'Corporation',
        'Nonprofit',
        'Partnership',
        'Assumed Name',
        'Other',
    ]);

    // Every input described in the schema must normalize without throwing.
    const normalized = normalizeInput({});
    for (const key of Object.keys(props)) {
        assert.ok(key in normalized, `normalizeInput() is missing schema field: ${key}`);
    }
});

test('dataset_schema.json views reference fields that exist in the schema', () => {
    const schema = readJson('.actor/dataset_schema.json');
    assert.equal(schema.actorSpecification, 1);
    const defined = new Set(Object.keys(schema.fields.properties));
    assert.ok(Object.keys(schema.views).length >= 1);
    for (const [viewName, view] of Object.entries(schema.views)) {
        assert.ok(view.title, `${viewName}.title`);
        const fields = view.transformation.fields;
        assert.ok(Array.isArray(fields) && fields.length > 0);
        for (const f of fields) {
            assert.ok(defined.has(f), `view ${viewName} references undefined field: ${f}`);
        }
    }
    for (const core of ['source', 'name', 'entityTypeGroup', 'formationDate', 'firstSeenAt', 'datasetRecordUrl']) {
        assert.ok(defined.has(core), `dataset schema missing core field: ${core}`);
    }
});

test('each source builds a SoQL query with a date filter and no personal-data columns', () => {
    const forbiddenColumns = [
        'agentfirstname',
        'agentlastname',
        'agentmiddlename',
        'business_email_address',
        'category_survey_email_address',
        'first_name',
        'last_name',
        'mailing_address',
    ];
    const socrataHosts = {
        co: 'data.colorado.gov',
        ct: 'data.ct.gov',
        ny: 'data.ny.gov',
        or: 'data.oregon.gov',
    };
    for (const source of SOURCE_LIST) {
        assert.equal(new URL(source.apiBaseUrl).host, socrataHosts[source.id]);
        assert.ok(source.apiBaseUrl.endsWith('.json'));
        const params = source.buildParams({ since: '2026-12-15' });
        assert.ok(params.$select, `${source.id} has $select`);
        assert.ok(params.$where.includes("'2026-12-15T00:00:00.000'"), `${source.id} $where includes since`);
        assert.ok(params.$where.includes(source.dateField), `${source.id} $where filters on ${source.dateField}`);
        assert.ok(params.$order.includes('DESC'), `${source.id} orders newest first`);
        assert.equal(params.$limit, undefined, 'limit is added by the fetcher');
        const select = params.$select.toLowerCase();
        for (const col of forbiddenColumns) {
            assert.equal(select.includes(col), false, `${source.id} selects personal column ${col}`);
        }
    }
    // New York keeps only new-formation document types.
    const nyWhere = SOURCE_LIST.find((s) => s.id === 'ny').buildParams({ since: '2026-12-15' }).$where;
    assert.match(nyWhere, /ARTICLES OF ORGANIZATION/);
    assert.match(nyWhere, /CERTIFICATE OF INCORPORATION/);
    assert.match(nyWhere, /APPLICATION OF AUTHORITY/);
    // Oregon keeps only one row per entity (the principal place of business).
    const orWhere = SOURCE_LIST.find((s) => s.id === 'or').buildParams({ since: '2026-12-15' }).$where;
    assert.match(orWhere, /PRINCIPAL PLACE OF BUSINESS/);
});

test('package.json and Dockerfile are wired for Apify builds', () => {
    const pkg = readJson('package.json');
    assert.equal(pkg.type, 'module');
    assert.ok(pkg.dependencies.apify, 'apify SDK dependency is declared');
    assert.ok(pkg.scripts.start, 'npm start script exists');
    assert.ok(pkg.scripts.test, 'npm test script exists');
    assert.ok(fs.existsSync(path.join(root, pkg.main)), `main entry exists: ${pkg.main}`);

    const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
    assert.match(dockerfile, /^FROM apify\/actor-node:/m);
    assert.match(dockerfile, /npm install/);
    assert.match(dockerfile, /CMD npm start/);
});
