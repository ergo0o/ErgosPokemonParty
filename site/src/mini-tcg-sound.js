// Small procedural, non-musical card sounds. No downloads, including offline.
export const miniSoundKey = 'ergo-tcg-sound-v1';
let enabled = true, context, master, buffers, nextAt = 0;
export function miniSoundEnabled() {
  try { const saved = globalThis.localStorage?.getItem(miniSoundKey); if (saved != null) enabled = saved !== 'off'; } catch {}
  return enabled;
}
export function setMiniSoundEnabled(value) {
  enabled = Boolean(value);
  try { globalThis.localStorage?.setItem(miniSoundKey, enabled ? 'on' : 'off'); } catch {}
  syncMiniSoundVolume();
  if (enabled) unlockMiniSound();
}
export function syncMiniSoundVolume() {
  if (master) master.gain.value = miniSoundEnabled() ? .35 : 0;
}

// Browser policies require a real interaction before audio can be started.
function unlockMiniSound() {
  if (!miniSoundEnabled() || globalThis.document?.hidden) return;
  try {
    if (!context) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      master = context.createGain();
      master.gain.value = .35;
      master.connect(context.destination);
      buffers = new Map();
    }
    if (context.state === 'suspended' || context.state === 'interrupted') context.resume().catch(() => {});
  } catch {} // Sound must never interfere with gameplay.
}
for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
  globalThis.window?.addEventListener(event, unlockMiniSound, {passive:true, capture:true});
}
globalThis.window?.addEventListener('storage', event => {
  if (event.key === miniSoundKey || event.key === null) syncMiniSoundVolume();
});

export function miniSoundCue(event) {
  switch (event.kind) {
    case 'shuffleDeck': case 'shuffleHand': return 'shuffle';
    case 'draw': return event.count ? 'draw' : null;
    case 'prize': return 'draw';
    case 'cardPlaced': case 'evolve': case 'attach': case 'energyAttach': return 'place';
    default: return null;
  }
}

// Filtered noise and rapidly decaying transients resemble paper and table taps.
// Each sample is deterministic and cached; no oscillator/music or external assets.
function makeBuffer(kind) {
  const rate = context.sampleRate;
  const duration = { shuffle:.31, draw:.115, place:.085, attack:.19, click:.055, confirm:.105 }[kind];
  const buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
  const data = buffer.getChannelData(0);
  let low = 0, before = 0, seed = 5831;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    low += .15 * (white - low);
    const paper = low - before * .77;
    before = low;
    const fade = Math.min(1,t/.006) * Math.min(1,(duration-t)/.014);
    let value = 0;
    if (kind === 'shuffle') {
      for (const offset of [0,.065,.135,.205]) {
        const d = t-offset;
        if (d >= 0) value += 1.3 * paper * Math.min(1,d/.009) * Math.exp(-d/.032);
      }
    } else if (kind === 'draw') {
      value = 1.8 * paper * Math.sin(Math.PI*t/duration) + .10*low*Math.exp(-t/.045);
    } else if (kind === 'place') {
      value = (1.25*low + .26*Math.sin(2*Math.PI*170*t)) * Math.exp(-t/.019);
    } else if (kind === 'click' || kind === 'confirm') {
      const freq = kind==='confirm' ? 470 : 620;
      value = (.25*Math.sin(2*Math.PI*(freq*t+1400*t*t)) + .19*paper) * Math.exp(-t/.024);
    } else {
      value = (.62*low + .35*Math.sin(2*Math.PI*(105*t-95*t*t))) * Math.exp(-t/.048) + .75*paper*Math.exp(-t/.021);
    }
    data[i] = Math.max(-.75,Math.min(.75,value*fade));
  }
  return buffer;
}
export function playMiniSound(kind, signal) {
  if (!kind || signal?.aborted || !miniSoundEnabled() || globalThis.document?.hidden || context?.state !== 'running') return;
  try {
    if (!buffers.has(kind)) buffers.set(kind,makeBuffer(kind));
    const source = context.createBufferSource();
    source.buffer = buffers.get(kind);
    source.connect(master);
    const now = context.currentTime;
    // Avoid stacking a long queue on consecutive instant actions in calm mode.
    const start = Math.max(now,Math.min(nextAt,now+.12));
    nextAt = start + Math.min(source.buffer.duration*.55,.085);
    const cancel = () => { try { source.stop(); } catch {} };
    source.onended = () => { signal?.removeEventListener('abort',cancel); source.disconnect(); };
    signal?.addEventListener('abort',cancel,{once:true});
    source.start(start);
  } catch {}
}

// Only trusted, enabled controls produce a UI cue. Event delegation survives
// board/dialog rerenders and works for both touch and keyboard activation.
export function miniButtonCue(button) {
  if (!button || button.disabled || button.getAttribute('aria-disabled')==='true' ||
      button.closest('[hidden],[inert]') || button.matches('[data-sound-toggle]')) return null;
  if (button.matches('[data-side],[data-first],[data-mini-coin],[data-mini-first],[data-draft-confirm]') ||
      /^(zug beenden|bestätigen|partie starten|ich beginne|computer beginnt|gegner beginnt)$/i.test(button.textContent.trim())) return 'confirm';
  return 'click';
}
globalThis.document?.addEventListener('click',event=>{
  if(!event.isTrusted)return;
  const button=event.target?.closest?.('button,summary');
  if(!button || !(button.closest('.miniBoard,.miniPlaySetup') ||
      (button.closest('#modal,.miniReadDialog') && document.querySelector('.miniBoard'))))return;
  // Card artwork uses the separate placement/draw sounds; no layered click.
  if(button.matches('.miniHandCard,.miniCardFace,.miniPoolEligible') || button.querySelector('img'))return;
  const cue=miniButtonCue(button);
  if(cue){unlockMiniSound();playMiniSound(cue);}
},true);
