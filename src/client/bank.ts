import { clips } from './clips.ts';
import { beds, type Effect } from './foley.ts';

// One decode for the whole game. All sources share the underlying buffer.
export class SoundBank {
  private ac: AudioContext;
  private buffer?: AudioBuffer;
  private active = 0;
  private scene = '';
  private loops: { source: AudioBufferSourceNode; level: GainNode }[] = [];
  private bus: GainNode;

  constructor(ac: AudioContext, bus: GainNode) {
    this.ac = ac;
    this.bus = bus;
  }

  async load(): Promise<void> {
    try {
      this.buffer = await this.ac.decodeAudioData(await this.bytes());
      this.changeScene(this.scene);
    } catch {
      // The live synth stays available while loading and on devices without a decoder.
    }
  }

  // Unpack the embedded copy by hand. A page that hosts the single file may forbid fetching data: links.
  private async bytes(): Promise<ArrayBuffer> {
    const inline = window.RR_ASSETS?.['yard.mp3'];
    if (inline) return Uint8Array.from(atob(inline.split(',')[1]), (c) => c.charCodeAt(0)).buffer;
    const response = await fetch('assets/yard.mp3');
    if (!response.ok) throw new Error(`yard.mp3 ${response.status}`);
    return response.arrayBuffer();
  }

  // Returns the synth level to mix with this sound. While loading use the full synth.
  play(effect: Effect, dst: AudioNode, t: number, gain: number, pan: number, priority: number): number {
    if (!this.buffer) return 1;
    // Leave headroom for gunfire and warnings even during a chain reaction.
    const limit = [16, 24, 36, 40][priority];
    if (this.active >= limit) return priority >= 2 ? 0.7 : 0;
    const spread = priority === 3 ? 1 : 0.95 + Math.random() * 0.1;
    const stereo = this.ac.createStereoPanner();
    stereo.pan.value = pan;
    stereo.connect(dst);
    for (const [clip, volume, rate = 1, delay = 0] of effect.layers) {
      if (this.active >= limit) break;
      const [offset, seconds] = clips[clip];
      const source = this.ac.createBufferSource(), level = this.ac.createGain();
      source.buffer = this.buffer;
      source.playbackRate.value = rate * spread;
      level.gain.value = gain * volume;
      source.connect(level).connect(stereo);
      this.active++;
      source.onended = () => { this.active--; };
      source.start(t + delay, offset);
      source.stop(t + delay + seconds / source.playbackRate.value);
    }
    return effect.synth;
  }

  changeScene(name: string): void {
    if (this.scene === name && (this.loops.length || !name)) return;
    this.scene = name;
    if (!this.buffer) return;
    const t = this.ac.currentTime;
    for (const { source, level } of this.loops) {
      const current = level.gain.value;
      level.gain.cancelScheduledValues(t);
      level.gain.setValueAtTime(current, t);
      level.gain.linearRampToValueAtTime(0, t + 0.45);
      source.stop(t + 0.46);
    }
    this.loops = [];
    for (const [clip, volume, rate = 1] of beds[name] ?? []) {
      const [start, length] = clips[clip];
      const source = this.ac.createBufferSource(), level = this.ac.createGain();
      source.buffer = this.buffer;
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = start + length;
      source.playbackRate.value = rate;
      level.gain.setValueAtTime(0, t);
      level.gain.linearRampToValueAtTime(volume, t + 0.65);
      source.connect(level).connect(this.bus);
      source.start(t, start);
      this.loops.push({ source, level });
    }
  }
}
