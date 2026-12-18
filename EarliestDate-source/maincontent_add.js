// Place the panel once. Subsequent layout choices belong to MediaMonkey.
whenReady(() => {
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
