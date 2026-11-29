// Optional cloud voice for Indian languages, for browsers that have no voice in the borrower's language.
// Uses Sarvam AI text-to-speech when SARVAM_API_KEY is set. Without a key the borrower's browser voice
// is used, and if the browser has none, the words are shown on screen instead of being read in a wrong accent.
import type { LangCode } from '../shared/types';

const BCP: Record<LangCode, string> = { hi: 'hi-IN', en: 'en-IN', mr: 'mr-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN' };

export interface CloudVoice {
  enabled: boolean;
  speak(text: string, lang: LangCode): Promise<Buffer>;
}

export function createCloudVoice(env: NodeJS.ProcessEnv, fetchImpl: typeof fetch = fetch): CloudVoice {
  const key = env.SARVAM_API_KEY?.trim();
  const model = env.SARVAM_TTS_MODEL || 'bulbul:v2';
  const cache = new Map<string, Buffer>(); // phrases repeat across borrowers, so keep recent audio
  if (!key) return { enabled: false, speak: () => Promise.reject(new Error('key not set')) };

  return {
    enabled: true,
    async speak(text, lang) {
      const id = `${lang}|${text}`;
      const hit = cache.get(id);
      if (hit) return hit;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10_000);
      try {
        const res = await fetchImpl('https://api.sarvam.ai/text-to-speech', {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', 'api-subscription-key': key },
          body: JSON.stringify({ text, target_language_code: BCP[lang], model }),
        });
        if (!res.ok) throw new Error(`voice service returned ${res.status}`);
        const data = await res.json() as { audios?: string[] };
        if (!data.audios?.length) throw new Error('voice service returned no audio');
        const audio = Buffer.from(data.audios.join(''), 'base64');
        cache.set(id, audio);
        if (cache.size > 400) cache.delete(cache.keys().next().value!);
        return audio;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
