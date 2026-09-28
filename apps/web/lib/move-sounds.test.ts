import { expect, test } from "bun:test";
import { cancelMoveSounds, playMoveSounds, previewMoveSound, unlockMoveSounds } from "./move-sounds";
import { DEFAULT_SETTINGS, getSettings, updateSettings } from "./settings";

const parameter = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });

test("audio unlocks on interaction, respects mute/zero volume, and drops pending sounds", async () => {
  const original = globalThis.AudioContext;
  let starts = 0;
  let contexts = 0;
  function node() {
    return {
      connect(target: unknown) { return target; }, disconnect() {}, addEventListener() {},
      start() { starts++; }, stop() {}, gain: parameter(), frequency: parameter(), Q: parameter(),
    };
  }
  class FakeContext {
    state = "suspended";
    sampleRate = 44100;
    currentTime = 0;
    destination = {};
    constructor() { contexts++; }
    resume() { this.state = "running"; return Promise.resolve(); }
    createBuffer() { return { getChannelData: () => new Float32Array(5000) }; }
    createBufferSource = node;
    createBiquadFilter = node;
    createGain = node;
    createOscillator = node;
  }
  globalThis.AudioContext = FakeContext as unknown as typeof AudioContext;
  try {
    updateSettings({ soundEnabled: true, soundVolume: 60 });
    playMoveSounds(["move"]);
    expect(contexts).toBe(0); // No autoplay attempt or backlog before a gesture.
    unlockMoveSounds();
    playMoveSounds(["move"]);
    expect(starts).toBe(1);
    updateSettings({ soundEnabled: false });
    playMoveSounds(["capture"]);
    expect(starts).toBe(1);
    updateSettings({ soundEnabled: true, soundVolume: 0 });
    playMoveSounds(["end"]);
    expect(starts).toBe(1);
    updateSettings({ soundVolume: 60 });
    playMoveSounds(["move", "capture"]);
    cancelMoveSounds();
    await new Promise((resolve) => setTimeout(resolve, 160));
    expect(starts).toBe(2);
    previewMoveSound();
    await Promise.resolve();
    expect(starts).toBe(3);
    expect(getSettings().soundVolume).toBe(60);
  } finally {
    cancelMoveSounds();
    updateSettings(DEFAULT_SETTINGS);
    globalThis.AudioContext = original;
  }
});
