'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const code=fs.readFileSync('EarliestDate-source/config.js','utf8');

test('settings load safe defaults and save bounded numeric values',()=>{
    const names=['enableSearch','enhancedSearch','useRecordingId','autoUpdate','onlyEarlier','includeMonthDay','searchOnlyEmpty','usePlaceholder','placeholderYear','removeBrackets','maxResults','showArtist','showAlbum','showTitle'];
    const booleans=new Set(['enableSearch','enhancedSearch','useRecordingId','autoUpdate','onlyEarlier','includeMonthDay','searchOnlyEmpty','usePlaceholder','removeBrackets','showArtist','showAlbum','showTitle']);
    const elements=names.map(name=>({dataset:{option:name},type:booleans.has(name)?'checkbox':'text'}));
    const fields=[{value:'origDate'},{value:'date'}];
    const panel={querySelectorAll:selector=>selector==='[data-field]' ? fields : elements,querySelector:()=>fields.find(f=>f.checked)}; let stored;
    const ctx={window:{},app:{getValue:()=>({}),setValue:(key,value)=>{stored={key,value};},dialogs:{getMainWindow:()=>null}}};
    vm.createContext(ctx);vm.runInContext(code,ctx);
    ctx.window.configInfo.load(panel);
    const input=name=>elements.find(e=>e.dataset.option===name);
    assert.equal(input('autoUpdate').checked,false);
    assert.equal(input('enableSearch').checked,true);
    assert.equal(input('enhancedSearch').checked,false);
    assert.equal(fields[0].checked,true);assert.equal(fields[1].checked,false);
    input('maxResults').value='300';input('placeholderYear').value='10000';
    fields[0].checked=false;fields[1].checked=true;
    ctx.window.configInfo.save(panel);
    assert.equal(stored.key,'earliestDate.settings');assert.equal(stored.value.field,'date');assert.equal(stored.value.maxResults,50);assert.equal(stored.value.placeholderYear,9999);
});
