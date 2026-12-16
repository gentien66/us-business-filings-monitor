/**
 * New York — Department of State, "Corporations and Other Entities: All Filings"
 * open dataset.
 * Source: https://data.ny.gov/Corporate-and-Other-Entities/Corporations-and-Other-Entities-All-Filings/63wc-4exh
 *
 * The dataset lists every filing, so this adapter keeps only documents that
 * create a new entity:
 *   - ARTICLES OF ORGANIZATION  (LLC formation)
 *   - CERTIFICATE OF INCORPORATION (business / not-for-profit corporation formation)
 *   - APPLICATION OF AUTHORITY  (foreign entity qualification)
 *
 * New York does not publish a street address in this filing dataset; county
 * (cnty_prin_ofc) is included instead.
 */
import { classifyEntityType } from '../lib/classify.js';
import { toDateStr, toSoqlTimestamp } from '../lib/dates.js';
import { str } from '../lib/util.js';

const SOURCE_ID = 'ny';
const SOURCE_NAME = 'New York Department of State — Corporations and Other Entities: All Filings (official open data)';
const DATASET_PAGE_URL =
    'https://data.ny.gov/Corporate-and-Other-Entities/Corporations-and-Other-Entities-All-Filings/63wc-4exh';

export const NEW_FORMATION_DOCUMENT_TYPES = [
    'ARTICLES OF ORGANIZATION',
    'CERTIFICATE OF INCORPORATION',
    'APPLICATION OF AUTHORITY',
];

const SELECT_FIELDS = [
    'corpid_num',
    'film_num',
    'date_filed',
    'eff_date',
    'entitytype',
    'documenttype',
    'corp_name',
    'fict_name',
    'cnty_prin_ofc',
    'juris',
].join(',');

export const newyork = {
    id: SOURCE_ID,
    label: 'New York',
    sourceName: SOURCE_NAME,
    apiBaseUrl: 'https://data.ny.gov/resource/63wc-4exh.json',
    datasetPageUrl: DATASET_PAGE_URL,
    dateField: 'date_filed',

    buildParams({ since }) {
        const docList = NEW_FORMATION_DOCUMENT_TYPES.map((d) => `'${d}'`).join(',');
        return {
            $select: SELECT_FIELDS,
            $where: `date_filed >= '${toSoqlTimestamp(since)}' AND documenttype in(${docList}) AND corp_name IS NOT NULL`,
            $order: 'date_filed DESC, film_num DESC',
        };
    },

    mapRow(row) {
        const filmNum = str(row.film_num);
        const corpId = str(row.corpid_num);
        const id = filmNum || (corpId && row.date_filed ? `${corpId}-${toDateStr(row.date_filed)}` : null);
        const name = str(row.corp_name) || str(row.fict_name);
        const formationDate = toDateStr(row.date_filed);
        if (!id || !name || !formationDate) return null;

        const entityType = str(row.entitytype);
        const juris = str(row.juris);
        return {
            source: SOURCE_ID,
            sourceName: SOURCE_NAME,
            entityId: id,
            corpId,
            name,
            entityType,
            entityTypeGroup: classifyEntityType(entityType, SOURCE_ID),
            status: null,
            formationDate,
            filingType: str(row.documenttype),
            isForeign: Boolean(entityType && /^FOREIGN/i.test(entityType)) || (juris ? juris.toUpperCase() !== 'NY' : false),
            address: null,
            city: null,
            state: 'NY',
            zip: null,
            country: null,
            county: str(row.cnty_prin_ofc),
            jurisdiction: juris || 'NY',
            naics: null,
            registeredAgentOrg: null,
            officialUrl: null,
            datasetRecordUrl: filmNum
                ? `https://data.ny.gov/resource/63wc-4exh.json?film_num=${encodeURIComponent(filmNum)}`
                : null,
            sourceDataset: DATASET_PAGE_URL,
        };
    },
};
