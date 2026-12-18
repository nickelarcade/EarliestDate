(() => {
    'use strict';
    const defaults = {enableSearch:true, enhancedSearch:false, useRecordingId:false, field:'origDate', autoUpdate:false, onlyEarlier:false, includeMonthDay:true,
        searchOnlyEmpty:true, usePlaceholder:false, placeholderYear:9999, removeBrackets:false,
        maxResults:5, showArtist:true, showAlbum:true, showTitle:true};
    window.configInfo = {
        load(panel) {
            const options = Object.assign({}, defaults, app.getValue('earliestDate.settings', {}) || {});
            panel.querySelectorAll('[data-field]').forEach(input => { input.checked = input.value === options.field; });
            panel.querySelectorAll('[data-option]').forEach(input => {
                const value = options[input.dataset.option];
                if (input.type === 'checkbox') input.checked = !!value;
                else input.value = String(value);
            });
        },
        save(panel) {
            const options = {};
            panel.querySelectorAll('[data-option]').forEach(input => {
                options[input.dataset.option] = input.type === 'checkbox' ? input.checked : input.value;
            });
            const field = panel.querySelector('[data-field]:checked');
            options.field = field && field.value === 'date' ? 'date' : 'origDate';
            const count = Number(options.maxResults);
            const year = Number(options.placeholderYear);
            options.maxResults = Number.isInteger(count) ? Math.max(1, Math.min(50, count)) : 5;
            options.placeholderYear = Number.isInteger(year) ? Math.max(1000, Math.min(9999, year)) : 9999;
            app.setValue('earliestDate.settings', options);
            try {
                const main = app.dialogs.getMainWindow();
                const refresh = main && main.getValue('earliestDateRefreshSettings');
                if (typeof refresh === 'function') refresh();
            } catch (error) { /* The next track or manual search picks up the new settings. */ }
        }
    };
})();
