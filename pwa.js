/* SoundSync PWA bridge: browser-local playback for iPhone, iPad and desktop. */
(()=>{
  const $ = id => document.getElementById(id);
  const audio = document.createElement('audio');
  audio.id = 'ssAudio'; audio.preload = 'metadata'; audio.playsInline = true;
  audio.style.cssText = 'display:block;width:100%;height:42px;margin-top:16px;accent-color:var(--accent)';
  const songPane = document.querySelector('.song-pane');
  songPane?.append(audio);
  const picker = $('audioFiles');
  let files = [], current = -1, objectUrl = '', trackInfo = null;
  const supported = !!audio.canPlayType;

  function parseName(file){
    const base=file.name.replace(/\.[^.]+$/,'');
    const parts=base.split(' - ');
    return parts.length>1?{artist:parts.shift().trim(),title:parts.join(' - ').trim()}:{artist:'',title:base.trim()};
  }
  function updateMediaSession(){
    if(!('mediaSession' in navigator)||!trackInfo)return;
    try{
      navigator.mediaSession.metadata=new MediaMetadata({title:trackInfo.title,artist:trackInfo.artist||'Unknown artist',album:trackInfo.album||'SoundSync',artwork:trackInfo.cover?[{src:trackInfo.cover,sizes:'512x512',type:'image/jpeg'}]:[]});
      navigator.mediaSession.playbackState=audio.paused?'paused':'playing';
      navigator.mediaSession.setActionHandler('play',()=>audio.play());
      navigator.mediaSession.setActionHandler('pause',()=>audio.pause());
      navigator.mediaSession.setActionHandler('previoustrack',previous);
      navigator.mediaSession.setActionHandler('nexttrack',next);
      navigator.mediaSession.setActionHandler('seekto',d=>{if(Number.isFinite(d.seekTime))audio.currentTime=d.seekTime;});
    }catch(e){}
  }
  async function findCover(info){
    try{
      const term=encodeURIComponent([info.title,info.artist].filter(Boolean).join(' '));
      const r=await fetch('https://itunes.apple.com/search?term='+term+'&entity=song&limit=1');
      const j=await r.json(); const item=j.results?.[0];
      if(item?.artworkUrl100){info.cover=item.artworkUrl100.replace('100x100bb','600x600bb');$('album').textContent=item.collectionName||'';showCover(info.cover);updateMediaSession();}
    }catch(e){}
  }
  function paintTrack(){
    const file=files[current]; if(!file)return;
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    objectUrl=URL.createObjectURL(file); audio.src=objectUrl;
    const meta=parseName(file); trackInfo={...meta,album:'',duration:0,cover:''};
    $('songTitle').textContent=meta.title;$('artist').textContent=meta.artist||'Unknown artist';$('album').textContent='';
    showCover('');$('player').hidden=false;$('nowStatus').hidden=true;$('browserModeNote').hidden=true;
    playback={position:0,speed:1,playing:false,sampledAt:Date.now()};
    currentKey=meta.title+'\n'+meta.artist;loadLyrics({title:meta.title,artist:meta.artist,duration:0});
    showPlaying(false); updateMediaSession(); findCover(trackInfo);
    audio.play().then(()=>{}).catch(()=>{ $('libraryMessage').textContent='Tap Play to start this track.'; });
    renderTrackList();
  }
  function renderTrackList(){
    const box=$('tracks'); if(!box)return;
    box.hidden=!files.length;
    box.innerHTML=files.map((f,i)=>`<div class="item"><span class="text"><b>${escapeHtml(parseName(f).title)}</b><small>${escapeHtml(parseName(f).artist||f.name)}</small></span><button class="small" data-play-file="${i}" type="button">${i===current&&!audio.paused?'Playing':'Play'}</button></div>`).join('');
  }
  function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function previous(){if(!files.length)return;current=(current-1+files.length)%files.length;paintTrack();}
  function next(){if(!files.length)return;current=(current+1)%files.length;paintTrack();}
  picker?.addEventListener('change',()=>{
    const incoming=[...(picker.files||[])].filter(f=>f.type.startsWith('audio/')||/\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(f.name));
    if(!incoming.length){$('libraryMessage').textContent='No supported audio files selected.';return;}
    files.push(...incoming);$('libraryMessage').textContent=`Added ${incoming.length} audio file${incoming.length===1?'':'s'}.`;
    if(current<0){current=0;paintTrack();}renderTrackList();picker.value='';
  });
  $('addFiles')?.addEventListener('click',()=>picker?.click());
  $('chooseMusicHome')?.addEventListener('click',()=>{showTab('library');picker?.click();});
  $('addFolder')?.addEventListener('click',()=>{$('libraryMessage').textContent='iPhone Safari does not provide folder access. Use “Add local files” and select multiple tracks.';});
  $('tracks')?.addEventListener('click',e=>{const b=e.target.closest('[data-play-file]');if(!b)return;current=+b.dataset.playFile;paintTrack();});
  document.querySelectorAll('[data-control]').forEach(b=>b.addEventListener('click',()=>{
    const action=b.dataset.control;
    if(action==='toggle'){if(audio.paused)audio.play().catch(()=>{});else audio.pause();}
    if(action==='next')next();if(action==='previous')previous();
  }));
  audio.addEventListener('play',()=>{playback.playing=true;playback.position=audio.currentTime*1000;playback.sampledAt=Date.now();showPlaying(true);updateMediaSession();renderTrackList();});
  audio.addEventListener('pause',()=>{playback.position=audio.currentTime*1000;playback.playing=false;playback.sampledAt=Date.now();showPlaying(false);updateMediaSession();renderTrackList();});
  audio.addEventListener('timeupdate',()=>{playback={position:audio.currentTime*1000,speed:audio.playbackRate,playing:!audio.paused,sampledAt:Date.now()};updateActiveLine();});
  audio.addEventListener('loadedmetadata',()=>{if(trackInfo){trackInfo.duration=audio.duration;loadLyrics({title:trackInfo.title,artist:trackInfo.artist,duration:audio.duration*1000});}});
  audio.addEventListener('ended',next);
  audio.addEventListener('ratechange',()=>{playback.speed=audio.playbackRate;});
  // The browser cannot observe playback in other apps; make that limitation explicit.
  $('nowStatus').textContent='Choose music files in Library to play them inside SoundSync.';
  $('permissionCard').hidden=true;
  const access=$('accessState'); if(access){access.textContent='Browser mode';access.dataset.state='on';}
  // Settings that require Android notification access or native system audio are unavailable in Safari.
  const unsupported={discordToggle:'Discord rich presence requires a companion service.',discordCover:'Discord cover sync is unavailable in browser mode.',discordTime:'Discord time sync is unavailable in browser mode.',eqToggle:'iOS Safari does not expose a system-wide equalizer.',eqWhole:'System-wide audio processing is not available to web apps.',lockToggle:'A custom lock-screen lyrics overlay is not supported by iOS web apps.',videoToggle:'Background video sync needs a native media integration.',beatFlash:'Safari cannot listen to other apps for beat detection.'};
  for(const [id,msg] of Object.entries(unsupported)){const el=$(id);if(el){el.disabled=true;el.checked=false;el.title=msg;const small=el.closest('.item')?.querySelector('small');if(small)small.textContent=msg;}}
  document.querySelectorAll('.app-row').forEach(row=>{
    const app=row.dataset.app; const open=row.querySelector('.open'), link=row.querySelector('.link'), small=row.querySelector('small');
    const urls={spotify:'https://open.spotify.com/',soundcloud:'https://soundcloud.com/',apple:'https://music.apple.com/'};
    if(small)small.textContent='Opens the service; playback inside SoundSync is not automatic.';
    if(open){open.textContent='Open';open.addEventListener('click',()=>window.open(urls[app],'_blank','noopener'));}
    if(link){link.textContent='Web';link.addEventListener('click',()=>window.open(urls[app],'_blank','noopener'));}
  });
  document.querySelectorAll('.grant').forEach(b=>{b.disabled=true;b.textContent='Not available in Safari';});
  document.querySelectorAll('[data-social]').forEach(b=>b.addEventListener('click',()=>{const u=b.dataset.social==='discord'?'https://discord.com/':'https://instagram.com/';window.open(u,'_blank','noopener');}));
  if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();
