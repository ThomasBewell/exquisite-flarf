'use strict';
// Find HTML element by its ID
// Each game screen generated inside app element
const $=id=>document.getElementById(id), app=$('app');

// Randomly select one item from an array
const pick=a=>a[Math.floor(Math.random()*a.length)];

// Randomize order of array
const shuffle=a=>
  {a=[...a];
   for(let i=a.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [a[i],a[j]]=[a[j],a[i]]}return a
  };

// Convert HTML characters into safe text. Since users are copying and pasting text, this ensures that any pasted HTML doesn't become part of the codebase.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Array of all search objectives
const hunts=[
  "Find something unintentionally funny.",
  "Find something that sounds like a confession.",
  "Find something that makes you uncomfortable for reasons you cannot explain.",
  "Find something that is trying too hard to be persuasive.",
  "Find something that sounds profound out of context.",
  "Find something that nobody would ordinarily consider poetry.",
  "Find something that raises more questions than it answers.",
  "Find something that becomes ridiculous when taken literally.",
  "Find something unexpectedly intimate.",
  "Find something you would be embarrassed to read aloud.",
  "Find something that seems to have been written by nobody in particular.",
  "Find something you cannot imagine incorporating into a poem.",
  "Find something you wish you had written.",
  "Find something that seems completely devoid of meaning.",
  "Find something you do not understand but find strangely compelling."];

// Each system error is an array with the name displayed to players, the instruction for the players, and the type of JavaScript operation 
const cards=[
  [
    'HOSTILE EDIT','Delete three words from an existing line.','edit'
  ],
  [
    'UNHOLY UNION','Combine two existing lines into one.','merge'
  ],
  [
    'MISREADING','Rewrite a line so that it conveys the opposite meaning.','edit'
  ],
  [
    'POSSESSION','Rewrite a line as if spoken by an inanimate object.','edit'
  ],
  [
    'CORPORATE TAKEOVER','Rewrite a line in business-speak.','edit'
  ],
  [
    'FUNNY MIRROR','Repeat an existing line, changing exactly one word.','echo'
  ],
  [
    'CENSORSHIP','Delete an entire line.','delete'
  ],
  [
    'FORCED SINCERITY','Make an absurd line genuinely moving.','edit'
  ]
];

// Creates a new game and stores information about the current game in this object
const fresh=()=>({
  phase:'setup',
  players:[],
  hunt:0,
  fragments:[],
  poem:[],
  discarded:[],
  history:[],
  turn:0,
  seconds:90,
  deadline:null,
  hand:[],
  card:null,
  title:'',
  draft:{},
  shuffled:false
});

// Creates initial game state. g is short for game.
let g=fresh();

// Attempts to recover previous game from local storage
try{
  const saved=JSON.parse(localStorage.getItem('exquisite-flarf-v1'));
  if(saved&&saved.phase&&Array.isArray(saved.players))g=saved}catch(e){}

// Saves to local storage
function persist(){try{localStorage.setItem('exquisite-flarf-v1',JSON.stringify(g))}catch(e){}}

// Records in-game actions 
function log(action,detail){g.history.push({action,detail,player:player()||null,time:new Date().toISOString()})}

// Identifies current player
function player(){return g.players[g.phase==='hunt'?g.hunt:g.turn%g.players.length]}

// Displays pop-up messages
function notice(s){$('message').textContent=s;$('modal').showModal()}

// Generates HTML for a button
function btn(id,label,primary=false){return `<button id="${id}" ${primary?'class="primary"':''}>${label}</button>`}

// Connects a button to a function
function on(id,fn){$(id)?.addEventListener('click',fn)}

// Creates an input field
function field(id,label,value='',multi=false){
  return `<label for="${id}">${label}</label>${multi?`<textarea id="${id}">${esc(value)}</textarea>`:`<input id="${id}" value="${esc(value)}">`}`
}

// Saves unfinished writing when screen is refreshed
function bindDraft(id){$(id)?.addEventListener('input',e=>{g.draft[id]=e.target.value;persist()})}

