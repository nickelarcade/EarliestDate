(() => {
    'use strict';

    let nextRequestAt = 0;
    let queue = Promise.resolve();

    function quoteTerm(value) {
        return '"' + value + '"';
    }

    function firstArtist(value) {
        const name = (value || '').split(';', 1)[0].trim();
        return name.replace(/^(.+),\s*The$/i, 'The $1');
    }

    function dateOrder(value) {
        // Match the MM4 script's accepted year range and partial-date ordering.
        const match = /^((?:18[789]|19\d|20[012])\d)(?:-(0\d|1[012])(?:-(0\d|[12]\d|3[01]))?)?$/.exec(value || '');
        if (!match) return null;
        return match[1] + (!match[2] || match[2] === '00' ? '99' : match[2]) +
            (!match[3] || match[3] === '00' ? '99' : match[3]);
    }

    function httpStatus(value) {
        if (Array.isArray(value)) {
            for (const item of value) {
                const status = httpStatus(item);
                if (status) return status;
            }
            return null;
        }
        if (value && typeof value === 'object') return httpStatus(value.status ?? value.statusCode ?? value.responseCode ?? value.code);
        if (typeof value !== 'number' && typeof value !== 'string') return null;
        const text = String(value).trim();
        return /^[1-5]\d\d$/.test(text) ? Number(text) : null;
    }

    async function request(path, params, isCurrent) {
        const run = async () => {
            for (let attempt = 0; attempt < 3; attempt++) {
                while (isCurrent() && Date.now() < nextRequestAt) {
                    await new Promise(resolve => requestTimeout(resolve, Math.min(200, nextRequestAt - Date.now())));
                }
                if (!isCurrent()) throw new Error('Search cancelled');
                const headers = newStringList();
                headers.add('User-Agent: EarliestDate-MM2024/0.1.0 (nickelarcade; https://www.mediamonkey.com/forum/)');
                headers.add('Accept: application/json');
                const url = 'https://musicbrainz.org/ws/2/' + path + '?' + new URLSearchParams({ ...params, fmt: 'json' });
                nextRequestAt = Date.now() + 1100;
                try {
                    const content = await new Promise((resolve, reject) => {
                        const timer = requestTimeout(() => reject(new Error('MusicBrainz request timed out')), 30000);
                        app.utils.web.getURLContentAsync(url, { headers, cacheTimeout: 0 }).then(
                            value => { clearTimeout(timer); resolve(value); },
                            (reason, response) => {
                                clearTimeout(timer);
                                const status = httpStatus(reason) || httpStatus(response);
                                const error = new Error(status ? 'MusicBrainz request failed (HTTP ' + status + ')' :
                                    'The service may be unavailable or the connection failed. Please try again later.');
                                error.code = status;
                                error.retryable = !status || status === 429 || status === 503;
                                reject(error);
                            }
                        );
                    });
                    if (!isCurrent()) throw new Error('Search cancelled');
                    let data;
                    try { data = JSON.parse(content); } catch (error) { throw new Error('MusicBrainz returned an invalid response'); }
                    if (!data || typeof data !== 'object' || data.error) throw new Error('MusicBrainz returned an error');
                    return data;
                } catch (error) {
                    if (!isCurrent() || !error.retryable || attempt === 2) throw error;
                    nextRequestAt = Date.now() + (attempt + 1) * 3000;
                }
            }
        };
        const pending = queue.then(run, run);
        queue = pending.catch(() => {});
        return pending;
    }

    async function search(artist, title, isCurrent, maxResults = 5) {
        const query = quoteTerm(title) + ' AND artistname:' + quoteTerm(artist) + ' AND status:' + quoteTerm('Official');
        const data = await request('recording/', { query, limit: '100' }, isCurrent);
        if (!Array.isArray(data.recordings)) throw new Error('Invalid recording search response');
        if (!isCurrent()) throw new Error('Search cancelled');
        const rows = [];
        for (const recording of data.recordings.slice(0, 100)) {
            if (!recording.title) continue;
            let earliest = null;
            for (const release of recording.releases || []) {
                const order = dateOrder(release.date);
                if (order && (!earliest || order <= earliest.order))
                    earliest = { order, year: order.slice(0, 4), date: order.slice(0, 4) + (order.slice(4, 6) === '99' ? '' : '-' + order.slice(4, 6)) + (order.slice(6, 8) === '99' || order.slice(4, 6) === '99' ? '' : '-' + order.slice(6, 8)), album: release.title || 'Unknown' };
            }
            if (!earliest) continue;
            const credit = (recording['artist-credit'] || []).find(item => item && typeof item === 'object');
            rows.push({ ...earliest, artist: credit?.artist?.name || credit?.name || '', title: recording.title });
        }
        return rows.sort((a, b) => a.order.localeCompare(b.order)).slice(0, Math.min(50, Math.max(1, Number(maxResults) || 5)));
    }

    window.earliestDateSearch = { firstArtist, search };
})();
