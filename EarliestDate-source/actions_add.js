actions.earliestDateCopySelected = {
    title: _('Copy Date to Original Date when empty'),
    icon: 'copy',
    hotkeyAble: true,
    disabled: uitools.notMediaListSelected,
    visible: uitools.getCanEdit,
    execute: async function () {
        if (window.earliestDateWriting || this.running || !uitools.getCanEdit() || uitools.notMediaListSelected()) return;
        this.running = true;
        window.earliestDateWriting = true;
        try {
            const source = uitools.getSelectedDataSource();
            const selected = source && source.getSelectedTracklist ? source.getSelectedTracklist() : null;
            if (!selected) return;
            const list = await selected.whenLoaded();
            let updated = 0;
            list.forEach(track => {
                if (!(track.origDate > 0) && track.date > 0) {
                    track.origDate = track.date;
                    updated++;
                }
            });
            let refreshFailed = false;
            if (updated) {
                await list.commitAsync();
                try {
                    uitools.refreshView();
                } catch (error) {
                    refreshFailed = true;
                }
            }
            const message = updated + (updated === 1 ? ' track updated in the library.' : ' tracks updated in the library.');
            uitools.toastMessage.show(message + (refreshFailed ? ' Refresh the view to see the changes.' : ''), { disableUndo: true });
        } catch (error) {
            try { uitools.refreshView(); } catch (refreshError) {}
            messageDlg('The update did not finish. Some tracks may have changed. Check their dates and file tags before retrying.', 'Error', ['btnOK']);
        } finally {
            this.running = false;
            window.earliestDateWriting = false;
        }
    }
};

window._menuItems.editTags.action.submenu.push({
    action: actions.earliestDateCopySelected,
    order: 21,
    grouporder: 10
});