// Displays developing poem
function poem(){
  return `<div class="inset">${g.poem.length?g.poem.map((l,i)=>`${i+1}. ${esc(l.text)}`).join('\n'):'[ No poetry detected. ]'}</div>`
}

// Gives the player three randomly selected fragments
function deal(){
  g.hand=shuffle(g.fragments.map((_,i)=>i)).slice(0,3);g.shuffled=false;g.draft={}
}

// Starts a scavenging turn
function startHunt(){
  g.phase='hunt';g.deadline=Date.now()+g.seconds*1000;g.objective=pick(hunts);g.draft={};render()
}

// Advances to the next turn
function nextTurn(){
  g.turn++;g.card=null;g.draft={};g.phase='compose';deal();render()
}

// Finishes round and allows players to decide whether to finish the poem or continue
function finishRound(){g.phase='decision';g.card=null;g.draft={};render()}

// Adds lines to poem
function addLine(text,ids=[]){
  g.poem.push({text,author:player(),sources:ids});log('Add line',{text,sources:ids})
}

// Completes a composition turn. The remainder operator determines whether the turn count is divisible by the number of players.
function finishComposition(){
  if((g.turn+1)%g.players.length===0){
    g.phase='interference';
    g.card=pick(cards.filter(c=>(c[2]!=='merge'||g.poem.length>=2)&&(c[2]!=='delete'||g.poem.length>1)));
    g.draft={};
    render()}else nextTurn()
}

