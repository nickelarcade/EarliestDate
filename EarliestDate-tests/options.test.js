'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('EarliestDate-source/controls/earliestDatePanel.js','utf8');

function setup(options, search) {
    let Panel, writes = 0, args;
    const track = {id:1,path:'one',idalbum:7,artist:'Artist (guest)',title:'Song [live]',trackTypeStringId:'music',date:20000101,origDate:19800101,commitAsync:async()=>{writes++;}};
    const player = {isPlaying:true,paused:false,getCurrentTrack:()=>track};
    const ctx = {Control:class{},requirejs(){},registerClass:c=>Panel=c,window:{},isVisible:()=>true,
        document:{createElement:()=>({style:{}})},actions:{nextFile:{disabled:()=>false}},
        app:{player,getValue:()=>options,utils:{myDecodeDate:s=>Number(String(s).replaceAll('-','').padEnd(8,'0')),myEncodeDate:String}},
        uitools:{getCanEdit:()=>true}, earliestDateSearch:{firstArtist:s=>s,search:async(...a)=>{args=a;return search(...a);}}};
    vm.createContext(ctx); vm.runInContext(code,ctx);
    const p=Object.create(Panel.prototype);
    Object.assign(p,{container:{isConnected:true,getClientRects:()=>[1]},status:{},caption:{},copyBox:{},albumBox:{},searchButton:{},nextButton:{},
        results:{children:[],replaceChildren(){this.children=[];},appendChild(b){this.children.push(b);}}});
    return {p,track,ctx,get writes(){return writes;},get args(){return args;}};
}
const rows=[{year:'1978',date:'1978-04-12',artist:'Artist',album:'Album',title:'Song'}];

test('cleans bracketed search text, applies display options, and saves the complete date automatically', async()=>{
    const s=setup({field:'date',autoUpdate:true,includeMonthDay:true,searchOnlyEmpty:false,removeBrackets:true,maxResults:20,showArtist:false,showAlbum:true,showTitle:false},async()=>rows);
    await s.p.sync();
    assert.equal(s.args[0],'Artist'); assert.equal(s.args[1],'Song'); assert.equal(s.args[3],20);
    assert.equal(s.p.results.children[0].textContent,'1978-04-12 · Album');
    assert.equal(s.track.date,19780412);assert.equal(s.track.origDate,19800101);assert.equal(s.writes,1);
});

test('earlier-only protection prevents a later automatic or manual update',async()=>{
    const s=setup({field:'origDate',autoUpdate:true,onlyEarlier:true,searchOnlyEmpty:false,includeMonthDay:false},async()=>[{...rows[0],year:'1985',date:'1985'}]);
    await s.p.sync(); assert.equal(s.track.origDate,19800101);assert.equal(s.writes,0);
    await s.p.saveTrack('1990');assert.equal(s.writes,0);assert.match(s.p.status.textContent,/not earlier/);
});

test('placeholder may be applied after no results, but never after a failed search',async()=>{
    const opts={field:'origDate',autoUpdate:true,usePlaceholder:true,placeholderYear:9999,searchOnlyEmpty:false};
    const empty=setup(opts,async()=>[]);await empty.p.sync();assert.equal(empty.track.origDate,99990000);assert.equal(empty.writes,1);
    const failed=setup(opts,async()=>{throw Error('offline')});await failed.p.sync();assert.equal(failed.track.origDate,19800101);assert.equal(failed.writes,0);assert.match(failed.p.status.textContent,/failed/);
});

test('year-only selection drops month and day',async()=>{
    const s=setup({includeMonthDay:false,autoUpdate:true,searchOnlyEmpty:false},async()=>rows);
    await s.p.sync();assert.equal(s.track.origDate,19780000);assert.equal(s.p.results.children[0].value,'1978');
});

test('earlier-only album updates protect each existing value in the selected field',async()=>{
    const s=setup({field:'date',onlyEarlier:true,searchOnlyEmpty:false},async()=>rows);
    await s.p.sync();
    await s.p.saveTrack('1978');
    const other=[{date:19600101,origDate:19000101},{date:20000101,origDate:19000101}];
    let commits=0;
    const list={count:3,forEach:fn=>[s.track,...other].forEach(fn),commitAsync:async()=>{commits++;}};
    s.ctx.app.getObject=async()=>({title:'Album',getTracklist:()=>({whenLoaded:async()=>list})});
    s.ctx.uitools.refreshView=()=>{};
    await s.p.applyAlbum();
    assert.deepEqual(other.map(t=>t.date),[19600101,19780000]);
    assert.deepEqual(other.map(t=>t.origDate),[19000101,19000101]);
    assert.equal(commits,1);
    assert.match(s.p.status.textContent,/1 track/);
});

test('the selected date field controls the search-only-if-empty option',async()=>{
    let calls=0;
    const s=setup({field:'date',searchOnlyEmpty:true},async()=>{calls++;return rows;});
    s.ctx.app.utils.myEncodeDate=String;
    await s.p.sync();assert.equal(calls,0);assert.match(s.p.status.textContent,/Date is/);
    await s.p.sync(true);assert.equal(calls,1);
});

test('disabling MusicBrainz prevents automatic and forced searches',async()=>{
    let calls=0;
    const s=setup({enableSearch:false},async()=>{calls++;return rows;});
    await s.p.sync();await s.p.sync(true);
    assert.equal(calls,0);assert.equal(s.p.results.children.length,0);
});
