'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync('EarliestDate-source/maincontent_add.js','utf8');

test('disabling search hides only its panel and re-enabling restores it',()=>{
    let options={enableSearch:true},clears=0,syncs=0,stored=0;
    const panels=[{id:'earliestDatePanel',visible:true},{id:'other',visible:true}];
    const dock={panels,changePanelVisibility(id,visible){this.panels.find(p=>p.id===id).visible=visible;}};
    const layout={getPanelDock:id=>panels.some(p=>p.id===id)?dock:null};
    const docking={getCurrentLayout:()=>layout,storeLayout:()=>stored++};
    const ctx={window:{settings:{UI:{}},earliestDatePanelInstance:{clearTrack:()=>clears++,sync:()=>syncs++}},
        app:{getValue:(key,def)=>key==='earliestDate.settings'?options:def},uitools:{getDocking:()=>docking},whenReady(){}};
    vm.createContext(ctx);vm.runInContext(code,ctx);
    options={enableSearch:false};ctx.window.earliestDateRefreshSettings();
    assert.equal(panels[0].visible,false);assert.equal(panels[1].visible,true);assert.equal(clears,1);assert.equal(syncs,0);
    options={enableSearch:true};ctx.window.earliestDateRefreshSettings();
    assert.equal(panels[0].visible,true);assert.equal(panels[1].visible,true);assert.equal(syncs,1);assert.equal(stored,2);
});
