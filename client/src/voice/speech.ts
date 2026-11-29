// Browser voice layer: speaking, listening and a live microphone level.
// Rule: SayBack never reads a language with a voice made for another language. That is what made Tamil
// sound like English numbers. Order of choice: a device voice for the language, then the optional cloud
// voice (Sarvam AI, when the server has a key), then captions only, with a clear notice to the borrower.
import { LANGS } from '../../../shared/strings';
import type { LangCode } from '../../../shared/types';
import { api } from '../api';

/* Minimal typings for the Web Speech API, which TypeScript's DOM library does not include. */
interface SRAlternative { transcript: string; confidence: number }
interface SRResult { isFinal: boolean; 0: SRAlternative; length: number }
interface SREvent { results: ArrayLike<SRResult> }
interface SRErrorEvent { error: string }
export interface SpeechRecognizer {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  start(): void; abort(): void;
}
type SRCtor = new () => SpeechRecognizer;

export const Recognition: SRCtor | undefined =
  typeof window !== 'undefined'
    ? ((window as unknown as { SpeechRecognition?: SRCtor }).SpeechRecognition ||
       (window as unknown as { webkitSpeechRecognition?: SRCtor }).webkitSpeechRecognition)
    : undefined;

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
let cloudVoice = false;
let current: HTMLAudioElement | null = null;

export function setCloudVoice(on: boolean): void { cloudVoice = on; }

/** Resolves once the browser has listed its voices (Chrome loads them late). */
export function loadVoices(): Promise<void> {
  return new Promise((resolve) => {
    if (!canSpeak) return resolve();
    if (window.speechSynthesis.getVoices().length) return resolve();
    const done = () => { window.speechSynthesis.removeEventListener('voiceschanged', done); resolve(); };
    window.speechSynthesis.addEventListener('voiceschanged', done);
    setTimeout(done, 1500);
  });
}

/** The best device voice for a language, or null. Never a voice for a different language. */
export function deviceVoice(lang: LangCode): SpeechSynthesisVoice | null {
  if (!canSpeak) return null;
  const bcp = LANGS[lang].bcp.toLowerCase();
  const base = bcp.slice(0, 2);
  const all = window.speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().split('-')[0] === base);
  if (!all.length) return null;
  const rank = (v: SpeechSynthesisVoice) =>
    (v.lang.replace('_', '-').toLowerCase() === bcp ? 4 : 0) + (/natural|online|neural/i.test(v.name) ? 2 : 0) + (/google/i.test(v.name) ? 1 : 0);
  return [...all].sort((a, b) => rank(b) - rank(a))[0];
}

export type VoiceMode = 'device' | 'cloud' | 'none';
export function voiceMode(lang: LangCode): VoiceMode {
  if (deviceVoice(lang)) return 'device';
  return cloudVoice ? 'cloud' : 'none';
}

export function stopSpeaking(): void {
  if (canSpeak) window.speechSynthesis.cancel();
  if (current) { current.pause(); current.dispatchEvent(new Event('ended')); current = null; }
}

const readingTime = (text: string) => Math.min(9000, Math.max(1800, text.length * 48));

function speakDevice(text: string, voice: SpeechSynthesisVoice): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; clearTimeout(guard); resolve(); } };
    const guard = setTimeout(finish, 12000 + text.length * 70);
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.9;
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
    } catch { finish(); }
  });
}

async function speakCloud(text: string, lang: LangCode): Promise<boolean> {
  try {
    const blob = await api.tts(text, lang);
    const url = URL.createObjectURL(blob);
    await new Promise<void>((resolve) => {
      const audio = new Audio(url);
      current = audio;
      const end = () => { URL.revokeObjectURL(url); if (current === audio) current = null; resolve(); };
      audio.addEventListener('ended', end, { once: true });
      audio.addEventListener('error', end, { once: true });
      audio.play().catch(end);
    });
    return true;
  } catch {
    return false;
  }
}

/** Speaks in the given language. Resolves when finished, or after reading time if no voice exists. */
export async function speak(text: string, lang: LangCode, fast = false): Promise<void> {
  if (fast) return new Promise((r) => setTimeout(r, 15));
  const v = deviceVoice(lang);
  if (v) return speakDevice(text, v);
  if (cloudVoice && await speakCloud(text, lang)) return;
  await new Promise((r) => setTimeout(r, readingTime(text))); // captions only: give time to read
}

/** Live microphone level (0..1), used to animate the voice orb while the borrower speaks. */
export class LevelMeter {
  private stopFn: (() => void) | null = null;

  async start(onLevel: (level: number) => void): Promise<boolean> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      let raf = 0, smooth = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) { const d = (buf[i] - 128) / 128; sum += d * d; }
        smooth = smooth * 0.6 + Math.min(1, Math.sqrt(sum / buf.length) * 5) * 0.4;
        onLevel(smooth);
        raf = requestAnimationFrame(tick);
      };
      tick();
      this.stopFn = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => undefined);
        onLevel(0);
      };
      return true;
    } catch {
      return false;
    }
  }

  stop(): void { this.stopFn?.(); this.stopFn = null; }
}

/** Listens once and resolves with what was said ('' if nothing was heard or listening is not available). */
export function listenOnce(lang: LangCode, onInterim?: (t: string) => void): { done: Promise<string>; stop: () => void } {
  if (!Recognition) return { done: Promise.resolve(''), stop: () => undefined };
  const rec = new Recognition();
  rec.lang = LANGS[lang].bcp; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
  let text = '';
  const done = new Promise<string>((resolve) => {
    rec.onresult = (e) => {
      text = Array.from(e.results).map((r) => r[0].transcript).join(' ');
      onInterim?.(text);
    };
    rec.onerror = () => resolve(text);
    rec.onend = () => resolve(text);
    try { rec.start(); } catch { resolve(''); }
  });
  return { done, stop: () => { try { rec.abort(); } catch { /* already stopped */ } } };
}
