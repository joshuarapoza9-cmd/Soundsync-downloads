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
    const now = Date.now();
    const reported = (session.timeline?.position || 0) * 1000;
    const playing = session.playback?.playbackStatus === 4;

    const trackData = {
      title: media.title,
      artist: media.artist || "",
      album: media.albumTitle || "",
      duration: (session.timeline?.duration || 0) * 1000,
      position: reported,
      speed: 1,
      playing
    };

    if (key !== lastTrackKey) {
      lastTrackKey = key;

      playback = {
        position: reported,
        speed: 1,
        playing,
        sampledAt: now
      };

      currentKey = key;
      currentLines = [];
      lookup++;

      $("songTitle").textContent = trackData.title;
      $("artist").textContent = trackData.artist || "Unknown artist";
      $("album").textContent = trackData.album;
      $("player").hidden = false;
      $("nowStatus").hidden = true;

      if (media.thumbnail) {
        showCover("data:image/bmp;base64," + media.thumbnail);
      }

      loadLyrics(trackData);
    } else {
      let estimated = playback.position;

      if (playback.playing) {
        estimated += (now - playback.sampledAt) * (playback.speed || 1);
      }

      const statusChanged = playback.playing !== playing;
      const drift = reported - estimated;

      if (statusChanged || Math.abs(drift) > 1800) {
        estimated = reported;
      }

      playback = {
        position: estimated,
        speed: 1,
        playing,
        sampledAt: now
      };
    }

    showPlaying(playing);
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
