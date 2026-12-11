// Classic orchestral Christmas soundtrack (CC BY 3.0) via HTML5 <audio>.
// Zero bytes loaded on initial page startup (`preload="none"`): streams on demand
// when the visitor enters Christmas Mode and loops smoothly. Supports custom `tracks`.

const DEFAULT_TRACKS = [
  {
    title: 'We Wish You a Merry Christmas',
    artist: 'Kevin MacLeod',
    src: new URL('./audio/we-wish-you-a-merry-christmas.m4a', import.meta.url).href,
  },
];

function resolveTracks(custom) {
  if (!Array.isArray(custom) || !custom.length) return DEFAULT_TRACKS;
  const list = [];
  for (const item of custom) {
    if (typeof item === 'string' && item.trim()) {
      list.push({ title: item.split('/').pop() || 'Christmas', artist: '', src: item.trim() });
    } else if (item && typeof item === 'object' && typeof item.src === 'string' && item.src.trim()) {
      list.push({ title: item.title || 'Christmas', artist: item.artist || '', src: item.src.trim() });
    }
  }
  return list.length ? list : DEFAULT_TRACKS;
}

export function createChristmasAudio({ sound, signal, options = {} } = {}) {
  const tracks = resolveTracks(options.tracks);
  const targetVol = Math.max(0.05, Math.min(1, Number(options.volume) || 0.44));
  const rateRaw = Number(options.playbackRate);
  const playbackRate = Number.isFinite(rateRaw) ? Math.max(0.5, Math.min(1.5, rateRaw)) : 0.95;

  let player = null;
  let trackIndex = 0;
  let playing = false;
  let volume = 0;
  let hiddenPaused = false;
  let disposed = false;

  // Lightweight optional WebAudio noise buffer solely for soft snow-poof Foley on snowball throw/hit
  let sfxCtx = null;
  let noiseBuf = null;

  function applyRate(el) {
    el.defaultPlaybackRate = playbackRate;
    el.playbackRate = playbackRate;
    if ('preservesPitch' in el) el.preservesPitch = true;
    if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = true;
    if ('mozPreservesPitch' in el) el.mozPreservesPitch = true;
  }

  function ensurePlayer() {
    if (disposed) return null;
    if (player) return player;
    player = new Audio();
    player.preload = 'none';
    player.loop = tracks.length === 1;
    player.volume = 0;
    applyRate(player);
    player.addEventListener('ended', () => {
      if (disposed || !playing || tracks.length <= 1) return;
      trackIndex = (trackIndex + 1) % tracks.length;
      loadAndPlay(true);
    }, signal ? { signal } : undefined);
    player.addEventListener('error', () => {
      if (disposed || !playing || tracks.length <= 1) return;
      trackIndex = (trackIndex + 1) % tracks.length;
      loadAndPlay(false);
    }, signal ? { signal } : undefined);
    return player;
  }

  function loadAndPlay(resetFade = false) {
    const el = ensurePlayer();
    if (!el) return;
    const tr = tracks[trackIndex];
    if (!tr) return;
    if (el.dataset.src !== tr.src) {
      el.dataset.src = tr.src;
      el.src = tr.src;
    }
    applyRate(el);
    if (resetFade) {
      volume = 0;
      el.volume = 0;
    }
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Browser autoplay gate: stay ready until a direct user gesture toggles music
      });
    }
  }

  function tryAutoPlay(onSuccess, onBlocked) {
    if (disposed) return;
    const el = ensurePlayer();
    if (!el) return;
    const tr = tracks[trackIndex];
    if (!tr) return;
    if (el.dataset.src !== tr.src) {
      el.dataset.src = tr.src;
      el.src = tr.src;
    }
    applyRate(el);
    volume = 0;
    el.volume = 0;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (disposed) return;
        playing = true;
        hiddenPaused = false;
        onSuccess?.();
      }).catch(() => {
        playing = false;
        onBlocked?.();
      });
    } else {
      playing = true;
      hiddenPaused = false;
      onSuccess?.();
    }
  }

  function setPlaying(on) {
    const want = Boolean(on);
    if (want === playing) return playing;
    playing = want;
    hiddenPaused = false;
    if (playing) {
      loadAndPlay(true);
    } else if (player) {
      // Smoothly pause after short ramp or immediately stop
      player.pause();
      volume = 0;
      player.volume = 0;
    }
    return playing;
  }

  function togglePlaying() {
    return setPlaying(!playing);
  }

  function nextTrack() {
    trackIndex = (trackIndex + 1) % tracks.length;
    if (playing) loadAndPlay(true);
    return tracks[trackIndex]?.title || '';
  }

  // Quiet background tab automatically, resume on return
  document.addEventListener('visibilitychange', () => {
    if (!player || disposed) return;
    if (document.hidden) {
      if (playing && !player.paused) {
        hiddenPaused = true;
        player.pause();
      }
    } else if (hiddenPaused && playing) {
      hiddenPaused = false;
      loadAndPlay(false);
    }
  }, signal ? { signal } : undefined);

  // Ultra-subtle natural snow puff solely for tactile snowball throw/landing (no synth tones or click sounds)
  function snowPuff(freq, dur, gainLevel) {
    if (disposed || (!playing && !sound?.on)) return;
    try {
      if (!sfxCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        sfxCtx = new AC();
        const len = Math.floor(sfxCtx.sampleRate * 0.4);
        noiseBuf = sfxCtx.createBuffer(1, len, sfxCtx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.96 * b0 + w * 0.04;
          b1 = 0.88 * b1 + w * 0.12;
          d[i] = (b0 + b1) * 1.4;
        }
      }
      if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
      const now = sfxCtx.currentTime;
      const src = sfxCtx.createBufferSource();
      src.buffer = noiseBuf;
      const filt = sfxCtx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(freq, now);
      filt.frequency.exponentialRampToValueAtTime(Math.max(160, freq * 0.38), now + dur);
      const g = sfxCtx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filt).connect(g).connect(sfxCtx.destination);
      src.start(now, Math.random() * 0.15, dur + 0.02);
    } catch {}
  }

  function playSnowballThrow() {
    snowPuff(920, 0.09, 0.045);
  }

  function playSnowballHit(kind = 'ground') {
    if (kind === 'hoop') {
      snowPuff(1400, 0.14, 0.06);
    } else {
      snowPuff(640, 0.11, 0.055);
    }
  }

  function playSnowStep() {}

  function update(dt) {
    if (player && playing && !hiddenPaused) {
      const step = Math.max(0, Number(dt) || 0);
      const nextVol = Math.max(0, Math.min(targetVol, volume + step * (targetVol / 0.65)));
      if (nextVol !== volume) {
        volume = nextVol;
        player.volume = volume;
      }
    }
  }

  function dispose() {
    disposed = true;
    playing = false;
    if (player) {
      try {
        player.pause();
        player.removeAttribute('src');
        player.load();
      } catch {}
      player = null;
    }
    if (sfxCtx) {
      try { sfxCtx.close(); } catch {}
      sfxCtx = null;
      noiseBuf = null;
    }
  }

  return {
    get playing() { return playing; },
    get trackIndex() { return trackIndex; },
    get trackName() { return tracks[trackIndex]?.title || ''; },
    get tracks() { return tracks; },
    tryAutoPlay,
    setPlaying,
    togglePlaying,
    nextTrack,
    playSnowballThrow,
    playSnowballHit,
    playSnowStep,
    update,
    dispose,
  };
}
