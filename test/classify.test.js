import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyEntityType } from '../src/lib/classify.js';

test('Colorado entity type codes are classified', () => {
    const cases = {
        DLLC: 'LLC',
        FLLC: 'LLC',
        DPC: 'Corporation',
        FPC: 'Corporation',
        'DPC-PBC': 'Corporation',
        DNC: 'Nonprofit',
        FNC: 'Nonprofit',
        DLLP: 'Partnership',
        DLLLP: 'Partnership',
        DLP: 'Partnership',
        FLP: 'Partnership',
        FLLP: 'Partnership',
        DC56: 'Other',
    };
    for (const [raw, expected] of Object.entries(cases)) {
        assert.equal(classifyEntityType(raw, 'co'), expected, `CO ${raw}`);
    }
});

test('Connecticut business_type labels are classified', () => {
    const cases = {
        LLC: 'LLC',
        Stock: 'Corporation',
        'Non-Stock': 'Nonprofit',
        Religious: 'Nonprofit',
        'Limited Partnership': 'Partnership',
        LLP: 'Partnership',
        'General Partnerships': 'Partnership',
    };
    for (const [raw, expected] of Object.entries(cases)) {
        assert.equal(classifyEntityType(raw, 'ct'), expected, `CT ${raw}`);
    }
});

test('New York and Oregon long-form entity types are classified', () => {
    const cases = [
        ['DOMESTIC LIMITED LIABILITY COMPANY', 'LLC'],
        ['DOMESTIC PROFESSIONAL SERVICE LIMITED LIABILITY COMPANY', 'LLC'],
        ['FOREIGN LIMITED LIABILITY COMPANY', 'LLC'],
        ['DOMESTIC BUSINESS CORPORATION', 'Corporation'],
        ['FOREIGN PROFESSIONAL SERVICE CORPORATION', 'Corporation'],
        ['DOMESTIC NOT-FOR-PROFIT CORPORATION', 'Nonprofit'],
        ['DOMESTIC NOT-FOR-PROFIT CORPORATION (HOUSING DEVELOPMENT FUND COMPANY) (ARTICLE XI)', 'Nonprofit'],
        ['FOREIGN LIMITED PARTNERSHIP', 'Partnership'],
        ['DOMESTIC REGISTERED LIMITED LIABILITY PARTNERSHIP', 'Partnership'],
        ['ASSUMED BUSINESS NAME', 'Assumed Name'],
        ['DOMESTIC NONPROFIT CORPORATION', 'Nonprofit'],
    ];
    for (const [raw, expected] of cases) {
        assert.equal(classifyEntityType(raw, 'ny'), expected, `NY ${raw}`);
        assert.equal(classifyEntityType(raw, 'or'), expected, `OR ${raw}`);
    }
});

test('Empty or unknown entity types fall back to Other', () => {
    assert.equal(classifyEntityType(null, 'co'), 'Other');
    assert.equal(classifyEntityType('', 'ny'), 'Other');
    assert.equal(classifyEntityType('SOMETHING NEW', 'or'), 'Other');
});
