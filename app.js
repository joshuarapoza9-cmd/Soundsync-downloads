const $=id=>document.getElementById(id);
let currentKey='', currentLines=[], activeIndex=-1, playback={position:0,speed:0,playing:false,sampledAt:0};
let lookup=0, touchedAt=0, empty=0, artId=0, artData='', holdUntil=0;
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const native=window.SoundSyncNative||null;

function showCover(url){const img=$('cover');document.body.classList.toggle('has-cover',!!url);$('backdropImage').style.backgroundImage=url?'url('+JSON.stringify(url)+')':'';if(!url){img.hidden=true;img.removeAttribute('src');return;}if(img.getAttribute('src')!==url){img.hidden=false;img.src=url;}}
$('cover').addEventListener('error',()=>{$('cover').hidden=true;document.body.classList.remove('has-cover');$('backdropImage').style.backgroundImage='';});

function refreshNowPlaying(){
 if(!native){$('nowStatus').textContent='Choose music files in Library to play them inside SoundSync.';return;}
 try{
  const access=native.hasAccess();
    $('accessState').textContent=access?'On':'Off';$('accessState').dataset.state=access?'on':'bad';
  const data=JSON.parse(native.getNowPlaying()||'{}');
  // Added files play without music access, so do not ask over them.
  $('permissionCard').hidden=access||!!data.local;
  // A short gap between songs should not drop out of full screen.
  if(!data.title){if(document.body.classList.contains('lyrics-fullscreen')){if(++empty<5)return;fullscreen(false);}playback.playing=false;syncBeat();currentKey='';currentLines=[];lookup++;showCover('');$('player').hidden=true;$('nowStatus').hidden=!access;return;}
  empty=0;$('nowStatus').hidden=true;$('player').hidden=false;
  $('songTitle').textContent=data.title;$('artist').textContent=data.artist||'Unknown artist';$('album').textContent=data.album||'';
  // The player's own artwork wins; the online cover is the fallback.
  if((data.artId||0)!==artId){artId=data.artId||0;artData=artId?native.getArtwork():'';}
  showCover(artData||data.cover);
  if(Date.now()>holdUntil)showPlaying(!!data.playing);
  playback={position:Number(data.position)||0,speed:Number(data.speed)||0,playing:!!data.playing,sampledAt:Date.now()};
  const key=data.title+'\n'+data.artist;
  if(key!==currentKey){currentKey=key;loadLyrics(data);}else updateActiveLine();
  track=data;syncVideo();syncBeat();
 }catch(e){$('nowStatus').hidden=false;$('nowStatus').textContent='Could not read the music session.';}
}

// The video sits behind the page, which turns see-through once it is running.
let track=null;
function syncVideo(){
 let state='';
 if(native&&document.body.classList.contains('lyrics-fullscreen')&&$('videoToggle').checked&&track){
  let ms=playback.position;if(playback.playing)ms+=(Date.now()-playback.sampledAt)*(playback.speed||1);
  state=native.videoSync(track.title,track.artist||'',ms,playback.playing);
 }
 document.documentElement.classList.toggle('video-on',state==='playing');
 $('videoNote').textContent=/^(|playing|loading|searching)$/.test(state)?'':state==='none'?'No video found for this song':state;
}
// Beat flashing: the app listens while a song plays and calls beat() on each hit.
const BEAT_NOTES={permission:'Allow audio permission to use this. Tap to try again.',silent:'Cannot hear this player, so the glow stays steady',blocked:'This phone does not let apps follow the sound'};
function syncBeat(){
 const on=$('beatFlash').checked&&$('glow').checked;
 const state=native?.beat?native.beat(on&&playback.playing&&!document.hidden):'';
 document.body.classList.toggle('beat-on',on&&state==='listening');
 $('beatNote').textContent=$('beatFlash').checked&&!$('glow').checked?'Turn on Glow to use this':(on&&BEAT_NOTES[state])||'The glow flashes with the bass';
}
function beat(strength){
 if(!document.body.classList.contains('beat-on'))return;
 const line=$('lyrics').querySelector('.active');if(!line?.animate)return;
 const blur=20+44*strength;
 line.animate([{textShadow:`0 0 6px #fff, 0 0 ${blur/2}px var(--accent), 0 0 ${blur}px var(--accent)`,transform:`scale(${1+.06*strength})`},
  {textShadow:'0 0 3px var(--accent), 0 0 8px var(--accent), 0 0 12px transparent',transform:'scale(1)'}],{duration:320,easing:'ease-out'});
}
function showPlaying(playing){document.body.classList.toggle('song-playing',playing);$('playPause').classList.toggle('paused',!playing);$('playPause').setAttribute('aria-label',playing?'Pause':'Play');}
document.querySelectorAll('[data-control]').forEach(button=>button.addEventListener('click',()=>{
 const what=button.dataset.control;
 if(what==='toggle'){
  // Flip the icon and the lyric clock at once; the player confirms a moment later.
  const resume=$('playPause').classList.contains('paused');
  if(playback.playing)playback.position+=(Date.now()-playback.sampledAt)*(playback.speed||1);
  playback.playing=resume;playback.sampledAt=Date.now();showPlaying(resume);holdUntil=Date.now()+1200;
 }
 native?.control(what);
 [300,800,1400].forEach(wait=>setTimeout(refreshNowPlaying,wait));
}));

