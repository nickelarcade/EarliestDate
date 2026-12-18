(() => {
    'use strict';
    // Keep the user's dock and other panels intact when the search is toggled.
    window.earliestDateSetSearchVisibility = enabled => {
        const docking = uitools.getDocking();
        const layout = docking && docking.getCurrentLayout();
        if (!layout) {
            const panel = document.querySelector('[data-id="earliestDatePanel"]');
            if (panel) setVisibility(panel, enabled);
            return;
        }
        let dock = layout.getPanelDock('earliestDatePanel');
        let added = false;
        if (!dock && enabled) {
            dock = layout.getDock('nowplaying');
            if (dock) added = !!dock.addPanel('earliestDatePanel', true);
        }
        if (!dock) return;
        dock.changePanelVisibility('earliestDatePanel', enabled);
        docking.storeLayout(layout);
        if (added) docking.restoreLayout(layout);
    };
    window.earliestDateRefreshSettings = () => {
        const options = app.getValue('earliestDate.settings', {}) || {};
        const enabled = options.enableSearch !== false;
        const panel = window.earliestDatePanelInstance;
        if (panel && !panel._cleanUpCalled) panel.clearTrack();
        window.earliestDateSetSearchVisibility(enabled);
        if (enabled && panel && !panel._cleanUpCalled) panel.sync();
    };
    whenReady(() => {
        const options = app.getValue('earliestDate.settings', {}) || {};
        if (options.enableSearch === false) {
            window.earliestDateSetSearchVisibility(false);
            return;
        }
        if (app.getValue('earliestDate.initialPlacement', false) || window.isTouchMode ||
            window.settings.UI.disableRepositioning) return;
        const docking = uitools.getDocking();
        const layout = docking.getCurrentLayout();
        const right = layout?.getDock('nowplaying');
        if (!right) return;
        if (!layout.getPanelDock('earliestDatePanel')) {
            if (!right.addPanel('earliestDatePanel', true)) return;
            docking.storeLayout(layout);
            docking.restoreLayout(layout);
        }
        app.setValue('earliestDate.initialPlacement', true);
    });
})();
