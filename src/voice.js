export function clipForCall(call, phase) {
  if (phase !== 'intro' && phase !== 'signoff') return null;
  if (call?.type === 'delivery') return `${phase}_delivery`;
  const district = call?.bay?.id;
  if (district !== 'motel' && district !== 'works') return null;
  if (call.type !== 'escape' && call.type !== 'sabotage') return null;
  return `${phase}_${call.type}_${district}`;
}

export function clipForEvent({ type, caption = '' }) {
  switch (type) {
    case 'heat': return caption.startsWith('Ratings gate') ? 'cue_gate' : 'cue_heat';
    case 'replay': return caption.includes('Tuner diverted') ? 'cue_replay_tuner' : 'cue_replay';
    case 'cool': return caption.includes('COLD') ? 'cue_cold' : 'cue_cool';
    case 'squawk': return 'cue_squawk';
    case 'bust': return 'cue_bust';
    case 'timeout': return 'cue_timeout';
    default: return null;
  }
}

export function resultClip(grade) {
  if (typeof grade !== 'string') return null;
  const name = grade.toLowerCase();
  return ['gold', 'silver', 'bronze'].includes(name) ? `results_${name}` : null;
}

export function speakerProfile(speaker) {
  if (speaker === 'Tuner') {
    return {
      makeup: 1.85,
      stages: [
        { type: 'highpass', frequency: 450, Q: 0.7 },
        { type: 'bandpass', frequency: 1450, Q: 1.35 },
      ],
    };
  }
  if (speaker === 'Dot' || speaker === 'Val' || speaker === 'June') {
    return {
      makeup: 1.55,
      stages: [
        { type: 'highpass', frequency: 320, Q: 0.7 },
        { type: 'bandpass', frequency: 1550, Q: 0.85 },
      ],
    };
  }
  if (speaker === 'Pelican') {
    return {
      makeup: 1.15,
      stages: [
        { type: 'highpass', frequency: 280, Q: 0.7 },
        { type: 'peaking', frequency: 1900, gain: 4.0, Q: 1.0 },
      ],
    };
  }
  return {
    makeup: 1.0,
    stages: [
      { type: 'lowshelf', frequency: 220, gain: 2.5 },
      { type: 'lowpass', frequency: 9500, Q: 0.7 },
    ],
  };
}

