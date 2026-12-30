import type { State } from '../sim/state.ts';
import { SCENES } from '../content/story.ts';

// Only built-in English voices can opt in. Cutscenes always retain their captions and timing.
let last = '';
export function narrate(s: State, volume: number) {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
  const cue = volume > 0 && s.phase === 'cut' ? s.cutId + '/' + s.cutLine : '';
  if (cue === last) return;
  if (last) speechSynthesis.cancel();
  last = cue;
  if (!cue) return;
  const line = SCENES[s.cutId]?.lines[s.cutLine];
  if (!line) return;
  const voices = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith('en'));
  if (!voices.length) {
    // Voices can arrive shortly after the page loads.
    if (s.cutT < 45) last = '';
    return;
  }
  const read = new SpeechSynthesisUtterance(line.t);
  read.voice = voices[(line.w.charCodeAt(0) || 0) % voices.length];
  read.volume = volume;
  read.rate = 1.08;
  speechSynthesis.speak(read);
}
