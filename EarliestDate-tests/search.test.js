'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync('EarliestDate-source/helpers/earliestDateSearch.js', 'utf8');

function setup(reply) {
    let clock = 10000;
    const requests = [];
    class FakeDate extends Date { static now() { return clock; } }
    const context = { window: {}, URLSearchParams, Date: FakeDate,
        requestTimeout: (fn, ms) => { if (ms < 30000) { clock += ms; queueMicrotask(fn); } return 1; },
        clearTimeout() {}, newStringList: () => ({ add() {} }),
        app: { utils: { web: { getURLContentAsync: url => {
            requests.push({ url: new URL(url), time: clock });
            return reply(new URL(url), requests.length);
        } } } }
    };
    vm.createContext(context);
    vm.runInContext(code, context);
    return { api: context.window.earliestDateSearch, requests };
}
const json = value => Promise.resolve(JSON.stringify(value));
const recording = (id, date, score = 100) => ({ id, title: 'Song', score, 'first-release-date': '1900', releases: [{ date, title: 'Album ' + id }], 'artist-credit': [{ name: 'Credited', artist: {name: 'Artist'} }] });

test('uses the MM4 query and returns the earliest included release for each recording', async () => {
    const mock = setup(() => json({ recordings: [recording('late', '1994'), recording('early', '1985-07-08', 99)] }));
    const rows = await mock.api.search('Artist', 'Song', () => true);
    assert.deepEqual(Array.from(rows, row => row.year), ['1985', '1994']);
    assert.equal(rows[0].album, 'Album early');
    assert.equal(rows[0].date, '1985-07-08');
    assert.equal(rows[0].artist, 'Artist');
    assert.equal(mock.requests.length, 1);
    assert.equal(mock.requests[0].url.searchParams.get('limit'), '100');
    assert.equal(mock.requests[0].url.searchParams.get('query'), '"Song" AND artistname:"Artist" AND status:"Official"');
    assert.equal(mock.requests[0].url.protocol, 'https:');
});

test('sorts all returned recordings by their included release dates without a score cutoff', async () => {
    const mock = setup(() => json({ recordings: [
        ...Array.from({length: 7}, (_, i) => recording(String(i), String(1990 + i))),
        recording('weak', '1960', 75), recording('invalid', '1869'), recording('missing', '')
    ] }));
    const rows = await mock.api.search('Artist', 'Song', () => true);
    assert.deepEqual(Array.from(rows, row => row.year), ['1960','1990','1991','1992','1993']);
});

test('uses the earliest included release per recording and preserves MM4 date handling', async () => {
    const first = recording('one', '1970');
    first.releases.push({date:'1966-00-00',title:'Earlier'}, {date:'1966-00-00',title:'Tie'}, {date:'2030',title:'Outside MM4 range'});
    const mock = setup(() => json({recordings:[first]}));
    const rows = await mock.api.search('Artist','Song',() => true);
    assert.equal(rows[0].year, '1966');
    assert.equal(rows[0].date, '1966');
    assert.equal(rows[0].album, 'Tie');
});

test('cancels stale searches and normalizes the first artist', async () => {
    let current = true;
    const mock = setup(() => { current = false; return json({ recordings: [] }); });
    assert.equal(mock.api.firstArtist('Beatles, The; Guest'), 'The Beatles');
    await assert.rejects(mock.api.search('Artist','Song',() => current), /cancelled/);
});

test('retries throttling and reports malformed responses', async () => {
    const mock = setup((url, n) => n === 1 ? Promise.reject(503) : Promise.resolve('invalid'));
    await assert.rejects(mock.api.search('Artist','Song',() => true), /invalid response/);
    assert.equal(mock.requests.length, 2);
    assert.ok(mock.requests[1].time - mock.requests[0].time >= 3000);
});

test('recognizes HTTP errors and retries unknown network errors', async () => {
    const forbidden = setup(() => Promise.reject([403,'Forbidden']));
    await assert.rejects(forbidden.api.search('Artist','Song',() => true), /HTTP 403/);
    assert.equal(forbidden.requests.length, 1);
    const recover = setup((url, n) => n === 1 ? Promise.reject([null,null]) : json({recordings:[]}));
    assert.equal((await recover.api.search('Artist','Song',() => true)).length, 0);
    assert.equal(recover.requests.length, 2);
});

test('spaces simultaneous requests and rejects invalid recording data', async () => {
    const mock = setup(() => json({recordings:[]}));
    await Promise.all([mock.api.search('A','B',() => true), mock.api.search('C','D',() => true)]);
    assert.ok(mock.requests[1].time - mock.requests[0].time >= 1100);
    const invalid = setup(() => json({recordings:null}));
    await assert.rejects(invalid.api.search('A','B',() => true), /Invalid recording search/);
});

test('reports a timeout when the native request never settles', async () => {
    const context = { window:{}, URLSearchParams, Date, newStringList:() => ({add(){}}), clearTimeout(){},
        requestTimeout: fn => { queueMicrotask(fn); return 1; }, app:{utils:{web:{getURLContentAsync:() => new Promise(() => {})}}} };
    vm.createContext(context); vm.runInContext(code, context);
    await assert.rejects(context.window.earliestDateSearch.search('Artist','Song',() => true), /timed out/);
});