// Saves current state before displaying on the screen and updates the status bar
function render(){persist();$('status').textContent=`SYSTEM STATUS: ${g.phase.toUpperCase()} | ${g.fragments.length} fragments | ${g.poem.length} lines | Local session`;

// Replaces contents of app container with the initialization interface
if(g.phase==='setup'){
  app.innerHTML=`
  <h1>Exquisite Flarf</h1>
  <div class="panel">
  ${field('names','Player names (2–6, separated by commas)',g.draft.names||'') }
  <label for="seconds">Suggested search time per player</label>
  <select id="seconds">
  <option value="60">1 minute</option>
  <option value="90" selected>90 seconds</option>
  <option value="120">2 minutes</option>
  <option value="0">Untimed</option>
  </select>
  </div>
  ${btn('start','Initialize',true)}
  `;
  bindDraft('names');
  on('start',()=>{
    const names=$('names').value.split(',').map(s=>s.trim()).filter(Boolean);
    if(names.length<2||names.length>6||new Set(names).size!==names.length)return notice('Enter 2–6 distinct names.');
    g.players=names;
    g.seconds=+$('seconds').value;startHunt()})
}

// Scavenging phase
else if(g.phase==='hunt'){
  const count=g.fragments.filter(f=>f.player===player()).length;
  app.innerHTML=`
  <h1>01 / Scavenge</h1>
  <p>Operator ${g.hunt+1} of ${g.players.length}: <strong>${esc(player())}</strong></p>
  <div class="error">${esc(g.objective)}</div>
  ${btn('rerollHunt','New search objective')}
  <div id="timer" class="timer"></div>
  <p><a href="https://www.google.com/" target="_blank" rel="noopener noreferrer">Open web search in a new tab ↗</a> — search manually, then return and paste short found phrases.</p>
  ${field('fragment','Found fragment',g.draft.fragment,true)}
  ${field('url','Source URL (optional)',g.draft.url)}
  <div class="row">${btn('add','Store fragment',true)}${btn('pass',`Pass computer (${count}/3 minimum)`)}</div>
  <div class="panel">
  <strong>Your discoveries</strong>
  <ul>${g.fragments.filter(f=>f.player===player()).map(f=>`<li>${esc(f.text)}</li>`).join('')}</ul>
  </div>
  `;
  bindDraft('fragment');
  bindDraft('url');
  on('rerollHunt',()=>{
    g.objective=pick(hunts.filter(h=>h!==g.objective));render()});
  on('add',()=>{
    const text=$('fragment').value.trim(),url=$('url').value.trim();
    if(!text||text.length>500)return notice('Paste a fragment of 1–500 characters.');
    if(count>=5)return notice('Maximum five fragments per player. Pass the computer.');
    if(url&&!/^https?:\/\//i.test(url))return notice('Use an http or https source URL, or leave it blank.');
    g.fragments.push({text,url,player:player()});
    log('Scavenge',{text,url});
    g.draft={};render()});
  on('pass',()=>{if(count<3)return notice('Collect at least three fragments before passing.');
  if(++g.hunt<g.players.length)startHunt();
  else{g.phase='compose';g.fragments=shuffle(g.fragments);deal();render()}});tick()}

// Composition phase
else if(g.phase==='compose'){
  app.innerHTML=`
  <h1>02 / Compile poem</h1>
  <p>Round ${Math.floor(g.turn/g.players.length)+1} — Operator: <strong>${esc(player())}</strong></p>
  <div class="columns">
  <section>
  <h2>Output buffer</h2>
  ${poem()}</section>
  <section>
  <h2>Recovered language</h2>
  ${g.hand.map(i=>`<button class="fragment" data-frag="${i}">${esc(g.fragments[i].text)}</button>`).join('')}
  ${btn('shuffle','Refresh fragments (once)')}
  ${field('line','Select fragments to insert, then edit or combine them',g.draft.line,true)}
  ${btn('submit','Compile line & continue',true)}</section></div>
  `;
  bindDraft('line');
  document.querySelectorAll('[data-frag]').forEach(b=>b.onclick=()=>{
    const i=+b.dataset.frag;
    g.draft.ids=[...new Set([...(g.draft.ids||[]),i])];
    g.draft.line=[$('line').value,g.fragments[i].text].filter(Boolean).join(' ');
    $('line').value=g.draft.line;
    persist()});
  $('shuffle').disabled=g.shuffled;
  on('shuffle',()=>{g.hand=shuffle(g.fragments.map((_,i)=>i)).slice(0,3);g.shuffled=true;render()});
  on('submit',()=>{const text=$('line').value.trim();
  if(!text||!g.draft.ids?.length)return notice('Select at least one found fragment and enter a line.');
addLine(text,g.draft.ids);finishComposition()})}

// Interference phase
else if(g.phase==='interference'){
  const [name,rule,mode]=g.card;
  const options=g.poem.map((l,i)=>`<option value="${i}">${i+1}: ${esc(l.text)}</option>`).join('');
  app.innerHTML=`
  <h1>03 / Critical error</h1>
  <div class="error">
  <strong>⚠ ${esc(name)}</strong>
  <p>${esc(rule)}</p>
  <p>All operators must discuss the repair. ${esc(player())} controls the keyboard.</p>
  </div>
  ${poem()}<label for="target">Target line</label>
  <select id="target">${options}</select>
  ${mode==='merge'?`<label for="other">Second line</label>
  <select id="other">${options}</select>`:''}${['edit','merge','echo'].includes(mode)?field('repair','Replacement / new line',g.draft.repair||'',true):''}
  <div class="row">${btn('apply','Apply repair',true)}${btn('skip','Skip error')}</div>`;
  bindDraft('repair');
  for(const id of ['target','other'])if($(id)){
    if(g.draft[id]!=null)$(id).value=g.draft[id];$(id).onchange=()=>{g.draft[id]=$(id).value;persist()}}
  on('skip',()=>{log('Skipped error',name);
  finishRound()});
  on('apply',()=>{
    const i=+$('target').value,j=+$('other')?.value,text=$('repair')?.value.trim();if(['edit','merge','echo'].includes(mode)&&!text)return notice('Enter the repaired line.');
    if(mode==='merge'&&i===j)return notice('Select two different lines.');
    const before=g.poem.map(l=>({...l}));
    if(mode==='delete')g.discarded.push(g.poem.splice(i,1)[0]);
    else if(mode==='echo')addLine(text,g.poem[i].sources);
    else{const old=g.poem[i];
         g.discarded.push(old);
         g.poem[i]={text,author:player(),sources:old.sources};
         if(mode==='merge'){
           const second=g.poem[j];
           g.poem[i].sources=[...new Set([...old.sources,...second.sources])];
           g.discarded.push(g.poem.splice(j,1)[0])}}log(name,{before,after:g.poem.map(l=>({...l}))});
    finishRound()})}

// Deciding whether to complete the poem phase
else if(g.phase==='decision'){
  app.innerHTML=`
  <h1>Round ${Math.floor(g.turn/g.players.length)+1} complete</h1>
  ${poem()}<p>All operators: decide together whether the poem is finished.</p>
  <div class="row">${btn('continue','Continue compilation',true)}${btn('finalize','Finalize poem')}</div>
  `;
  on('continue',()=>{
    log('Continue compilation','Group chose another round');
    nextTurn()});
  on('finalize',()=>{log('Finalize poem','Group chose to finish');
  g.phase='title';g.draft={};render()})}

// Title selection phase
else if(g.phase==='title'){
  app.innerHTML=`
  <h1>04 / Finalize output</h1>
  ${poem()}<p>Discuss a title together. Read the poem aloud, taking turns reading lines you did not write.</p>
  ${field('title','Poem title',g.draft.title||'')}${btn('reveal','Reveal poem',true)}
  `;
  bindDraft('title');
  on('reveal',()=>{g.title=$('title').value.trim()||'Untitled system error';g.phase='final';
  log('Title',g.title);render()})}

// Final phase, print and download function, compositional history
else if(g.phase==='final'){
  app.innerHTML=`
  <article class="final">
  <h1>${esc(g.title)}</h1>
  <div class="poem">${esc(g.poem.map(l=>l.text).join('\n'))}</div>
  <p class="small">Collectively assembled by ${esc(g.players.join(', '))} and the internet.</p>
  </article>
  <div class="row no-print">${btn('download','Download poem')}${btn('print','Print poem')}${btn('history','Reveal compositional history')}</div>
  <div id="historyPanel" hidden></div>
  `;
  on('download',()=>download('poem.txt',`${g.title}\n\n${g.poem.map(l=>l.text).join('\n')}\n\nBy ${g.players.join(', ')}`,'text/plain'));
  on('print',()=>window.print());
  on('history',()=>{const p=$('historyPanel');
  p.hidden=!p.hidden;
  p.innerHTML=`
  <h2>Recovered fragments</h2>
  <ul>${g.fragments.map(f=>`<li>${esc(f.text)} — ${esc(f.player)}${f.url?' · '+esc(f.url):''}</li>`).join('')}</ul>
  <h2>System log</h2>
  <ol>${g.history.map(h=>`<li><strong>${esc(h.action)}</strong> — ${esc(h.player||'System')}<div class="inset small">${esc(typeof h.detail==='string'?h.detail:JSON.stringify(h.detail,null,2))}</div></li>`).join('')}</ol>`})}}

// Scavenging timer
function tick(){
  const t=$('timer');
  if(!t||g.phase!=='hunt')return;
  if(!g.seconds){t.textContent='Untimed search';return}const n=Math.max(0,Math.ceil((g.deadline-Date.now())/1000));
  t.textContent=n?`Suggested time remaining: ${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`:'TIMEOUT — finish collecting, then pass.'}

// Allows browser to generate downloadable files
function download(name,text,type){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a');a.href=url;
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000)}

// Starts new session
on('new',()=>{
  if(confirm('Discard the current session and start again?')){g=fresh();render()}});on('help',()=>notice('2–6 players share one computer, receive an individual search objective, search the web manually, collect 3–5 fragments each, then take turns composing. At the end of every round, they repair a random literary error together, then decide whether to continue or finalize the poem. There is no fixed round limit. Constraints are enforced by the group where they require interpretation. Your current session is saved locally when browser storage is available.'));setInterval(tick,250);render();