async function loadLyrics(track){
 const mine=++lookup;
 currentLines=[];activeIndex=-1;touchedAt=0;
 $('lyricStatus').textContent='Looking up lyrics…';$('lyrics').innerHTML='';$('lyrics').scrollTop=0;
 try{
  const q=new URLSearchParams({track_name:track.title});if(track.artist)q.set('artist_name',track.artist);
  const r=await fetch('https://lrclib.net/api/search?'+q);if(!r.ok)throw Error('not found');
  const all=await r.json(), seconds=(track.duration||0)/1000;
  // Timed lyrics first, then the version whose length is closest to this recording.
  const off=x=>seconds?Math.abs((x.duration||0)-seconds):0;
  const d=all.filter(x=>x.syncedLyrics).sort((a,b)=>off(a)-off(b))[0]||all.find(x=>x.plainLyrics);
  if(mine!==lookup)return;
  if(d?.syncedLyrics){$('lyricStatus').textContent='Synced lyrics';renderLyrics(d.syncedLyrics);}
  else if(d?.plainLyrics){$('lyrics').innerHTML=d.plainLyrics.split(/\n+/).map(x=>'<p>'+esc(x)+'</p>').join('');$('lyricStatus').textContent='Lyrics without timing';}
  else throw Error('no lyrics');
 }catch(e){if(mine!==lookup)return;$('lyrics').innerHTML='<p class="empty">No lyrics found for this song.</p>';$('lyricStatus').textContent='';}
}
function renderLyrics(lrc){
 currentLines=lrc.split(/\r?\n/).flatMap(line=>{const m=[...line.matchAll(/\[(\d{2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];const t=line.replace(/\[[^\]]+\]/g,'').trim()||'♪';return m.map(x=>({time:+x[1]*60+(+x[2])+(+('0.'+(x[3]||'0'))),text:t}));}).sort((a,b)=>a.time-b.time);
 activeIndex=-1;$('lyrics').innerHTML=currentLines.map((x,i)=>'<p data-line="'+i+'">'+esc(x.text)+'</p>').join('');updateActiveLine();
}
// Scrolls only the lyrics box, so the page itself never jumps.
function follow(smooth){
 const box=$('lyrics'), el=box.querySelector('.active');
 if(!el||!box.clientHeight||Date.now()-touchedAt<4000)return;
 const b=box.getBoundingClientRect(), r=el.getBoundingClientRect();
 box.scrollTo({top:box.scrollTop+r.top-b.top-(b.height-r.height)/2,behavior:smooth?'smooth':'auto'});
}
function setActiveLine(index){
 if(index===activeIndex)return;
 $('lyrics').querySelector('.active')?.classList.remove('active');
 activeIndex=index;
 if(index>=0){$('lyrics').querySelector('[data-line="'+index+'"]')?.classList.add('active');follow(true);}
}
function updateActiveLine(){
 if(!currentLines.length)return;
 let ms=playback.position+Number($('offset').value);if(playback.playing)ms+=(Date.now()-playback.sampledAt)*(playback.speed||1);
 let lo=0,hi=currentLines.length-1,found=-1;
 while(lo<=hi){const mid=(lo+hi)>>1;if(currentLines[mid].time<=ms/1000){found=mid;lo=mid+1;}else hi=mid-1;}
 setActiveLine(found);
}
// Scrolling by hand pauses following for a few seconds.
['touchstart','touchmove','wheel'].forEach(t=>$('lyrics').addEventListener(t,()=>{touchedAt=Date.now();},{passive:true}));
setInterval(()=>{if(touchedAt&&Date.now()-touchedAt>=4000){touchedAt=0;follow(true);}},500);

function showTab(name){
 ['home','library','equalizer','settings'].forEach(t=>{$(t+'Tab').hidden=t!==name;$(t+'Button').classList.toggle('on',t===name);});
 document.body.classList.toggle('on-settings',name!=='home');
 window.scrollTo(0,0);if(name==='home'){touchedAt=0;follow(false);}if(name==='equalizer')loadEqualizer();if(name==='library'){renderApps();renderLibrary();}
}
['home','library','equalizer','settings'].forEach(t=>$(t+'Button').addEventListener('click',()=>showTab(t)));

const choices=['accentColor','lyricSize','backgroundChoice','lyricAlign','offset','coverStyle'];
const switches=['coverBackground','glow','beatFlash','sideways','awake','starsToggle'];
const keys={accentColor:'accent',lyricSize:'size',backgroundChoice:'bg',lyricAlign:'align',coverBackground:'cover',starsToggle:'stars'};
const defaults={};
choices.forEach(id=>defaults[id]=$(id).value);switches.forEach(id=>defaults[id]=$(id).checked);
// The pickers are buttons; each one writes into a hidden input that holds the value.
function hexHue(hex){
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255), max=Math.max(r,g,b), d=max-Math.min(r,g,b);
 if(!d)return 0;
 const h=max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4;
 return Math.round((h*60+360)%360);
}
function hueHex(h){
 const a=.85*.28, part=n=>{const k=(n+h/30)%12;return Math.round(255*(.72-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};
 return '#'+part(0)+part(8)+part(4);
}
function paint(s){s.style.setProperty('--fill',(s.value-s.min)/(s.max-s.min)*100+'%');}
function renderChoices(){
 document.querySelectorAll('[data-for]').forEach(group=>group.querySelectorAll('button').forEach(b=>{
  const on=b.dataset.value===$(group.dataset.for).value;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);}));
 const hue=hexHue($('accentColor').value);if(Math.abs(hue-$('hue').value)>2)$('hue').value=hue;
 $('sizeValue').textContent=$('lyricSize').value+' px';
 paint($('lyricSize'));paint($('offset'));
}
document.querySelectorAll('[data-for]').forEach(group=>group.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;$(group.dataset.for).value=b.dataset.value;applySettings();}));
$('hue').addEventListener('input',()=>{$('accentColor').value=hueHex(+$('hue').value);applySettings();});

function applySettings(){
 const s=document.documentElement.style, saved={};
 s.setProperty('--accent',$('accentColor').value);s.setProperty('--lyric-size',$('lyricSize').value+'px');s.setProperty('--lyric-align',$('lyricAlign').value);
 document.documentElement.dataset.theme=$('backgroundChoice').value;
 document.body.classList.toggle('cover-cd',$('coverStyle').value==='cd');document.body.classList.toggle('cover-vinyl',$('coverStyle').value==='vinyl');
 document.body.classList.toggle('cover-bg',$('coverBackground').checked);
 document.body.classList.toggle('no-glow',!$('glow').checked);
 document.body.classList.toggle('no-stars',!$('starsToggle').checked);
 const offset=+$('offset').value;$('offsetValue').textContent=(offset>0?'+':'')+(offset/1000).toFixed(1)+' s';
 renderChoices();
 native?.setLockOffset?.(offset);
 choices.forEach(id=>saved[keys[id]||id]=$(id).value);switches.forEach(id=>saved[keys[id]||id]=$(id).checked);
 try{localStorage.setItem('ss-settings',JSON.stringify(saved));}catch(e){}
}
try{const x=JSON.parse(localStorage.getItem('ss-settings')||'{}');
 choices.forEach(id=>{const v=x[keys[id]||id];if(v!==undefined)$(id).value=v;});
 switches.forEach(id=>{const v=x[keys[id]||id];if(v!==undefined)$(id).checked=!!v;});}catch(e){}
[...choices,...switches].forEach(id=>$(id).addEventListener('input',applySettings));applySettings();
$('reset').addEventListener('click',()=>{choices.forEach(id=>$(id).value=defaults[id]);switches.forEach(id=>$(id).checked=defaults[id]);applySettings();});

// Presets are gains in decibels at these frequencies, fitted to whatever bands the phone has.
const PRESETS={flat:[0,0,0,0,0],bass:[6,4,0,0,0],treble:[0,0,0,4,6],vocal:[-2,0,4,3,0],rock:[5,2,-1,3,5]}, POINTS=[60,230,910,3600,14000];
function presetAt(name,hz){
 const v=PRESETS[name], x=Math.log(hz);
 if(hz<=POINTS[0])return v[0];
 for(let i=1;i<5;i++)if(hz<=POINTS[i]){const a=Math.log(POINTS[i-1]),b=Math.log(POINTS[i]);return v[i-1]+(v[i]-v[i-1])*(x-a)/(b-a);}
 return v[4];
}
let eq={};
const bandSliders=()=>[...document.querySelectorAll('#eqBands input')];
const hzShort=hz=>hz>=1000?+(hz/1000).toFixed(1)+'k':String(hz);
const hzLong=hz=>hz>=1000?+(hz/1000).toFixed(1)+' kHz':hz+' Hz';
const decibels=level=>(level>0?'+':'')+Math.round(level/100);
const presetLevel=(name,hz)=>Math.max(eq.min,Math.min(eq.max,Math.round(presetAt(name,hz))*100));
function eqNote(){
 $('eqNote').textContent=!eq.bands?'This phone has no equalizer SoundSync can use.':eq.problem||(!eq.enabled?'Off. Turn on to hear your changes.':eq.perPlayer?'Applied to your music player':'Applied to the whole phone. No change? Your phone may not allow it.');
 $('eqNote').classList.toggle('warn',!!eq.problem);
 $('eqControls').classList.toggle('off',!eq.enabled);
}
// Draws the response curve through the slider handles and marks a matching preset.
function drawEqualizer(){
 const inputs=bandSliders(), n=inputs.length;if(!n)return;
 // 11 and 158 match the 180px track with its 22px handle.
 const points=inputs.map((s,i)=>[(i+.5)/n*100,(11+(eq.max-s.value)/(eq.max-eq.min)*158)/1.8]);
 let d='M'+points[0];
 for(let i=1;i<n;i++){const a=points[i-1],b=points[i],m=(a[0]+b[0])/2;d+=' C'+[m,a[1]]+' '+[m,b[1]]+' '+b;}
 $('curveLine').setAttribute('d',d);
 $('curveArea').setAttribute('d',d+' L'+[points[n-1][0],100]+' L'+[points[0][0],100]+'Z');
 [...$('eqValues').children].forEach((label,i)=>label.textContent=decibels(+inputs[i].value));
 document.querySelectorAll('#eqPresets button').forEach(b=>{
  const on=inputs.every((s,i)=>+s.value===presetLevel(b.dataset.preset,eq.bands[i].hz));
  b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
}
function drawBass(){$('bassValue').textContent=Math.round($('bass').value/10)+'%';paint($('bass'));}
function loadEqualizer(){
 if(!native)return;
 eq=JSON.parse(native.getEqualizer()||'{}');
 $('eqToggle').checked=!!eq.enabled;$('eqWhole').checked=!!eq.whole;$('bass').value=eq.bass||0;drawBass();
 $('eqControls').hidden=!eq.bands;
 const bands=eq.bands||[];
 $('dbTop').textContent=eq.bands?decibels(eq.max):'';$('dbBottom').textContent=eq.bands?decibels(eq.min):'';
 $('eqValues').innerHTML=bands.map(()=>'<span></span>').join('');
 $('eqHz').innerHTML=bands.map(b=>'<span>'+hzShort(b.hz)+'</span>').join('');
 $('eqBands').innerHTML=bands.map((b,i)=>'<span class="vtrack"><input type="range" data-band="'+i+'" aria-label="'+hzLong(b.hz)+'" min="'+eq.min+'" max="'+eq.max+'" step="100" value="'+b.level+'"></span>').join('');
 eqNote();drawEqualizer();
}
function refreshEqNote(){const x=JSON.parse(native.getEqualizer()||'{}');eq.enabled=x.enabled;eq.problem=x.problem;eq.perPlayer=x.perPlayer;eqNote();}
$('eqToggle').addEventListener('change',e=>{native?.setEqualizerEnabled(e.target.checked);if(native)refreshEqNote();});
$('eqWhole').addEventListener('change',e=>{native?.setEqualizerWhole(e.target.checked);if(native)refreshEqNote();});
$('eqBands').addEventListener('input',drawEqualizer);
$('eqBands').addEventListener('change',e=>{native.setEqualizerBand(+e.target.dataset.band,+e.target.value);refreshEqNote();});
$('bass').addEventListener('input',drawBass);
$('bass').addEventListener('change',e=>native?.setBass(+e.target.value));
$('eqPresets').addEventListener('click',e=>{
 const name=e.target.dataset.preset;if(!name||!eq.bands)return;
 bandSliders().forEach((s,i)=>{s.value=presetLevel(name,eq.bands[i].hz);native.setEqualizerBand(i,+s.value);});
 drawEqualizer();refreshEqNote();
});
$('phoneEq').addEventListener('click',()=>{if(native&&!native.openPhoneEqualizer())$('eqNote').textContent='This phone has no built-in equalizer screen.';});

function fullscreen(on){document.body.classList.toggle('lyrics-fullscreen',on);$('exitFullscreen').hidden=!on;native?.setFullscreen?.(on,$('sideways').checked,$('awake').checked);touchedAt=0;syncVideo();requestAnimationFrame(()=>follow(false));}
// The screen rotates after the layout is applied, so re-centre once it has settled.
window.addEventListener('resize',()=>follow(false));
$('fullscreenLyrics').addEventListener('click',()=>fullscreen(true));
$('exitFullscreen').addEventListener('click',()=>fullscreen(false));

document.querySelectorAll('.grant').forEach(b=>b.addEventListener('click',()=>native?.openNotificationAccess()));
if(native){
 $('discordToggle').checked=native.getDiscordEnabled();
 $('discordToggle').addEventListener('change',e=>native.setDiscordEnabled(e.target.checked));
 $('coverToggle').checked=native.getCoversEnabled();
 [['discordCover','cover'],['discordTime','time']].forEach(([id,name])=>{$(id).checked=native.getDiscordOption(name);$(id).addEventListener('change',e=>native.setDiscordOption(name,e.target.checked));});
 $('coverToggle').addEventListener('change',e=>native.setCoversEnabled(e.target.checked));
 const discordState=()=>{const text=native.getDiscordStatus();$('discordStatus').textContent=text;
  $('discordState').dataset.state=/^Showing/.test(text)?'on':/^(Sending|Waiting)/.test(text)?'wait':/refused|could not/i.test(text)?'bad':'off';};
 discordState();setInterval(discordState,1000);
}
setInterval(refreshNowPlaying,1000);setInterval(updateActiveLine,150);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){touchedAt=0;refreshNowPlaying();}});refreshNowPlaying();

