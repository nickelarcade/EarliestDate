(() => {
    'use strict';

    let nextRequestAt = 0;
    let queue = Promise.resolve();

    function quoteTerm(value) {
        return '"' + value.replace(/([+\-!(){}\[\]^"~*?:\\/&|])/g, '\\$1') + '"';
    }

    function firstArtist(value) {
        const name = (value || '').split(';', 1)[0].trim();
        return name.replace(/^(.+),\s*The$/i, 'The $1');
    }

    function dateOrder(value) {
        const match = /^(\d{4})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?)?$/.exec(value || '');
        if (!match || match[1] === '0000') return null;
        if (match[3]) {
            const day = Number(match[3]);
            const month = Number(match[2]);
            const year = Number(match[1]);
            const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
            if (day > maxDay) return null;
        }
        return match[1] + (match[2] || '99') + (match[3] || '99');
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
                headers.add('User-Agent: EarliestDate-MM2024/1.2.6 (nickelarcade; https://www.mediamonkey.com/forum/)');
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

    async function search(artist, title, isCurrent) {
        const query = 'recording:' + quoteTerm(title) + ' AND artistname:' + quoteTerm(artist) + ' AND status:official';
        const data = await request('recording/', { query, limit: '100' }, isCurrent);
        if (!Array.isArray(data.recordings)) throw new Error('Invalid recording search response');
        if (!isCurrent()) throw new Error('Search cancelled');
        // Similar recordings often have tied relevance scores; prefer early dates.
        const scores = data.recordings.map(recording => Number(recording.score)).filter(Number.isFinite);
        const bestScore = scores.length ? Math.max(...scores) : null;
        return data.recordings
            .filter(recording => bestScore === null || Number(recording.score) >= bestScore - 1)
            .map((recording, index) => ({ recording, index, date: dateOrder(recording['first-release-date']) }))
            .filter(item => item.date && item.recording.title)
            .sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index)
            .slice(0, 5).map(({ recording, date }) => ({
                order: date, year: date.slice(0, 4), album: 'MusicBrainz first-release date; release status not verified',
                artist: (recording['artist-credit'] || []).map(credit =>
                    (credit.name || credit.artist?.name || '') + (credit.joinphrase || '')).join(''),
                title: recording.title, version: recording.disambiguation || ''
            }));
    }

    window.earliestDateSearch = { firstArtist, search };
})();
