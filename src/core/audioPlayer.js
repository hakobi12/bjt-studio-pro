// Dual-Engine Audio Player: Offline Audio Files + Native Japanese TTS Fallback
import { ICONS } from './icons.js';
import { showToast } from './store.js';

let currentAudio = null;
let playbackRate = 1.0;
let dockEl = null;

function ensureDock() {
  if (dockEl) return dockEl;
  dockEl = document.createElement('div');
  dockEl.className = 'audio-dock hidden';
  dockEl.innerHTML = `
    <span style="color:var(--indigo);display:grid;place-items:center">${ICONS.audio}</span>
    <div style="min-width:0;flex:1">
      <div class="audio-title" id="audio-dock-title">Audio</div>
      <div style="font-size:11px;color:var(--muted)" id="audio-dock-mode">Japanese TTS</div>
    </div>
    <button class="btn btn-sm" id="audio-rate-btn" title="Tốc độ đọc">1.0x</button>
    <button class="btn btn-sm btn-vermilion" id="audio-stop-btn" title="Dừng">${ICONS.stop}</button>
  `;
  document.body.appendChild(dockEl);

  dockEl.querySelector('#audio-stop-btn').addEventListener('click', stopAudio);
  dockEl.querySelector('#audio-rate-btn').addEventListener('click', () => {
    const rates = [0.85, 1.0, 1.15, 1.3];
    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    playbackRate = next;
    dockEl.querySelector('#audio-rate-btn').textContent = `${next.toFixed(2).replace(/\.00$/, '.0')}x`;
    if (currentAudio) currentAudio.playbackRate = playbackRate;
  });
  return dockEl;
}

export function stopAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (dockEl) dockEl.classList.add('hidden');
}

export function speakJapanese(text, label = '日本語音声') {
  stopAudio();
  const clean = (text || '').replace(/＿+/g, '、').replace(/\s+/g, ' ').trim();
  if (!clean) return;

  if (!('speechSynthesis' in window)) {
    showToast('Trình duyệt không hỗ trợ Web Speech TTS.');
    return;
  }

  const dock = ensureDock();
  dock.classList.remove('hidden');
  dock.querySelector('#audio-dock-title').textContent = label;
  dock.querySelector('#audio-dock-mode').textContent = 'Japanese Neural/System TTS';

  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'ja-JP';
  utter.rate = playbackRate;
  const voices = window.speechSynthesis.getVoices();
  const jpVoice = voices.find(v => v.lang.startsWith('ja') && /Natural|Neural|Nanami|Keita|Kyoko|Google/i.test(v.name))
    || voices.find(v => v.lang.startsWith('ja'));
  if (jpVoice) utter.voice = jpVoice;

  utter.onend = () => dock.classList.add('hidden');
  utter.onerror = () => dock.classList.add('hidden');
  window.speechSynthesis.speak(utter);
}

export function playAudioFile(src, label = 'Offline Audio') {
  stopAudio();
  const dock = ensureDock();
  dock.classList.remove('hidden');
  dock.querySelector('#audio-dock-title').textContent = label;
  dock.querySelector('#audio-dock-mode').textContent = 'Offline MP3 Player';

  currentAudio = new Audio(src);
  currentAudio.playbackRate = playbackRate;
  currentAudio.onended = () => dock.classList.add('hidden');
  currentAudio.onerror = () => {
    dock.classList.add('hidden');
    showToast('Không tìm thấy file audio offline tại ' + src);
  };
  currentAudio.play().catch(() => showToast('Không thể phát audio.'));
}