// Each star gets its own start point, size and pace, so the fall never looks repetitive.
document.querySelectorAll('#stars i').forEach((star,n)=>{
 const time=3.5+Math.random()*4;
 star.style.cssText=`left:${(n*8.7+Math.random()*9)%100+10}%;top:${Math.random()*55-15}%;width:${30+Math.random()*45}px;animation-duration:${time}s;animation-delay:${-Math.random()*time}s`;
});

// Account button and Discord sign-in.
let avatarUrl='', signedIn=null;
function renderAccount(){
 if(!native)return;
 const a=JSON.parse(native.getAccount()||'{}'), who=a.profile;
 $('signedOut').hidden=!!who;$('signedIn').hidden=!who;
 $('signIn').disabled=!!a.busy;
 $('accountMessage').textContent=a.message||'';
 $('accountName').textContent=who?who.name:'';$('accountUser').textContent=who?'@'+who.username:'';
 // Discord sharing is only available to a signed-in account.
 if(!!who!==signedIn){
  signedIn=!!who;$('discordGate').hidden=signedIn;$('discordCard').classList.toggle('locked',!signedIn);
  ['discordToggle','discordCover','discordTime'].forEach(id=>$(id).disabled=!signedIn);
  $('discordToggle').checked=signedIn&&native.getDiscordEnabled();
 }
 const url=who?who.avatar:'';
 if(url!==avatarUrl){
  avatarUrl=url;
  ['accountAvatar','panelAvatar'].forEach(id=>{if(url)$(id).src=url;else $(id).removeAttribute('src');$(id).hidden=!url;});
  $('accountIcon').style.display=url?'none':'';
 }
}
// A picture that fails to load falls back to the plain icon.
$('accountAvatar').addEventListener('error',()=>{$('accountAvatar').hidden=true;$('accountIcon').style.display='';});
function showAccount(open){$('accountPanel').hidden=!open;$('accountButton').setAttribute('aria-expanded',open);if(open)renderAccount();}
$('accountButton').addEventListener('click',()=>showAccount($('accountPanel').hidden));
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#accountPanel,#accountButton'))showAccount(false);});
$('signIn').addEventListener('click',()=>{native?.signIn();setTimeout(renderAccount,200);});
$('signOut').addEventListener('click',()=>{native?.signOut();renderAccount();});
$('gateSignIn').addEventListener('click',()=>{showAccount(true);native?.signIn();setTimeout(renderAccount,200);});
setInterval(renderAccount,1000);renderAccount();

