(() => {
    'use strict';
    requirejs('helpers/earliestDateSearch');

    class EarliestDatePanel extends Control {
        initialize(element, params) {
            super.initialize(element, params);
            element.classList.add('initialSize');
            element.innerHTML = `
                <style>.earliestDateStatus:empty { display: none; }</style>
                <div class="flex column stretchHeight listview">
                    <div class="lvHeader"><div class="lvHeaderSingleItem">Earliest Date</div></div>
                    <div class="fill scrollable padding">
                        <strong data-role="track"></strong>
                        <p data-role="status" class="earliestDateStatus" role="status"></p>
                        <div data-role="results" class="flex column"></div>
                        <p><label><input type="checkbox" data-role="copy-date" disabled>
                            Copy the value from Date to Original Date instead</label></p>
                        <p><label><input type="checkbox" data-role="album" disabled>
                            Apply this date to every track on the album</label></p>
                        <button type="button" data-role="search" hidden>Search anyway</button>
                        <button type="button" data-role="next">Play Next</button>
                    </div>
                </div>`;
            this.caption = element.querySelector('[data-role=track]');
            this.status = element.querySelector('[data-role=status]');
            this.results = element.querySelector('[data-role=results]');
            this.copyBox = element.querySelector('[data-role=copy-date]');
            this.albumBox = element.querySelector('[data-role=album]');
            this.searchButton = element.querySelector('[data-role=search]');
            this.nextButton = element.querySelector('[data-role=next]');
            this.localListen(this.searchButton, 'click', () => this.sync(true));
            this.localListen(this.nextButton, 'click', () => actions.nextFile.execute());
            this.localListen(this.albumBox, 'change', () => {
                if (this.albumBox.checked) this.applyAlbum();
            });
            this.localListen(this.copyBox, 'change', () => {
                if (this.copyBox.checked) this.saveTrack(null, true);
            });
            this.localListen(this.results, 'click', event => {
                const button = event.target.closest('button');
                if (button && this.results.contains(button)) this.saveTrack(button.value);
            });
            this.localListen(app.player, 'playbackState', state => {
                if (['trackChanged', 'play', 'unpause', 'pause', 'stop'].includes(state)) this.sync();
            });
            this.localListen(window, 'panelstate', event => {
                if (event.detail.panelID === 'earliestDatePanel' && !event.detail.state) this.clearTrack();
            });
            // Also catches the containing sidebar being hidden or the panel being redocked.
            this.observer = new IntersectionObserver(() => this.sync());
            this.observer.observe(element);
            window.earliestDatePanelInstance = this;
            this.sync();
        }

        getOptions() {
            const defaults = {enableSearch:true, enhancedSearch:false, useRecordingId:false, field:'origDate', autoUpdate:false, onlyEarlier:false, includeMonthDay:true,
                searchOnlyEmpty:true, usePlaceholder:false, placeholderYear:9999, removeBrackets:false,
                maxResults:5, showArtist:true, showAlbum:true, showTitle:true};
            return Object.assign(defaults, typeof app.getValue === 'function' ? app.getValue('earliestDate.settings', {}) || {} : {});
        }

        visibleNow() {
            return !this._cleanUpCalled && this.container.isConnected &&
                isVisible(this.container) && this.container.getClientRects().length > 0;
        }

        clearTrack() {
            this.lookupToken = (this.lookupToken || 0) + 1;
            this.context = null;
            this.selection = null;
            this.results.replaceChildren();
            this.caption.textContent = '';
            this.status.textContent = '';
            this.searchButton.hidden = true;
            this.albumBox.checked = false;
            this.albumBox.disabled = true;
            this.copyBox.checked = false;
            this.copyBox.disabled = true;
        }

        current(context) {
            if (!context || context !== this.context || !this.visibleNow()) return false;
            const track = app.player.getCurrentTrack();
            return !!track && track.id === context.id && track.path === context.path;
        }

        async sync(force = false) {
            if (!this.getOptions().enableSearch) {
                this.clearTrack();
                if (this.visibleNow() && typeof window.earliestDateSetSearchVisibility === 'function')
                    requestTimeout(() => window.earliestDateSetSearchVisibility(false), 0);
                return;
            }
            if (!this.visibleNow()) {
                this.clearTrack();
                return;
            }
            // MediaMonkey can restore the last track while playback is stopped.
            if (!app.player.isPlaying && !app.player.paused) {
                this.clearTrack();
                this.nextButton.disabled = actions.nextFile.disabled();
                this.status.textContent = 'Play a track to look up its original year.';
                return;
            }
            const track = app.player.getCurrentTrack();
            if (!force && track && this.current(this.context)) return;
            this.clearTrack();
            this.nextButton.disabled = actions.nextFile.disabled();
            if (!track) {
                this.status.textContent = 'Play a track to look up its original year.';
                return;
            }
            const context = { id: track.id, path: track.path, albumId: track.idalbum };
            this.context = context;
            this.caption.textContent = [track.artist, track.title].filter(Boolean).join(' — ');
            this.updateButtons();
            if (!['music', 'classical'].includes(track.trackTypeStringId)) {
                this.status.textContent = 'Lookup is available for Music and Classical Music.';
                return;
            }
            const options = this.getOptions();
            const clean = value => options.removeBrackets ? value.replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim() : value;
            const artist = clean(earliestDateSearch.firstArtist(track.artist));
            const title = clean((track.title || '').trim());
            if ((!artist || !title) && !options.useRecordingId) {
                this.status.textContent = 'The track needs both an artist and a title.';
                return;
            }
            const field = options.field === 'date' ? 'date' : 'origDate';
            const fieldLabel = field === 'date' ? 'Date' : 'Original Date';
            if (!force && options.searchOnlyEmpty && track[field] > 0) {
                this.status.textContent = fieldLabel + ' is ' + app.utils.myEncodeDate(track[field]) + '.';
                this.showSearch('Search anyway');
                return;
            }
            this.status.textContent = 'Searching MusicBrainz…';
            const lookupToken = this.lookupToken;
            try {
                const current = () => this.current(context) && this.lookupToken === lookupToken && this.getOptions().enableSearch;
                const recordingId = options.useRecordingId ? await earliestDateSearch.recordingIdForTrack(track) : '';
                if (!current()) return;
                if (!recordingId && (!artist || !title)) {
                    this.status.textContent = 'The track needs a MusicBrainz recording ID or both an artist and a title.';
                    return;
                }
                const rows = await earliestDateSearch.search(artist, title,
                    current, options.maxResults, {recordingId, enhanced:options.enhancedSearch,
                        onProgress: message => { if (current()) this.status.textContent = message; }});
                if (!this.current(context) || this.lookupToken !== lookupToken) {
                    if (!this._cleanUpCalled && this.lookupToken === lookupToken) this.sync();
                    return;
                }
                this.status.textContent = rows.length ? '' : 'No dated releases found among the returned recordings.';
                if (!rows.length && options.usePlaceholder) {
                    const year = Number(options.placeholderYear);
                    if (Number.isInteger(year) && year >= 1000 && year <= 9999) {
                        const button = document.createElement('button');
                        button.type = 'button'; button.style.fontSize = '85%';
                        button.value = String(year); button.textContent = 'Use placeholder ' + year;
                        this.results.appendChild(button);
                        if (options.autoUpdate) await this.saveTrack(String(year), false, true);
                    }
                }
                for (const row of rows) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.style.fontSize = '85%';
                    button.value = options.includeMonthDay ? row.date : row.year;
                    const details = [options.showArtist && row.artist, options.showAlbum && row.album, options.showTitle && row.title].filter(Boolean);
                    button.textContent = button.value + (details.length ? ' · ' + details.join(' — ') : '');
                    button.title = row.album;
                    this.results.appendChild(button);
                }
                this.updateButtons();
                if (rows.length && options.autoUpdate && this.current(context) && this.lookupToken === lookupToken)
                    await this.saveTrack(options.includeMonthDay ? rows[0].date : rows[0].year, false, true);
            } catch (error) {
                if (this.current(context) && this.lookupToken === lookupToken) {
                    this.status.textContent = 'MusicBrainz lookup failed. ' + (error?.message || String(error));
                    this.showSearch('Retry search');
                } else if (!this._cleanUpCalled && this.lookupToken === lookupToken) {
                    this.sync();
                }
            }
        }

        showSearch(label) {
            this.searchButton.textContent = label;
            this.searchButton.hidden = false;
        }

        updateButtons() {
            const disabled = this.saving || window.earliestDateWriting || !uitools.getCanEdit();
            for (const button of this.results.children) button.disabled = !!disabled;
            this.albumBox.disabled = !!disabled || !this.selection;
            const track = app.player.getCurrentTrack();
            this.copyBox.disabled = !!disabled || !this.current(this.context) || !(track.date > 0);
        }

        async saveTrack(year, copyDate = false, automatic = false) {
            const context = this.context;
            if (this.saving || window.earliestDateWriting || !this.current(context) || !uitools.getCanEdit()) return;
            const track = app.player.getCurrentTrack();
            const options = this.getOptions();
            const field = copyDate ? 'origDate' : (options.field === 'date' ? 'date' : 'origDate');
            const fieldLabel = field === 'date' ? 'Date' : 'Original Date';
            const date = copyDate ? track.date : app.utils.myDecodeDate(year);
            if (!(date > 0)) {
                this.copyBox.checked = false;
                return;
            }
            if (!copyDate && options.onlyEarlier && track[field] > 0 && date >= track[field]) {
                this.status.textContent = fieldLabel + ' was not changed because the result is not earlier.';
                return;
            }
            const dateLabel = app.utils.myEncodeDate(date);
            if (copyDate) {
                this.lookupToken++;
                this.results.replaceChildren();
            }
            this.saving = true;
            window.earliestDateWriting = true;
            this.selection = null;
            this.updateButtons();
            try {
                track[field] = date;
                await track.commitAsync();
                if (!this.current(context)) return;
                this.status.textContent = 'Updated ' + fieldLabel + ' to ' + dateLabel + ' in the library for this track. File tags are managed by MediaMonkey.';
                if (context.albumId > 0 && track.idalbum === context.albumId) {
                    this.selection = { context, dateLabel, date, field, onlyEarlier: !copyDate && options.onlyEarlier };
                }
            } catch (error) {
                try { uitools.refreshView(); } catch (refreshError) {}
                if (this.current(context)) this.status.textContent = 'Update did not finish. Check the track and its file tag before retrying.';
            } finally {
                this.saving = false;
                window.earliestDateWriting = false;
                if (!this._cleanUpCalled) {
                    this.copyBox.checked = false;
                    this.updateButtons();
                }
            }
        }

        async applyAlbum() {
            const selected = this.selection;
            if (!selected || this.saving || window.earliestDateWriting || !this.current(selected.context) || !uitools.getCanEdit()) {
                this.albumBox.checked = false;
                return;
            }
            const { context, dateLabel, date, field = 'origDate', onlyEarlier = false } = selected;
            this.saving = true;
            window.earliestDateWriting = true;
            this.updateButtons();
            try {
                const album = await app.getObject('album', { id: context.albumId });
                if (!album) throw new Error('Album unavailable');
                const list = await album.getTracklist().whenLoaded();
                if (!this.current(context)) return;
                if (!list.count || app.player.getCurrentTrack().idalbum !== context.albumId) {
                    this.selection = null;
                    this.status.textContent = 'Album membership has changed. Select a year again.';
                    return;
                }
                const name = album.title;
                let count = 0;
                list.forEach(track => {
                    if (onlyEarlier && track[field] > 0 && date >= track[field]) return;
                    track[field] = date; count++;
                });
                if (!count) {
                    this.selection = null;
                    this.status.textContent = 'No album tracks needed an earlier date.';
                    return;
                }
                await list.commitAsync();
                let refreshFailed = false;
                try {
                    uitools.refreshView();
                } catch (error) {
                    refreshFailed = true;
                }
                if (!this.current(context)) return;
                this.selection = null;
                this.status.textContent = 'Updated ' + (field === 'date' ? 'Date' : 'Original Date') + ' to ' + dateLabel + ' in the library for ' + count +
                    (count === 1 ? ' track' : ' tracks') + ' on ' + name + '. File tags are managed by MediaMonkey.' +
                    (refreshFailed ? ' Refresh the view to see the changes.' : '');
            } catch (error) {
                try { uitools.refreshView(); } catch (refreshError) {}
                if (this.current(context)) this.status.textContent = 'Album update did not finish. Some tracks may have changed. Check their dates and file tags before retrying.';
            } finally {
                this.saving = false;
                window.earliestDateWriting = false;
                if (!this._cleanUpCalled) {
                    this.albumBox.checked = false;
                    this.updateButtons();
                }
            }
        }

        cleanUp() {
            if (window.earliestDatePanelInstance === this) delete window.earliestDatePanelInstance;
            this.context = null;
            this.selection = null;
            this.observer.disconnect();
            super.cleanUp();
        }
    }
    registerClass(EarliestDatePanel);
})();
