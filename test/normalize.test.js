import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { colorado } from '../src/sources/colorado.js';
import { connecticut } from '../src/sources/connecticut.js';
import { newyork } from '../src/sources/newyork.js';
import { oregon } from '../src/sources/oregon.js';

const load = (id) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${id}.json`, import.meta.url), 'utf8'));

const COMMON_KEYS = [
    'source',
    'sourceName',
    'entityId',
    'corpId',
    'name',
    'entityType',
    'entityTypeGroup',
    'status',
    'formationDate',
    'filingType',
    'isForeign',
    'address',
    'city',
    'state',
    'zip',
    'country',
    'county',
    'jurisdiction',
    'naics',
    'registeredAgentOrg',
    'officialUrl',
    'datasetRecordUrl',
    'sourceDataset',
];

test('Colorado fixture row maps to a normalized record', () => {
    const row = load('co')[0];
    const rec = colorado.mapRow(row);
    assert.deepEqual(Object.keys(rec).sort(), [...COMMON_KEYS].sort());
    assert.equal(rec.source, 'co');
    assert.equal(rec.entityId, '20268511819');
    assert.equal(rec.corpId, null);
    assert.equal(rec.name, 'Nova Gaming Inc');
    assert.equal(rec.entityType, 'DPC');
    assert.equal(rec.entityTypeGroup, 'Corporation');
    assert.equal(rec.status, 'Good Standing');
    assert.equal(rec.formationDate, '2026-12-16');
    assert.equal(rec.filingType, null);
    assert.equal(rec.isForeign, false);
    assert.equal(rec.address, '950 17th Street');
    assert.equal(rec.city, 'Denver');
    assert.equal(rec.state, 'CO');
    assert.equal(rec.zip, '80202');
    assert.equal(rec.country, 'US');
    assert.equal(rec.jurisdiction, 'CO');
    assert.equal(rec.registeredAgentOrg, 'Rocky Mountain RA LLC');
    assert.equal(
        rec.officialUrl,
        'https://www.coloradosos.gov/biz/BusinessEntityDetail.do?masterFileId=20268511819',
    );
    assert.equal(rec.datasetRecordUrl, 'https://data.colorado.gov/resource/4ykn-tg5h.json?entityid=20268511819');
    assert.equal(
        rec.sourceDataset,
        'https://data.colorado.gov/Business/Business-Entities-in-Colorado/4ykn-tg5h',
    );
});

test('Colorado address lines are joined and LLC code is grouped as LLC', () => {
    const rec = colorado.mapRow(load('co')[2]);
    assert.equal(rec.name, 'The choice logistics, LLC');
    assert.equal(rec.entityType, 'DLLC');
    assert.equal(rec.entityTypeGroup, 'LLC');
    assert.equal(rec.address, '5729 W Las Positas Blvd, 311');
    assert.equal(rec.city, 'Pleasanton');
    assert.equal(rec.state, 'CA');
});

test('Connecticut fixture row maps to a normalized record and flags foreign entities', () => {
    const rows = load('ct');
    const rec = connecticut.mapRow(rows[0]);
    assert.deepEqual(Object.keys(rec).sort(), [...COMMON_KEYS].sort());
    assert.equal(rec.source, 'ct');
    assert.equal(rec.entityId, '3566836');
    assert.equal(rec.corpId, '001eq00001nCMhZAAW');
    assert.equal(rec.name, 'KG Anesthesia Services LLC');
    assert.equal(rec.entityType, 'LLC');
    assert.equal(rec.entityTypeGroup, 'LLC');
    assert.equal(rec.status, 'Active');
    assert.equal(rec.formationDate, '2026-12-15');
    assert.equal(rec.isForeign, false);
    assert.equal(rec.address, '23 Grand Street');
    assert.equal(rec.city, 'Niantic');
    assert.equal(rec.state, 'CT');
    assert.equal(rec.zip, '06357');
    assert.equal(rec.jurisdiction, 'Connecticut');
    assert.equal(rec.naics, 'Offices of All Other Miscellaneous Health Practitioners (621399)');
    assert.equal(rec.officialUrl, null);
    assert.equal(rec.datasetRecordUrl, 'https://data.ct.gov/resource/n7gp-d28j.json?id=001eq00001nCMhZAAW');

    const foreign = connecticut.mapRow(rows[2]);
    assert.equal(foreign.name, 'Mainline Paving & Masonry LLC');
    assert.equal(foreign.isForeign, true);
    assert.equal(foreign.jurisdiction, 'MARYLAND');
});

test('New York filing row maps to a normalized record', () => {
    const rec = newyork.mapRow(load('ny')[0]);
    assert.deepEqual(Object.keys(rec).sort(), [...COMMON_KEYS].sort());
    assert.equal(rec.source, 'ny');
    assert.equal(rec.entityId, '261214005396');
    assert.equal(rec.corpId, '8156334');
    assert.equal(rec.name, 'NESH PRODUCTION STUDIOS LLC');
    assert.equal(rec.entityType, 'DOMESTIC LIMITED LIABILITY COMPANY');
    assert.equal(rec.entityTypeGroup, 'LLC');
    assert.equal(rec.status, null);
    assert.equal(rec.formationDate, '2026-12-14');
    assert.equal(rec.filingType, 'ARTICLES OF ORGANIZATION');
    assert.equal(rec.isForeign, false);
    assert.equal(rec.address, null);
    assert.equal(rec.city, null);
    assert.equal(rec.state, 'NY');
    assert.equal(rec.county, 'Kings');
    assert.equal(rec.jurisdiction, 'NY');
    assert.equal(rec.officialUrl, null);
    assert.equal(rec.datasetRecordUrl, 'https://data.ny.gov/resource/63wc-4exh.json?film_num=261214005396');
});

test('New York foreign filing is flagged as foreign', () => {
    const row = load('ny')[0];
    const rec = newyork.mapRow({ ...row, entitytype: 'FOREIGN BUSINESS CORPORATION', documenttype: 'APPLICATION OF AUTHORITY' });
    assert.equal(rec.isForeign, true);
    assert.equal(rec.entityTypeGroup, 'Corporation');
    assert.equal(rec.filingType, 'APPLICATION OF AUTHORITY');
});

test('Oregon principal-place row maps to a normalized record and official URL becomes https', () => {
    const rows = load('or');
    const rec = oregon.mapRow(rows[0]);
    assert.deepEqual(Object.keys(rec).sort(), [...COMMON_KEYS].sort());
    assert.equal(rec.source, 'or');
    assert.equal(rec.entityId, '266405993');
    assert.equal(rec.name, 'SWEETHEART FLORIST');
    assert.equal(rec.entityType, 'ASSUMED BUSINESS NAME');
    assert.equal(rec.entityTypeGroup, 'Assumed Name');
    assert.equal(rec.formationDate, '2026-12-15');
    assert.equal(rec.city, 'PORTLAND');
    assert.equal(rec.state, 'OR');
    assert.equal(rec.zip, '97236');
    assert.equal(rec.jurisdiction, 'OR');
    assert.equal(rec.isForeign, false);
    assert.match(rec.officialUrl, /^https:\/\/egov\.sos\.state\.or\.us\//);
    assert.match(rec.datasetRecordUrl, /registry_number=266405993/);

    const llc = oregon.mapRow(rows[1]);
    assert.equal(llc.entityTypeGroup, 'LLC');
    assert.equal(llc.name, 'UNDER FABRICATION LLC');
    assert.equal(llc.officialUrl.startsWith('https://'), true);
});

test('Invalid rows are dropped (missing fields or placeholder dates)', () => {
    for (const source of [colorado, connecticut, newyork, oregon]) {
        assert.equal(source.mapRow({}), null);
    }
    assert.equal(colorado.mapRow({ entityid: '1', entityname: 'X', entityformdate: '0001-01-01T00:00:00.000' }), null);
    assert.equal(connecticut.mapRow({ accountnumber: '1', name: 'X', date_registration: '0001-01-01T00:00:00.000' }), null);
    assert.equal(newyork.mapRow({ film_num: '1', corp_name: 'X', date_filed: 'not-a-date' }), null);
    assert.equal(oregon.mapRow({ registry_number: '1', business_name: 'X', registry_date: '' }), null);
});

test('No personal data fields leak into normalized records', () => {
    const forbidden = [
        'email',
        'first_name',
        'last_name',
        'agentfirstname',
        'agentlastname',
        'agentmiddlename',
        'agentprincipaladdress',
        'mailing_address',
        'officer',
    ];
    const records = [
        ...load('co').map((r) => colorado.mapRow(r)),
        ...load('ct').map((r) => connecticut.mapRow(r)),
        ...load('ny').map((r) => newyork.mapRow(r)),
        ...load('or').map((r) => oregon.mapRow(r)),
    ];
    assert.ok(records.every(Boolean));
    for (const rec of records) {
        const text = JSON.stringify(rec).toLowerCase();
        for (const word of forbidden) {
            assert.equal(text.includes(word), false, `record leaked "${word}": ${rec.name}`);
        }
    }
});
