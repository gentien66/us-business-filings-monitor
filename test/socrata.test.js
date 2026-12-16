import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchSocrataRows } from '../src/lib/socrata.js';

const jsonResponse = (body, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
});

test('fetchSocrataRows pages with $limit/$offset and stops on a short page', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
        calls.push(url);
        const u = new URL(url);
        const offset = Number(u.searchParams.get('$offset'));
        if (offset === 0) return jsonResponse([{ id: 1 }, { id: 2 }]);
        return jsonResponse([{ id: 3 }]);
    };

    const { rows, requests, capped } = await fetchSocrataRows({
        apiBaseUrl: 'https://data.example.gov/resource/abcd-1234.json',
        params: { $select: 'id', $where: "x >= '2026-12-01'" },
        maxRows: 100,
        pageSize: 2,
        fetchImpl,
        sleep: async () => {},
    });

    assert.deepEqual(rows.map((r) => r.id), [1, 2, 3]);
    assert.equal(requests, 2);
    assert.equal(capped, false);
    assert.equal(calls.length, 2);

    const first = new URL(calls[0]);
    assert.equal(first.searchParams.get('$limit'), '2');
    assert.equal(first.searchParams.get('$offset'), '0');
    assert.equal(first.searchParams.get('$where'), "x >= '2026-12-01'");
    const second = new URL(calls[1]);
    assert.equal(second.searchParams.get('$offset'), '2');
});

test('fetchSocrataRows stops at maxRows and reports capped', async () => {
    const fetchImpl = async () => jsonResponse([{ id: 1 }, { id: 2 }]);
    const { rows, capped } = await fetchSocrataRows({
        apiBaseUrl: 'https://data.example.gov/resource/abcd-1234.json',
        params: {},
        maxRows: 2,
        pageSize: 2,
        fetchImpl,
        sleep: async () => {},
    });
    assert.equal(rows.length, 2);
    assert.equal(capped, true);
});

test('fetchSocrataRows retries 429 and then succeeds', async () => {
    let n = 0;
    const sleeps = [];
    const fetchImpl = async () => {
        n += 1;
        if (n === 1) return jsonResponse({ error: 'rate limited' }, 429);
        return jsonResponse([{ id: 1 }]);
    };
    const { rows, requests } = await fetchSocrataRows({
        apiBaseUrl: 'https://data.example.gov/resource/abcd-1234.json',
        params: {},
        maxRows: 10,
        pageSize: 10,
        fetchImpl,
        sleep: async (ms) => sleeps.push(ms),
    });
    assert.equal(rows.length, 1);
    assert.equal(requests, 2);
    assert.deepEqual(sleeps, [500]);
});

test('fetchSocrataRows does not retry a 400 and throws with the response body', async () => {
    let n = 0;
    const fetchImpl = async () => {
        n += 1;
        return jsonResponse({ error: 'bad query' }, 400);
    };
    await assert.rejects(
        fetchSocrataRows({
            apiBaseUrl: 'https://data.example.gov/resource/abcd-1234.json',
            params: {},
            fetchImpl,
            sleep: async () => {},
        }),
        /HTTP 400/,
    );
    assert.equal(n, 1);
});

test('fetchSocrataRows rejects non-array payloads', async () => {
    const fetchImpl = async () => jsonResponse({ error: 'unexpected' });
    await assert.rejects(
        fetchSocrataRows({
            apiBaseUrl: 'https://data.example.gov/resource/abcd-1234.json',
            params: {},
            fetchImpl,
            sleep: async () => {},
        }),
        /not an array/,
    );
});
