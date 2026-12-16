/**
 * Oregon — Secretary of State, "Active Businesses - ALL" open dataset.
 * Source: https://data.oregon.gov/Business/Active-Businesses-ALL/tckn-sxa6
 *
 * The Oregon dataset stores one row per (entity, name/address role). This
 * adapter reads only the "PRINCIPAL PLACE OF BUSINESS" rows (one per entity),
 * which gives a single business address without duplicating entities.
 *
 * Privacy note: the dataset also has REGISTERED AGENT / AUTHORIZED
 * REPRESENTATIVE rows that carry individual first_name / last_name values.
 * Those rows are excluded in the query and the name columns are never
 * selected or emitted.
 */
import { classifyEntityType } from '../lib/classify.js';
import { toDateStr, toSoqlTimestamp } from '../lib/dates.js';
import { str, joinParts, toHttpsUrl } from '../lib/util.js';

const SOURCE_ID = 'or';
const SOURCE_NAME = 'Oregon Secretary of State — Active Businesses (official open data)';
const DATASET_PAGE_URL = 'https://data.oregon.gov/Business/Active-Businesses-ALL/tckn-sxa6';

const SELECT_FIELDS = [
    'registry_number',
    'business_name',
    'entity_type',
    'registry_date',
    'associated_name_type',
    'address',
    'address_continued',
    'city',
    'state',
    'zip',
    'jurisdiction',
    'business_details',
].join(',');

export const oregon = {
    id: SOURCE_ID,
    label: 'Oregon',
    sourceName: SOURCE_NAME,
    apiBaseUrl: 'https://data.oregon.gov/resource/tckn-sxa6.json',
    datasetPageUrl: DATASET_PAGE_URL,
    dateField: 'registry_date',

    buildParams({ since }) {
        return {
            $select: SELECT_FIELDS,
            $where:
                `registry_date >= '${toSoqlTimestamp(since)}' ` +
                "AND associated_name_type = 'PRINCIPAL PLACE OF BUSINESS' AND business_name IS NOT NULL",
            $order: 'registry_date DESC, registry_number DESC',
        };
    },

    mapRow(row) {
        const id = str(row.registry_number);
        const name = str(row.business_name);
        const formationDate = toDateStr(row.registry_date);
        if (!id || !name || !formationDate) return null;

        const entityType = str(row.entity_type);
        const juris = str(row.jurisdiction);
        const details = row.business_details && typeof row.business_details === 'object' ? row.business_details : {};
        return {
            source: SOURCE_ID,
            sourceName: SOURCE_NAME,
            entityId: id,
            corpId: null,
            name,
            entityType,
            entityTypeGroup: classifyEntityType(entityType, SOURCE_ID),
            status: null,
            formationDate,
            filingType: null,
            isForeign:
                Boolean(entityType && /^FOREIGN/i.test(entityType)) || (juris ? juris.toUpperCase() !== 'OR' : false),
            address: joinParts(row.address, row.address_continued),
            city: str(row.city),
            state: str(row.state) || 'OR',
            zip: str(row.zip),
            country: null,
            county: null,
            jurisdiction: juris || 'OR',
            naics: null,
            registeredAgentOrg: null,
            officialUrl: toHttpsUrl(details.url),
            datasetRecordUrl:
                `https://data.oregon.gov/resource/tckn-sxa6.json?registry_number=${encodeURIComponent(id)}` +
                '&associated_name_type=PRINCIPAL%20PLACE%20OF%20BUSINESS',
            sourceDataset: DATASET_PAGE_URL,
        };
    },
};
