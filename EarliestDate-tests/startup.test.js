'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('EarliestDate-source/controls/earliestDatePanel.js', 'utf8');

function panelEnvironment(search) {
    let Panel;
    const track = {id:1, path:'song', idalbum:7, artist:'Artist', title:'Song', trackTypeStringId:'music', date:0, origDate:0};
    const player = {isPlaying:false, paused:false, current:track, getCurrentTrack() { return this.current; }};
    const context = {Control:class {}, requirejs(){}, registerClass:c => Panel=c, app:{player},
        actions:{nextFile:{disabled:() => false}}, uitools:{getCanEdit:() => true}, window:{}, isVisible:() => true,
        earliestDateSearch:{firstArtist:s => s, search}};
    vm.createContext(context); vm.runInContext(code, context);
    const p = Object.create(Panel.prototype);
    Object.assign(p, {container:{isConnected:true, getClientRects:() => [1]}, status:{}, caption:{},
        copyBox:{}, albumBox:{}, searchButton:{}, nextButton:{},
        results:{children:[], replaceChildren(){this.children=[];}, appendChild(x){this.children.push(x);}}});
    return {p, player};
}

test('restored last track is not searched until playback starts or resumes paused', async () => {
    let calls=0;
    const {p,player}=panelEnvironment(async () => {calls++;return [];});
    await p.sync();
    assert.equal(calls,0);
    assert.match(p.status.textContent,/Play a track/);
    assert.equal(p.caption.textContent,'');
    player.isPlaying=true;
    await p.sync();
    assert.equal(calls,1);
    assert.match(p.status.textContent,/No dated releases/);
    player.isPlaying=false; player.paused=true;
    await p.sync();
    assert.equal(calls,1);
    assert.match(p.status.textContent,/No dated releases/);
});

test('a stale startup lookup clears the searching state if the restored track disappears', async () => {
    let finish;
    const {p,player}=panelEnvironment(() => new Promise(resolve => {finish=resolve;}));
    player.isPlaying=true;
    const pending=p.sync();
    assert.match(p.status.textContent,/Searching/);
    player.current=null;
    finish([]);
    await pending;
    assert.match(p.status.textContent,/Play a track/);
    assert.equal(p.caption.textContent,'');
});

test('stopping during a search clears the panel and ignores its late response', async () => {
    let finish;
    const {p,player}=panelEnvironment(() => new Promise(resolve => {finish=resolve;}));
    player.isPlaying=true;
    const pending=p.sync();
    player.isPlaying=false;
    await p.sync();
    finish([]);
    await pending;
    assert.match(p.status.textContent,/Play a track/);
});