export function makeVoice({ onDuck, getContext, radioEq = true } = {}) {
  let ready;
  let clips;
  let current;
  let bed;
  let bedId = 'sfx_night_radio_bed';
  let bedBaseVolume = 0.12;
  let bedWanted = false;
  let ducked = false;
  let enabled = false;
  let muted = false;

  function syncBed() {
    const shouldPlay = bedWanted && enabled && !muted && !globalThis.document?.hidden;
    if (!shouldPlay) {
      try { bed?.pause(); } catch {}
      return;
    }
    try {
      if (!bed) {
        const url = new URL(`assets/voice/${bedId}.mp3`, location.href).href;
        bed = new Audio(url);
        bed.loop = true;
      }
      bed.volume = ducked ? Math.min(0.05, bedBaseVolume) : bedBaseVolume;
      bed.play().catch(() => {});
    } catch {}
  }

  function setDucked(active) {
    ducked = Boolean(active);
    try { onDuck?.(ducked); } catch {}
    if (bed) syncBed();
  }

  function attachRadioEq(audio, speaker) {
    if (!radioEq) return false;
    const ctx = getContext?.();
    if (!ctx || typeof ctx.createMediaElementSource !== 'function') return false;
    if (!String(location?.href || '').startsWith('http')) return false;
    const profile = speakerProfile(speaker);
    const source = ctx.createMediaElementSource(audio);
    let node = source;
    for (const stage of profile.stages) {
      const filter = ctx.createBiquadFilter();
      filter.type = stage.type;
      filter.frequency.value = stage.frequency;
      if (stage.Q !== undefined && filter.Q) filter.Q.value = stage.Q;
      if (stage.gain !== undefined && filter.gain) filter.gain.value = stage.gain;
      node.connect(filter);
      node = filter;
    }
    if (typeof ctx.createGain === 'function' && profile.makeup !== 1) {
      const makeup = ctx.createGain();
      makeup.gain.value = profile.makeup;
      node.connect(makeup);
      node = makeup;
    }
    node.connect(ctx.destination);
    return true;
  }

  async function load() {
    try {
      const url = new URL('assets/voice/manifest.json', location.href);
      const response = await fetch(url);
      if (!response.ok) return;
      const manifest = await response.json();
      if (manifest.version !== 1) return;
      const files = new Map();
      for (const [id, clip] of Object.entries(manifest.clips)) {
        if (!/^\w+$/.test(id) || clip.file !== `${id}.mp3`) return;
        if (typeof clip.speaker !== 'string' || !clip.speaker.trim()) return;
        if (typeof clip.text !== 'string' || !clip.text.trim()) return;
        files.set(id, {
          url: new URL(clip.file, url).href,
          speaker: clip.speaker.trim(),
        });
      }
      if (files.size) clips = files;
    } catch {
      // Voice assets are optional, including when the page goes offline.
    }
  }

  function stop() {
    const audio = current?.audio;
    current = null;
    setDucked(false);
    try { audio?.pause(); } catch {}
  }

  function finish(line) {
    if (current !== line) return;
    current = null;
    if (line.next) say(line.next);
    else setDucked(false);
  }

  async function play(line) {
    try {
      if (!enabled || muted || document.hidden) return;
      if (!line.eqChecked) {
        line.eqChecked = true;
        try { line.eqRouted = attachRadioEq(line.audio, line.speaker); } catch {}
      }
      setDucked(true);
      await line.audio.play();
    } catch (error) {
      // Pausing can reject an in-flight play(). Keep the line for resume.
      if (enabled && error?.name !== 'AbortError') finish(line);
      else setDucked(false);
    }
  }

  async function say(id, { after } = {}) {
    if (!ready || !enabled || muted || globalThis.document?.hidden || !id) return;
    if (clips && !clips.has(id)) return;
    // The opening ident and inbound warning share a frame with a caller intro.
    if (after && current?.id === after) {
      current.next = id;
      return;
    }
    stop();
    const line = { id };
    current = line;
    await ready;
    if (current !== line) return;
    try {
      if (!clips?.has(id) || document.hidden) return finish(line);
      const entry = clips.get(id);
      const audio = new Audio(entry.url);
      line.audio = audio;
      line.speaker = entry.speaker;
      audio.volume = 0.9;
      audio.onended = audio.onerror = () => finish(line);
      play(line);
    } catch {
      finish(line);
    }
  }

  function playSfx(id, { volume = 0.42 } = {}) {
    if (!enabled || muted || globalThis.document?.hidden || !/^\w+$/.test(id || '')) return;
    try {
      const url = new URL(`assets/voice/${id}.mp3`, location.href).href;
      const fx = new Audio(url);
      fx.volume = volume;
      fx.play().catch(() => {});
    } catch {}
  }

  function setBed(active, { id = 'sfx_night_radio_bed', volume = 0.12 } = {}) {
    bedWanted = Boolean(active);
    if (id && /^\w+$/.test(id)) bedId = id;
    bedBaseVolume = volume;
    syncBed();
  }

  return {
    unlock() {
      enabled = true;
      ready ??= load();
      syncBed();
      return ready;
    },
    setEnabled(next) {
      if (enabled === next) return;
      enabled = next;
      if (!enabled) setDucked(false);
      syncBed();
      if (!current?.audio) return;
      if (enabled) play(current);
      else {
        try { current.audio.pause(); } catch { stop(); }
      }
    },
    setMuted(next) {
      muted = next;
      if (muted) stop();
      syncBed();
    },
    say,
    playSfx,
    setBed,
    syncBed,
    stop,
    isAvailable: () => !!clips,
  };
}
