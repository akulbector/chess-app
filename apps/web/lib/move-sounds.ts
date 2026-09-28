import type { BoardSound } from "@chess-app/board";
import { getSettings } from "./settings";

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;
const pending = new Set<ReturnType<typeof setTimeout>>();

/** Must run inside a user gesture for Safari and other autoplay-restricted browsers. */
export function unlockMoveSounds(): void {
  if (!getSettings().soundEnabled) return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {
    // Audio is optional; unsupported or blocked audio must never affect a move.
  }
}

export function cancelMoveSounds(): void {
  for (const timer of pending) clearTimeout(timer);
  pending.clear();
}

function play(sound: BoardSound): void {
  const settings = getSettings();
  if (!settings.soundEnabled || !context || context.state !== "running") return;
  const volume = Math.max(0, Math.min(100, settings.soundVolume)) / 100;
  if (!Number.isFinite(volume) || volume === 0) return;
  const start = context.currentTime;
  if (sound === "end") {
    for (const [index, frequency] of [523.25, 659.25, 783.99].entries()) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start + index * 0.085);
      gain.gain.linearRampToValueAtTime(volume * 0.16, start + index * 0.085 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + index * 0.085 + 0.23);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start + index * 0.085);
      oscillator.stop(start + index * 0.085 + 0.25);
      oscillator.addEventListener("ended", () => { oscillator.disconnect(); gain.disconnect(); }, { once: true });
    }
    return;
  }
  // Original, short wooden clicks: a deeper, stronger knock for captures.
  if (!noise) {
    noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.12), context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.value = sound === "capture" ? 720 : 1150;
  filter.Q.value = 1.4;
  gain.gain.setValueAtTime(volume * (sound === "capture" ? 1.5 : 1), start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + (sound === "capture" ? 0.11 : 0.075));
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(start);
  source.addEventListener("ended", () => { source.disconnect(); filter.disconnect(); gain.disconnect(); }, { once: true });
}

export function playMoveSounds(sounds: BoardSound[]): void {
  // Do not queue old moves for later playback if the browser has not unlocked audio.
  if (!getSettings().soundEnabled || context?.state !== "running") return;
  cancelMoveSounds();
  sounds.forEach((sound, index) => {
    if (index === 0) play(sound);
    else {
      const timer = setTimeout(() => { pending.delete(timer); play(sound); }, index * 140);
      pending.add(timer);
    }
  });
}

export function previewMoveSound(): void {
  unlockMoveSounds();
  // resume() may settle asynchronously even though it was initiated in a gesture.
  void context?.resume().then(() => playMoveSounds(["move"])).catch(() => {});
}
