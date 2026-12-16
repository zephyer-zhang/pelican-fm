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

export function makeVoice() {
  let ready;
  let clips;
  let current;
  let enabled = false;
  let muted = false;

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
        files.set(id, new URL(clip.file, url).href);
      }
      if (files.size) clips = files;
    } catch {
      // Voice assets are optional, including when the page goes offline.
    }
  }

  function stop() {
    const audio = current?.audio;
    current = null;
    try { audio?.pause(); } catch {}
  }

  function finish(line) {
    if (current !== line) return;
    current = null;
    if (line.next) say(line.next);
  }

  async function play(line) {
    try {
      if (!enabled || muted || document.hidden) return;
      await line.audio.play();
    } catch (error) {
      // Pausing can reject an in-flight play(). Keep the line for resume.
      if (enabled && error?.name !== 'AbortError') finish(line);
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
      const audio = new Audio(clips.get(id));
      line.audio = audio;
      audio.volume = 0.9;
      audio.onended = audio.onerror = () => finish(line);
      play(line);
    } catch {
      finish(line);
    }
  }

  return {
    unlock() {
      enabled = true;
      ready ??= load();
      return ready;
    },
    setEnabled(next) {
      if (enabled === next) return;
      enabled = next;
      if (!current?.audio) return;
      if (enabled) play(current);
      else {
        try { current.audio.pause(); } catch { stop(); }
      }
    },
    setMuted(next) {
      muted = next;
      if (muted) stop();
    },
    say,
    stop,
    isAvailable: () => !!clips,
  };
}
