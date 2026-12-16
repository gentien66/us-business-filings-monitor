/**
 * Colorado — Secretary of State, "Business Entities in Colorado" open dataset.
 * Source: https://data.colorado.gov/Business/Business-Entities-in-Colorado/4ykn-tg5h
 * Official entity detail: https://www.coloradosos.gov/biz/BusinessEntityDetail.do?masterFileId=<entityid>
 *
 * Privacy note: this adapter deliberately does NOT select or emit the
 * individual registered-agent name columns (agentfirstname, agentlastname)
 * or mailing addresses. Only the registered-agent *organization* name is
 * included (it is a business, not a person).
 */
import { classifyEntityType } from '../lib/classify.js';
import { toDateStr, toSoqlTimestamp } from '../lib/dates.js';
import { str, joinParts } from '../lib/util.js';

const SOURCE_ID = 'co';
const SOURCE_NAME = 'Colorado Secretary of State — Business Entities (official open data)';
const DATASET_PAGE_URL = 'https://data.colorado.gov/Business/Business-Entities-in-Colorado/4ykn-tg5h';

const SELECT_FIELDS = [
    'entityid',
    'entityname',
    'principaladdress1',
    'principaladdress2',
    'principalcity',
    'principalstate',
    'principalzipcode',
    'principalcountry',
    'entitystatus',
    'jurisdictonofformation',
    'entitytype',
    'entityformdate',
    'agentorganizationname',
].join(',');

export const colorado = {
    id: SOURCE_ID,
    label: 'Colorado',
    sourceName: SOURCE_NAME,
    apiBaseUrl: 'https://data.colorado.gov/resource/4ykn-tg5h.json',
    datasetPageUrl: DATASET_PAGE_URL,
    dateField: 'entityformdate',

    buildParams({ since }) {
        return {
            $select: SELECT_FIELDS,
            $where: `entityformdate >= '${toSoqlTimestamp(since)}' AND entityname IS NOT NULL`,
            $order: 'entityformdate DESC, entityid DESC',
        };
    },

    mapRow(row) {
        const id = str(row.entityid);
        const name = str(row.entityname);
        const formationDate = toDateStr(row.entityformdate);
        if (!id || !name || !formationDate) return null;

        const entityType = str(row.entitytype);
        const juris = str(row.jurisdictonofformation);
        return {
            source: SOURCE_ID,
            sourceName: SOURCE_NAME,
            entityId: id,
            corpId: null,
            name,
            entityType,
            entityTypeGroup: classifyEntityType(entityType, SOURCE_ID),
            status: str(row.entitystatus),
            formationDate,
            filingType: null,
            isForeign: juris ? juris.toUpperCase() !== 'CO' : false,
            address: joinParts(row.principaladdress1, row.principaladdress2),
            city: str(row.principalcity),
            state: str(row.principalstate) || 'CO',
            zip: str(row.principalzipcode),
            country: str(row.principalcountry),
            county: null,
            jurisdiction: juris || 'CO',
            naics: null,
            registeredAgentOrg: str(row.agentorganizationname),
            officialUrl: `https://www.coloradosos.gov/biz/BusinessEntityDetail.do?masterFileId=${encodeURIComponent(id)}`,
            datasetRecordUrl: `https://data.colorado.gov/resource/4ykn-tg5h.json?entityid=${encodeURIComponent(id)}`,
            sourceDataset: DATASET_PAGE_URL,
        };
    },
};
