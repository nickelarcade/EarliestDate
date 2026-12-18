'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const actionCode = fs.readFileSync('EarliestDate-source/actions_add.js','utf8');
const panelCode = fs.readFileSync('EarliestDate-source/controls/earliestDatePanel.js','utf8');
function setupAction(rows, commit) {
    let refreshes=0, message='';
    const list={count:rows.length,forEach:fn=>rows.forEach(fn),whenLoaded:async()=>list,commitAsync:commit};
    const ctx={actions:{},window:{_menuItems:{editTags:{action:{submenu:[]}}}},_:s=>s,
        uitools:{notMediaListSelected:()=>false,getCanEdit:()=>true,getSelectedDataSource:()=>({getSelectedTracklist:()=>list}),refreshView:()=>refreshes++,toastMessage:{show:s=>message=s}},
        messageDlg:s=>message=s};
    vm.createContext(ctx); vm.runInContext(actionCode,ctx);
    return {ctx,get refreshes(){return refreshes},get message(){return message}};
}
test('copy selected retains existing dates and full precision',async()=>{
    const rows=[{date:19780412,origDate:0},{date:2000,origDate:1960},{date:0,origDate:0}];let count=0;
    const s=setupAction(rows,async()=>count++); await s.ctx.actions.earliestDateCopySelected.execute();
    assert.deepEqual(rows.map(t=>t.origDate),[19780412,1960,0]);assert.equal(count,1);assert.equal(s.refreshes,1);assert.match(s.message,/updated in the library/);
});
test('failed bulk commit warns of partial changes and releases write lock',async()=>{
    const s=setupAction([{date:2000,origDate:0}],async()=>{throw Error('disk failure')});
    await s.ctx.actions.earliestDateCopySelected.execute();assert.match(s.message,/Some tracks may have changed/);assert.equal(s.refreshes,1);assert.equal(s.ctx.window.earliestDateWriting,false);
});
test('empty selection does not commit',async()=>{
    let called=false;const s=setupAction([],async()=>called=true);await s.ctx.actions.earliestDateCopySelected.execute();assert.equal(called,false);
});
test('album commit refreshes after save and reports partial failure',async()=>{
    let Panel,fail=false,refreshes=0,commits=0;
    const track={id:1,path:'one',idalbum:7,date:19780412,origDate:0,commitAsync:async()=>{}};
    const members=[track,{origDate:1960},{origDate:20000101}];
    const list={count:3,forEach:f=>members.forEach(f),commitAsync:async()=>{commits++;if(fail)throw Error('partial')}};
    const ctx={Control:class{},requirejs(){},registerClass:c=>Panel=c,app:{player:{getCurrentTrack:()=>track},utils:{myDecodeDate:Number,myEncodeDate:String},getObject:async()=>({title:'Album',getTracklist:()=>({whenLoaded:async()=>list})})},uitools:{getCanEdit:()=>true,refreshView:()=>refreshes++},window:{},isVisible:()=>true};
    vm.createContext(ctx);vm.runInContext(panelCode,ctx);
    const p=Object.create(Panel.prototype);p.context={id:1,path:'one',albumId:7};p.container={isConnected:true,getClientRects:()=>[1]};p.status={};p.copyBox={checked:true};p.albumBox={};p.results={children:[],replaceChildren(){}};p.lookupToken=1;
    await p.saveTrack(null,true);assert.match(p.status.textContent,/in the library/);await p.applyAlbum();assert.deepEqual(members.map(t=>t.origDate),[19780412,19780412,19780412]);assert.equal(refreshes,1);assert.equal(commits,1);assert.match(p.status.textContent,/File tags are managed by MediaMonkey/);
    await p.saveTrack('1979');fail=true;await p.applyAlbum();assert.match(p.status.textContent,/Some tracks may have changed/);assert.equal(ctx.window.earliestDateWriting,false);
});

test('does not fall back to a whole node without a selected tracklist',async()=>{
    let called=false;const s=setupAction([],async()=>called=true);s.ctx.uitools.getSelectedDataSource=()=>({getTracklist:()=>{throw Error('whole node used')}});
    await s.ctx.actions.earliestDateCopySelected.execute();assert.equal(called,false);assert.equal(s.ctx.window.earliestDateWriting,false);
});
test('large selection copies only tracks with an empty original date',async()=>{
    const rows=Array.from({length:10000},(_,i)=>({date:2000,origDate:i%2?1980:0}));
    const s=setupAction(rows,async()=>{});await s.ctx.actions.earliestDateCopySelected.execute();
    assert.equal(rows.filter(t=>t.origDate===2000).length,5000);assert.equal(rows.filter(t=>t.origDate===1980).length,5000);
});

test('album update uses the selected album ID and does not modify a same-named album',async()=>{
    let Panel, requested;
    const playing={id:1,path:'one',idalbum:7,date:19780412,origDate:0,commitAsync:async()=>{}};
    const target=[playing,{disc:1,origDate:1960},{disc:2,origDate:20000101}];
    const other=[{origDate:1950}];
    const list={count:target.length,forEach:f=>target.forEach(f),commitAsync:async()=>{}};
    const ctx={Control:class{},requirejs(){},registerClass:c=>Panel=c,app:{player:{getCurrentTrack:()=>playing},utils:{myDecodeDate:Number,myEncodeDate:String},getObject:async(type,opts)=>{requested=opts.id;return {title:'Shared title',getTracklist:()=>({whenLoaded:async()=>list})}}},uitools:{getCanEdit:()=>true,refreshView(){}},window:{},isVisible:()=>true};
    vm.createContext(ctx);vm.runInContext(panelCode,ctx);
    const p=Object.create(Panel.prototype);p.context={id:1,path:'one',albumId:7};p.container={isConnected:true,getClientRects:()=>[1]};p.status={};p.copyBox={};p.albumBox={};p.results={children:[],replaceChildren(){}};
    await p.saveTrack(null,true);await p.applyAlbum();
    assert.equal(requested,7);assert.deepEqual(target.map(t=>t.origDate),[19780412,19780412,19780412]);assert.equal(other[0].origDate,1950);
});

test('a track change while loading an album prevents the album write',async()=>{
    let Panel,resolveList,commits=0;
    const first={id:1,path:'one',idalbum:7,date:2000,commitAsync:async()=>{}};
    let current=first;
    const pending=new Promise(resolve=>resolveList=resolve);
    const ctx={Control:class{},requirejs(){},registerClass:c=>Panel=c,app:{player:{getCurrentTrack:()=>current},utils:{myDecodeDate:Number,myEncodeDate:String},getObject:async()=>({title:'Album',getTracklist:()=>({whenLoaded:()=>pending})})},uitools:{getCanEdit:()=>true,refreshView(){}},window:{},isVisible:()=>true};
    vm.createContext(ctx);vm.runInContext(panelCode,ctx);
    const p=Object.create(Panel.prototype);p.context={id:1,path:'one',albumId:7};p.container={isConnected:true,getClientRects:()=>[1]};p.status={};p.copyBox={};p.albumBox={};p.results={children:[],replaceChildren(){}};
    await p.saveTrack(null,true);const update=p.applyAlbum();await Promise.resolve();current={id:2,path:'two',idalbum:8};
    resolveList({count:1,forEach(){throw Error('stale mutation')},commitAsync:async()=>commits++});await update;
    assert.equal(commits,0);assert.equal(ctx.window.earliestDateWriting,false);
});
