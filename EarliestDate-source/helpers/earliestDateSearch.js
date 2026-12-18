(() => {
    'use strict';

    let nextRequestAt = 0;
    let queue = Promise.resolve();
    const cache = new Map();
    const CACHE_MS = 10 * 60 * 1000;
    const CACHE_LIMIT = 100;

    function quoteTerm(value) {
        return '"' + value + '"';
    }

    function firstArtist(value) {
        const name = (value || '').split(';', 1)[0].trim();
        return name.replace(/^(.+),\s*The$/i, 'The $1');
    }

    async function recordingIdForTrack(track) {
        if (!track || typeof track.getExtendedTagsAsync !== 'function') return '';
        let timer;
        try {
            const raw = await Promise.race([
                track.getExtendedTagsAsync(),
                new Promise(resolve => { timer = requestTimeout(() => resolve(null), 3000); })
            ]);
            const tags = Array.isArray(raw) ? raw : JSON.parse(raw || '[]');
            if (!Array.isArray(tags)) return '';
            const ids = new Set();
            for (const tag of tags) {
                if (String(tag?.title || '').toUpperCase().replace(/[^A-Z0-9]/g, '') !== 'MUSICBRAINZTRACKID') continue;
                for (const value of String(tag.value || '').split(/[\s;,/]+/)) {
                    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) ids.add(value.toLowerCase());
                }
            }
            return ids.size === 1 ? [...ids][0] : '';
        } catch (error) { return ''; }
        finally { if (timer) clearTimeout(timer); }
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

    async function request(path, params, isCurrent, options = {}) {
        const url = 'https://musicbrainz.org/ws/2/' + path + '?' + new URLSearchParams({ ...params, fmt: 'json' });
        if (!isCurrent()) throw new Error('Search cancelled');
        const saved = cache.get(url);
        if (!options.forceRefresh && saved && Date.now() - saved.time < CACHE_MS) return saved.data;
        const run = async () => {
            if (!isCurrent()) throw new Error('Search cancelled');
            const remembered = cache.get(url);
            if (!options.forceRefresh && remembered && Date.now() - remembered.time < CACHE_MS) return remembered.data;
            for (let attempt = 0; attempt < 3; attempt++) {
                while (isCurrent() && Date.now() < nextRequestAt) {
                    await new Promise(resolve => requestTimeout(resolve, Math.min(200, nextRequestAt - Date.now())));
                }
                if (!isCurrent()) throw new Error('Search cancelled');
                const headers = newStringList();
                headers.add('User-Agent: EarliestDate-MM2024/0.1.0 (nickelarcade; https://www.mediamonkey.com/forum/)');
                headers.add('Accept: application/json');
                nextRequestAt = Date.now() + 1100;
                try {
                    const content = await new Promise((resolve, reject) => {
                        const timer = requestTimeout(() => {
                            const error = new Error('MusicBrainz request timed out');
                            error.retryable = true; error.timeout = true; reject(error);
                        }, attempt === 0 ? 8000 : 20000);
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
                    if (Array.isArray(data.recordings)) {
                        cache.delete(url);
                        cache.set(url, { time: Date.now(), data });
                        if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
                    }
                    return data;
                } catch (error) {
                    if (!isCurrent() || !error.retryable || attempt === 2 || (error.timeout && attempt >= 1)) throw error;
                    if (typeof options.onProgress === 'function') options.onProgress('MusicBrainz is slow or busy; retrying…');
                    nextRequestAt = Date.now() + (attempt + 1) * 3000;
                }
            }
        };
        const pending = queue.then(run, run);
        queue = pending.catch(() => {});
        return pending;
    }

    async function search(artist, title, isCurrent, maxResults = 5, options = {}) {
        const id = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(options.recordingId || '') ? options.recordingId : '';
        const query = (id ? 'rid:' + quoteTerm(id) : quoteTerm(title) + ' AND artistname:' + quoteTerm(artist)) + ' AND status:' + quoteTerm('Official');
        const rows = [];
        const seen = new Map();
        const addRecordings = data => {
          if (!Array.isArray(data.recordings)) throw new Error('Invalid recording search response');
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
            const row = { ...earliest, artist: credit?.artist?.name || credit?.name || '', title: recording.title };
            if (recording.id && seen.has(recording.id)) {
                const previous = seen.get(recording.id);
                if (row.order < previous.order) Object.assign(previous, row);
            } else {
                rows.push(row);
                if (recording.id) seen.set(recording.id, row);
            }
          }
        };
        addRecordings(await request('recording/', { query, limit: '100' }, isCurrent, options));
        if (!isCurrent()) throw new Error('Search cancelled');
        // Optional second and third queries look before the earliest returned year.
        // The bounded search can still miss matches; it is not proof of the first release.
        if (options.enhanced && !id && rows.length) {
            let year = Math.min(...rows.map(row => Number(row.year)));
            for (let i = 0; i < 2 && year > 1870; i++) {
                if (typeof options.onProgress === 'function') options.onProgress('Checking for earlier recordings…');
                const earlierQuery = query + ' AND firstreleasedate:[* TO ' + (year - 1) + '-12-31]';
                addRecordings(await request('recording/', { query: earlierQuery, limit: '100' }, isCurrent, options));
                if (!isCurrent()) throw new Error('Search cancelled');
                const nextYear = Math.min(...rows.map(row => Number(row.year)));
                if (nextYear >= year) break;
                year = nextYear;
            }
        }
        return rows.sort((a, b) => a.order.localeCompare(b.order)).slice(0, Math.min(50, Math.max(1, Number(maxResults) || 5)));
    }

    window.earliestDateSearch = { firstArtist, recordingIdForTrack, search };
})();
