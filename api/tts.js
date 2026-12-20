// Vercel Serverless Proxy for Native Japanese Neural TTS (Microsoft Edge Neural: Nanami / Keita)
if (!globalThis.crypto || !globalThis.crypto.subtle) {
  try {
    globalThis.crypto = require('crypto').webcrypto;
  } catch {}
}

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const VOICES = {
  ja: {
    female: 'ja-JP-NanamiNeural',
    male: 'ja-JP-KeitaNeural'
  },
  vi: {
    female: 'vi-VN-HoaiMyNeural',
    male: 'vi-VN-NamMinhNeural'
  }
};

function sanitize(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[&<>★☆①②③④⑤⑥⑦⑧⑨⑩＿_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 450);
}

async function synthEdge(text, voiceName) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text);
  const chunks = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (typeof tts.close === 'function') {
    try { tts.close(); } catch {}
  }
  return Buffer.concat(chunks);
}

async function synthGoogleFallback(text, lang) {
  const tl = lang === 'vi' ? 'vi' : 'ja';
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(text.slice(0, 200))}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`Google TTS HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const text = sanitize(req.query?.q);
  const lang = req.query?.lang === 'vi' ? 'vi' : 'ja';
  const voice = req.query?.voice === 'male' ? 'male' : 'female';

  if (!text) {
    res.status(400).json({ error: 'Missing query parameter q' });
    return;
  }

  const voiceName = VOICES[lang][voice];
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
  res.setHeader('Content-Type', 'audio/mpeg');

  try {
    const buf = await synthEdge(text, voiceName);
    if (buf && buf.length > 200) {
      res.setHeader('X-TTS-Engine', 'edge-neural');
      res.setHeader('X-TTS-Voice', voiceName);
      res.status(200).send(buf);
      return;
    }
    throw new Error('Empty Edge TTS buffer');
  } catch {
    try {
      const fb = await synthGoogleFallback(text, lang);
      res.setHeader('X-TTS-Engine', 'google-fallback');
      res.status(200).send(fb);
    } catch (err) {
      res.status(502).json({ error: 'TTS failed', detail: err.message });
    }
  }
};