// Library: connected music apps and added files.
function renderApps(){
 if(!native)return;
 const apps=JSON.parse(native.getMusicApps()||'{}'), access=native.hasAccess();
 document.querySelectorAll('.app-row').forEach(row=>{
  const a=apps[row.dataset.app]||{}, on=!!(a.connected&&a.installed);
  row.querySelector('small').textContent=!a.installed?'Not installed':!on?'Not connected':access?'Connected':'Turn on music access to finish';
  row.classList.toggle('linked',on&&access);
  row.querySelector('.open').hidden=!on;
  row.querySelector('.link').textContent=!a.installed?'Get app':!on?'Connect':access?'Disconnect':'Allow';
 });
}
document.querySelectorAll('.app-row').forEach(row=>{
 const id=row.dataset.app;
 row.querySelector('.open').addEventListener('click',()=>native?.openMusicApp(id));
 row.querySelector('.link').addEventListener('click',()=>{
  if(!native)return;
  const a=JSON.parse(native.getMusicApps())[id];
  if(!a.installed)native.openMusicApp(id);
  else if(a.connected&&native.hasAccess())native.setMusicApp(id,false);
  else{native.setMusicApp(id,true);if(!native.hasAccess())native.openNotificationAccess();}
  renderApps();
 });
});
let libraryShown='';
const clock=ms=>ms?Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0'):'';
function renderLibrary(){
 if(!native)return;
 const data=JSON.parse(native.getLibrary()||'{}'), tracks=data.tracks||[];
 $('libraryMessage').textContent=data.message||'';
 $('addFiles').textContent=data.adding?'Adding…':'+ Add local files';$('addFiles').disabled=!!data.adding;$('addFolder').disabled=!!data.adding;
 const key=JSON.stringify([tracks,data.current,data.playing]);
 if(key===libraryShown)return;libraryShown=key;
 $('tracks').hidden=!tracks.length;
 $('tracks').innerHTML=tracks.map((t,i)=>'<div class="track'+(t.uri===data.current?' current':'')+'"><button type="button" class="play" data-i="'+i+'"><i>'+(t.uri===data.current&&data.playing?'❚❚':'▶')+'</i><span><b>'+esc(t.title)+'</b><small>'+esc(t.artist||'Unknown artist')+'</small></span><time>'+clock(t.duration)+'</time></button><button type="button" class="remove" data-i="'+i+'" aria-label="Remove '+esc(t.title)+'">×</button></div>').join('');
}
$('addFiles').addEventListener('click',()=>native?.addFiles());
$('tracks').addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button)return;
 const data=JSON.parse(native.getLibrary()), track=data.tracks[+button.dataset.i];
 if(button.classList.contains('remove'))native.removeTrack(track.uri);
 else if(track.uri===data.current)native.control('toggle');
 else native.playTrack(track.uri);
 setTimeout(renderLibrary,250);setTimeout(renderLibrary,900);
});
setInterval(()=>{if(!$('libraryTab').hidden){renderApps();renderLibrary();}},1000);

