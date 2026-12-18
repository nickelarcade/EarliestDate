// Docking loads before the main window restores its saved layout.
if (window.isMainWindow) {
    window.docking.registerDockableControl(
        'EarliestDatePanel', '', 'Earliest Date', 'earliestDatePanel', '', 'left,right'
    );
}
