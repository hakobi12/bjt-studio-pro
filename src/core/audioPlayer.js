// Native Japanese Neural TTS (/api/tts Edge Neural Nanami/Keita) + Offline Fallback + Shared HTMLAudioElement
import { ICONS } from './icons.js';
import { showToast } from './store.js';

let currentAudio = new Audio();
let playbackRate = 1.0;
let voiceGender = localStorage.getItem('bjt_tts_voice') === 'male' ? 'male' : 'female';
let dockEl = null;
let audioUnlocked = false;
const ttsBlobCache = new Map();
const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function unlockTtsAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    currentAudio.src = SILENT_WAV;
    const p = currentAudio.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {}
}

function ensureDock() {
  if (dockEl) return dockEl;
  dockEl = document.createElement('div');
  dockEl.className = 'audio-dock hidden';
  dockEl.innerHTML = `
    <span style="color:var(--indigo);display:grid;place-items:center">${ICONS.audio}</span>
    <div style="min-width:0;flex:1">
      <div class="audio-title" id="audio-dock-title">Audio</div>
      <div style="font-size:11px;color:var(--muted)" id="audio-dock-mode">Native JP Neural</div>
    </div>
    <button class="btn btn-sm" id="audio-voice-btn" title="Đổi giọng Nam / Nữ bản xứ">${voiceGender === 'male' ? 'Keita (男)' : 'Nanami (女)'}</button>
    <button class="btn btn-sm tabular" id="audio-rate-btn" title="Tốc độ đọc">1.0x</button>
    <button class="btn btn-sm btn-vermilion" id="audio-stop-btn" title="Dừng">${ICONS.stop}</button>
  `;
  document.body.appendChild(dockEl);

  dockEl.querySelector('#audio-stop-btn').addEventListener('click', stopAudio);
  dockEl.querySelector('#audio-voice-btn').addEventListener('click', () => {
    voiceGender = voiceGender === 'female' ? 'male' : 'female';
    localStorage.setItem('bjt_tts_voice', voiceGender);
    dockEl.querySelector('#audio-voice-btn').textContent = voiceGender === 'male' ? 'Keita (男)' : 'Nanami (女)';
    showToast(`Giọng đọc Nhật: ${voiceGender === 'male' ? 'Keita (Nam bản xứ)' : 'Nanami (Nữ bản xứ)'}`);
  });
  dockEl.querySelector('#audio-rate-btn').addEventListener('click', () => {
    const rates = [0.85, 1.0, 1.15, 1.3];
    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    playbackRate = next;
    dockEl.querySelector('#audio-rate-btn').textContent = `${next.toFixed(2).replace(/\.00$/, '.0')}x`;
    currentAudio.playbackRate = playbackRate;
  });
  return dockEl;
}

export function stopAudio() {
  currentAudio.pause();
  currentAudio.currentTime = 0;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (dockEl) dockEl.classList.add('hidden');
}

function speakFallbackWebSpeech(clean, dock) {
  if (!('speechSynthesis' in window)) {
    dock.classList.add('hidden');
    showToast('Không thể phát âm thanh khi offline.');
    return;
  }
  dock.querySelector('#audio-dock-mode').textContent = 'Offline System JP Voice';
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'ja-JP';
  utter.rate = playbackRate;
  const voices = window.speechSynthesis.getVoices();
  const jpVoice = voices.find(v => v.lang.startsWith('ja') && /Nanami|Keita|Kyoko|Otoya|Natural|Neural|Google/i.test(v.name))
    || voices.find(v => v.lang.startsWith('ja'));
  if (jpVoice) utter.voice = jpVoice;
  utter.onend = () => dock.classList.add('hidden');
  utter.onerror = () => dock.classList.add('hidden');
  window.speechSynthesis.speak(utter);
}

export async function speakJapanese(text, voiceOrLabel = '日本語音声') {
  unlockTtsAudio();
  stopAudio();
  const clean = (text || '').replace(/＿+/g, '、').replace(/\[p\.\d+\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 420);
  if (!clean) return;

  const isVoiceOverride = voiceOrLabel === 'male' || voiceOrLabel === 'female';
  const activeVoice = isVoiceOverride ? voiceOrLabel : voiceGender;
  const label = isVoiceOverride ? '日本語音声' : voiceOrLabel;

  const dock = ensureDock();
  dock.classList.remove('hidden');
  dock.querySelector('#audio-dock-title').textContent = label;
  dock.querySelector('#audio-dock-mode').textContent = `Native JP (${activeVoice === 'male' ? 'Keita' : 'Nanami'})`;

  const cacheKey = `${activeVoice}:${clean}`;
  try {
    let cached = ttsBlobCache.get(cacheKey);
    if (!cached) {
      const apiBase = window.location.hostname.includes('vercel.app')
        ? ''
        : 'https://hoc-bjt.vercel.app';
      const url = `${apiBase}/api/tts?q=${encodeURIComponent(clean)}&lang=ja&voice=${activeVoice}`;
      const res = await fetch(url);
      if (!res.ok || !res.headers.get('content-type')?.includes('audio')) {
        throw new Error(`HTTP ${res.status}`);
      }
      const engine = res.headers.get('x-tts-engine') || 'edge-neural';
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      if (ttsBlobCache.size >= 100) {
        const firstKey = ttsBlobCache.keys().next().value;
        URL.revokeObjectURL(ttsBlobCache.get(firstKey).blobUrl);
        ttsBlobCache.delete(firstKey);
      }
      cached = { blobUrl, engine };
      ttsBlobCache.set(cacheKey, cached);
    }
    const voiceLabel = activeVoice === 'male' ? 'Keita' : 'Nanami';
    dock.querySelector('#audio-dock-mode').textContent = cached.engine === 'edge-neural'
      ? `Edge Neural JP (${voiceLabel})`
      : `JP Voice (${voiceLabel})`;
    currentAudio.src = cached.blobUrl;
    currentAudio.playbackRate = playbackRate;
    await new Promise((resolve) => {
      const done = () => { dock.classList.add('hidden'); resolve(); };
      currentAudio.onended = done;
      currentAudio.onpause = () => resolve();
      currentAudio.onerror = () => { speakFallbackWebSpeech(clean, dock); resolve(); };
      currentAudio.play().catch(() => { speakFallbackWebSpeech(clean, dock); resolve(); });
    });
  } catch {
    speakFallbackWebSpeech(clean, dock);
  }
}

export function playAudioFile(src, label = 'Offline Audio') {
  stopAudio();
  const dock = ensureDock();
  dock.classList.remove('hidden');
  dock.querySelector('#audio-dock-title').textContent = label;
  dock.querySelector('#audio-dock-mode').textContent = 'Audio Track';
  currentAudio.src = src;
  currentAudio.playbackRate = playbackRate;
  currentAudio.onended = () => dock.classList.add('hidden');
  currentAudio.onerror = () => {
    dock.classList.add('hidden');
    showToast('Không thể phát file audio.');
  };
  currentAudio.play().catch(() => showToast('Không thể phát audio.'));
}