// Lock screen lyrics and the video background are stored by the app itself.
if(native){
 $('videoToggle').checked=native.getVideoEnabled();$('videoSetup').hidden=!$('videoToggle').checked;$('videoKey').value=native.getVideoKey();
 $('videoToggle').addEventListener('change',e=>{native.setVideoEnabled(e.target.checked);$('videoSetup').hidden=!e.target.checked;});
 $('saveKey').addEventListener('click',()=>{native.setVideoKey($('videoKey').value);$('keyNote').textContent=$('videoKey').value.trim()?'Saved. Open full screen lyrics to try it.':'Key removed.';});
 $('lockToggle').checked=native.getLockEnabled();
 const lockState=()=>{$('lockStatus').textContent=native.getLockStatus();$('lockAwakeRow').hidden=!$('lockToggle').checked;};
 $('lockAwake').checked=native.getLockAwake();$('lockAwake').addEventListener('change',e=>native.setLockAwake(e.target.checked));
 $('lockStatus').addEventListener('click',e=>{if($('lockToggle').checked){e.preventDefault();native.allowLockScreen();}});
 $('lockToggle').addEventListener('change',e=>{native.setLockEnabled(e.target.checked);if(e.target.checked&&!native.hasAccess())native.openNotificationAccess();setTimeout(lockState,200);});
 lockState();setInterval(lockState,1000);
}

