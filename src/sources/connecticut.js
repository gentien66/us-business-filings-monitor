/**
 * Connecticut — Connecticut Business Registry, "Business Master" open dataset.
 * Source: https://data.ct.gov/Business/Connecticut-Business-Registry-Business-Master/n7gp-d28j
 *
 * Privacy note: this adapter deliberately does NOT select or emit
 * business_email_address, category_survey_email_address or any individual
 * officer/agent names. Only the business name, type, status, formation date,
 * principal business address, NAICS code and registry identifiers are used.
 */
import { classifyEntityType } from '../lib/classify.js';
import { toDateStr, toSoqlTimestamp } from '../lib/dates.js';
import { str, joinParts } from '../lib/util.js';

const SOURCE_ID = 'ct';
const SOURCE_NAME = 'Connecticut Business Registry — Business Master (official open data)';
const DATASET_PAGE_URL = 'https://data.ct.gov/Business/Connecticut-Business-Registry-Business-Master/n7gp-d28j';

const SELECT_FIELDS = [
    'id',
    'name',
    'business_type',
    'status',
    'sub_status',
    'accountnumber',
    'date_registration',
    'formation_place',
    'state_or_territory_formation',
    'citizenship',
    'billingstreet',
    'billing_unit',
    'billingcity',
    'billingstate',
    'billingpostalcode',
    'billingcountry',
    'naics_code',
].join(',');

export const connecticut = {
    id: SOURCE_ID,
    label: 'Connecticut',
    sourceName: SOURCE_NAME,
    apiBaseUrl: 'https://data.ct.gov/resource/n7gp-d28j.json',
    datasetPageUrl: DATASET_PAGE_URL,
    dateField: 'date_registration',

    buildParams({ since }) {
        return {
            $select: SELECT_FIELDS,
            $where: `date_registration >= '${toSoqlTimestamp(since)}' AND name IS NOT NULL`,
            $order: 'date_registration DESC, accountnumber DESC',
        };
    },

    mapRow(row) {
        const id = str(row.accountnumber) || str(row.id);
        const name = str(row.name);
        const formationDate = toDateStr(row.date_registration);
        if (!id || !name || !formationDate) return null;

        const entityType = str(row.business_type);
        const jurisdiction = str(row.state_or_territory_formation) || str(row.formation_place);
        const citizenship = str(row.citizenship);
        return {
            source: SOURCE_ID,
            sourceName: SOURCE_NAME,
            entityId: id,
            corpId: str(row.id),
            name,
            entityType,
            entityTypeGroup: classifyEntityType(entityType, SOURCE_ID),
            status: str(row.status),
            formationDate,
            filingType: null,
            isForeign: citizenship
                ? citizenship.toLowerCase() !== 'domestic'
                : Boolean(jurisdiction && jurisdiction.toLowerCase() !== 'connecticut'),
            address: joinParts(row.billingstreet, row.billing_unit),
            city: str(row.billingcity),
            state: str(row.billingstate) || 'CT',
            zip: str(row.billingpostalcode),
            country: str(row.billingcountry),
            county: null,
            jurisdiction: jurisdiction || 'CT',
            naics: str(row.naics_code),
            registeredAgentOrg: null,
            officialUrl: null,
            datasetRecordUrl: row.id
                ? `https://data.ct.gov/resource/n7gp-d28j.json?id=${encodeURIComponent(row.id)}`
                : null,
            sourceDataset: DATASET_PAGE_URL,
        };
    },
};
