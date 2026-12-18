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
    const context = {
        window: {}, URLSearchParams, Date: FakeDate,
        setTimeout: (fn, ms) => { if (ms < 30000) { clock += ms; queueMicrotask(fn); } return 1; },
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
const recording = id => ({ id, title: 'Song', 'artist-credit': [{ name: 'Artist' }] });
const release = (date, status = 'Official') => ({ date, status, title: 'Release' });
const json = value => Promise.resolve(JSON.stringify(value));

test('browses every page and ranks the earliest official valid dates', async () => {
    const mock = setup(url => {
        if (url.pathname.endsWith('/recording/')) return json({ recordings: [recording('a'), recording('b')] });
        if (url.searchParams.get('recording') === 'b') return json({ 'release-count': 1, releases: [release('1980')] });
        if (url.searchParams.get('offset') === '0') return json({ 'release-count': 3, releases: [release('2001'), release('1900-02-29')] });
        return json({ 'release-count': 3, releases: [release('1978-05-04')] });
    });
    const progress = [];
    const rows = await mock.api.search('Artist', 'Song', () => true, (i, n) => progress.push([i,n]));
    assert.deepEqual(Array.from(rows, row => row.year), ['1978', '1980']);
    assert.deepEqual(progress, [[1,2],[2,2]]);
    assert.equal(mock.requests[2].url.searchParams.get('offset'), '2');
    assert.ok(mock.requests.every(r => r.url.protocol === 'https:'));
    for (let i=1; i<mock.requests.length; i++) assert.ok(mock.requests[i].time-mock.requests[i-1].time >= 1000);
});

test('limits relevance to five recordings and ignores unofficial and undated releases', async () => {
    const mock = setup(url => url.pathname.endsWith('/recording/')
        ? json({recordings: Array.from({length: 7}, (_, i) => recording(String(i)))})
        : json({'release-count': 2, releases:[release('1900','Bootleg'),release('')]}));
    const rows = await mock.api.search('Artist','Song',()=>true);
    assert.equal(rows.length,0);
    assert.equal(mock.requests.length,6);
    assert.equal(mock.requests[0].url.searchParams.get('limit'),'5');
});

test('fails on an incomplete release page', async () => {
    const mock=setup(url=>url.pathname.endsWith('/recording/') ? json({recordings:[recording('a')]}) : json({'release-count':1,releases:[]}));
    await assert.rejects(mock.api.search('Artist','Song',()=>true),/Incomplete release list/);
});

test('retries 503 and reports invalid JSON', async () => {
    const mock=setup((url,n)=>n===1 ? Promise.reject(503) : Promise.resolve('invalid'));
    await assert.rejects(mock.api.search('Artist','Song',()=>true),/invalid response/);
    assert.equal(mock.requests.length,2);
    assert.ok(mock.requests[1].time-mock.requests[0].time>=3000);
});

test('stale searches stop before browsing releases', async () => {
    let current=true;
    const mock=setup(()=>{current=false;return json({recordings:[recording('a')]});});
    await assert.rejects(mock.api.search('Artist','Song',()=>current),/cancelled/);
    assert.equal(mock.requests.length,1);
});

test('normalizes first artist', () => {
    const mock=setup(()=>json({}));
    assert.equal(mock.api.firstArtist('Beatles, The; Guest'),'The Beatles');
});

test('reports a retryable error after repeated service throttling', async () => {
    const mock=setup(()=>Promise.reject(429));
    await assert.rejects(mock.api.search('Artist','Song',()=>true),/HTTP 429/);
    assert.equal(mock.requests.length,3);
});

test('retries MediaMonkey errors without a status and shows an actionable message', async () => {
    const mock=setup(()=>Promise.reject([undefined, undefined]));
    await assert.rejects(mock.api.search('Artist','Song',()=>true), error => {
        assert.match(error.message,/service may be unavailable or the connection failed/i);
        assert.doesNotMatch(error.message,/HTTP/);
        return true;
    });
    assert.equal(mock.requests.length,3);
    assert.ok(mock.requests[1].time-mock.requests[0].time>=3000);
});

test('recognizes a status nested in a native error and does not retry HTTP 403', async () => {
    const mock=setup(()=>Promise.reject([403,'Forbidden']));
    await assert.rejects(mock.api.search('Artist','Song',()=>true),/HTTP 403/);
    assert.equal(mock.requests.length,1);
});

test('retries an unknown native error and can recover', async () => {
    const mock=setup((url,n)=>n===1 ? Promise.reject([null,null]) : json({recordings:[]}));
    assert.equal((await mock.api.search('Artist','Song',()=>true)).length,0);
    assert.equal(mock.requests.length,2);
});

test('serializes simultaneous searches without exceeding request rate', async () => {
    const mock=setup(()=>json({recordings:[]}));
    await Promise.all([mock.api.search('A','B',()=>true),mock.api.search('C','D',()=>true)]);
    assert.equal(mock.requests.length,2);
    assert.ok(mock.requests[1].time-mock.requests[0].time>=1000);
});

test('rejects malformed recording search data', async () => {
    const mock=setup(()=>json({recordings:null}));
    await assert.rejects(mock.api.search('Artist','Song',()=>true),/Invalid recording search/);
});

test('reports a timeout when the native request never settles', async () => {
    const context={window:{}, URLSearchParams, Date, newStringList:()=>({add(){}}), clearTimeout(){},
        setTimeout:(fn,ms)=>{queueMicrotask(fn);return 1}, app:{utils:{web:{getURLContentAsync:()=>new Promise(()=>{})}}}};
    vm.createContext(context);vm.runInContext(code,context);
    await assert.rejects(context.window.earliestDateSearch.search('Artist','Song',()=>true),/timed out/);
});