// Ask for the permission when the switch is turned on, not before.
$('beatFlash').addEventListener('change',e=>{if(e.target.checked){$('glow').checked=true;applySettings();native?.askToHear();}syncBeat();});
$('glow').addEventListener('change',syncBeat);

$('addFolder').addEventListener('click',()=>native?.addFolder());
// Launcher icon picker.
function renderIcons(){
 const now=native?.getAppIcon?.()||'classic';
 document.querySelectorAll('#appIcons button').forEach(b=>{const on=b.dataset.icon===now;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
}
$('appIcons').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!native)return;native.setAppIcon(b.dataset.icon);setTimeout(renderIcons,400);});
renderIcons();

document.querySelectorAll('[data-social]').forEach(b=>b.addEventListener('click',()=>native?.openSocial(b.dataset.social)));

// Windows desktop media-session integration
(function startWindowsMediaTracking() {
  const windowsMedia = window.soundSyncWindows;
  if (!windowsMedia) return;

  let lastTrackKey = "";

  async function updateWindowsTrack(sessions) {
    const session = sessions?.find(s =>
      s.media?.title && s.playback?.playbackStatus === 4
    ) || sessions?.find(s => s.media?.title);

    if (!session) return;

    const media = session.media;
    const key = media.title + "\n" + (media.artist || "");

    const trackData = {
      title: media.title,
      artist: media.artist || "",
      album: media.albumTitle || "",
      duration: (session.timeline?.duration || 0) * 1000,
      position: (session.timeline?.position || 0) * 1000,
      speed: 1,
      playing: session.playback?.playbackStatus === 4
    };

    playback = {
      position: trackData.position,
      speed: trackData.speed,
      playing: trackData.playing,
      sampledAt: Date.now()
    };

    if (key !== lastTrackKey) {
      lastTrackKey = key;
      currentKey = key;
      currentLines = [];
      lookup++;
      $('songTitle').textContent = trackData.title;
      $('artist').textContent = trackData.artist || 'Unknown artist';
      $('album').textContent = trackData.album;
      $('player').hidden = false;
      $('nowStatus').hidden = true;

      const thumbnail = media.thumbnail;
      if (thumbnail) {
        showCover('data:image/bmp;base64,' + thumbnail);
      }

      loadLyrics(trackData);
    }

    showPlaying(trackData.playing);
    updateActiveLine();
  }

  windowsMedia.getMediaSessions().then(updateWindowsTrack);

  windowsMedia.onMediaSessionsChanged(updateWindowsTrack);

  setInterval(async () => {
    try {
      const sessions = await windowsMedia.getMediaSessions();
      updateWindowsTrack(sessions);
    } catch (error) {
      console.error("Windows media tracking:", error);
    }
  }, 1000);
})();
