// 儿童友好离线语音包 + Web Audio 拟真音效引擎
// 1. 优先播放 assets/audio/*.m4a 离线真人/高质语音包（支持多段队列连播，iOS PWA 零失声）
// 2. 动态长句自动降级为 speechSynthesis，并做 iOS 队列防吞音保护

import { AUDIO_TEXT_MAP } from '../data/audioManifest.js';

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.voiceEnabled = true;
    this.sfxEnabled = true;
    this._speechUnlocked = false;
    this._currentUtterance = null;
    this._speakTimer = null;
    this._speakSeq = 0;
    this._voiceEl = typeof Audio !== 'undefined' ? new Audio() : null;
    if (this._voiceEl) {
      this._voiceEl.preload = 'auto';
      this._voiceEl.playsInline = true;
    }
    this._bindLifecycle();
  }

  _bindLifecycle() {
    if (typeof window === 'undefined') return;
    const wakeSpeech = () => {
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.resume(); } catch {}
      }
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) wakeSpeech();
    });
    window.addEventListener('pageshow', wakeSpeech);
    window.addEventListener('focus', wakeSpeech);
  }

  _pickZhVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    return (
      voices.find((v) => v.lang === 'zh-CN' && /tingting|meijia|sinji|xiaoxiao|yuna|google/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase() === 'zh-cn') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('zh')) ||
      null
    );
  }

  configure({ voiceEnabled, sfxEnabled }) {
    if (typeof voiceEnabled === 'boolean') this.voiceEnabled = voiceEnabled;
    if (typeof sfxEnabled === 'boolean') this.sfxEnabled = sfxEnabled;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this._speechUnlocked && typeof window !== 'undefined') {
      this._speechUnlocked = true;
      if ('speechSynthesis' in window) {
        try {
          const synth = window.speechSynthesis;
          synth.resume();
          const silent = new SpeechSynthesisUtterance('');
          silent.lang = 'zh-CN';
          silent.volume = 0;
          synth.speak(silent);
        } catch {}
      }
    }
  }

  _playClipQueue(urls, seq, fallbackText, opts) {
    if (!this._voiceEl || !urls.length) {
      this._speakTTS(fallbackText, seq, opts);
      return;
    }
    const [head, ...rest] = urls;
    const el = this._voiceEl;
    el.onended = () => {
      if (seq !== this._speakSeq) return;
      if (rest.length) this._playClipQueue(rest, seq, fallbackText, opts);
    };
    el.onerror = () => {
      if (seq !== this._speakSeq) return;
      if (rest.length) this._playClipQueue(rest, seq, fallbackText, opts);
      else if (fallbackText) this._speakTTS(fallbackText, seq, opts);
    };
    el.src = head;
    const p = el.play();
    if (p && p.catch) {
      p.catch(() => {
        if (seq === this._speakSeq && fallbackText) this._speakTTS(fallbackText, seq, opts);
      });
    }
  }

  _resolveClips(input) {
    if (Array.isArray(input)) {
      const urls = input.map((t) => AUDIO_TEXT_MAP[t]).filter(Boolean);
      return urls.length === input.length ? urls : null;
    }
    if (AUDIO_TEXT_MAP[input]) return [AUDIO_TEXT_MAP[input]];
    return null;
  }

  speak(textOrList, { rate = 0.94, pitch = 1.06 } = {}) {
    if (!this.voiceEnabled || !textOrList) return;
    this.stopSpeak();
    const seq = this._speakSeq;
    const fullText = Array.isArray(textOrList) ? textOrList.join('') : textOrList;
    const clips = this._resolveClips(textOrList);
    if (clips) {
      this._playClipQueue(clips, seq, fullText, { rate, pitch });
      return;
    }
    this._speakTTS(fullText, seq, { rate, pitch });
  }

  _speakTTS(text, seq, { rate = 0.94, pitch = 1.06 } = {}) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    const synth = window.speechSynthesis;

    const doSpeak = () => {
      if (seq !== this._speakSeq) return;
      try {
        synth.resume();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'zh-CN';
        u.rate = rate;
        u.pitch = pitch;
        const v = this._pickZhVoice();
        if (v) u.voice = v;
        this._currentUtterance = u;
        u.onend = () => { if (this._currentUtterance === u) this._currentUtterance = null; };
        u.onerror = () => { if (this._currentUtterance === u) this._currentUtterance = null; };
        synth.speak(u);
      } catch {}
    };

    try {
      if (synth.speaking || synth.pending) {
        synth.cancel();
        this._speakTimer = setTimeout(doSpeak, 65);
      } else {
        doSpeak();
      }
    } catch {
      doSpeak();
    }
  }

  stopSpeak() {
    this._speakSeq += 1;
    if (this._speakTimer) {
      clearTimeout(this._speakTimer);
      this._speakTimer = null;
    }
    if (this._voiceEl) {
      try {
        this._voiceEl.onended = null;
        this._voiceEl.onerror = null;
        this._voiceEl.pause();
      } catch {}
    }
    this._currentUtterance = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  _tone(freq, duration, type = 'sine', startOffset = 0, gainVal = 0.16, endFreq = null) {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + startOffset;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this._tone(620, 0.055, 'triangle', 0, 0.11, 440);
  }

  flip() {
    this._tone(420, 0.07, 'sine', 0, 0.1, 660);
  }

  paint() {
    this._tone(520, 0.08, 'sine', 0, 0.12);
    this._tone(740, 0.09, 'triangle', 0.06, 0.14);
    this._tone(980, 0.14, 'sine', 0.12, 0.13);
  }

  correct() {
    this._tone(523.25, 0.11, 'triangle', 0, 0.17);
    this._tone(659.25, 0.11, 'triangle', 0.09, 0.17);
    this._tone(783.99, 0.22, 'triangle', 0.18, 0.2);
  }

  wrong() {
    this._tone(260, 0.15, 'sine', 0, 0.13);
    this._tone(200, 0.2, 'sine', 0.13, 0.13);
  }

  honk() {
    this._tone(392, 0.12, 'sawtooth', 0, 0.07);
    this._tone(494, 0.12, 'sawtooth', 0, 0.06);
    this._tone(392, 0.17, 'sawtooth', 0.16, 0.07);
    this._tone(494, 0.17, 'sawtooth', 0.16, 0.06);
  }

  engineStart() {
    this._tone(85, 0.38, 'sawtooth', 0, 0.11, 185);
    this._tone(130, 0.34, 'triangle', 0.08, 0.09, 260);
    this._tone(523.25, 0.14, 'triangle', 0.36, 0.13);
  }

  keyForge() {
    [783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) =>
      this._tone(f, 0.24, 'sine', i * 0.07, 0.14)
    );
  }

  unlockCar() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this._tone(f, 0.26, 'triangle', i * 0.08, 0.16)
    );
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) =>
      this._tone(n, 0.22, 'triangle', i * 0.11, 0.18)
    );
  }

  mealBell() {
    this._tone(880, 0.25, 'sine', 0, 0.16);
    this._tone(659.25, 0.35, 'sine', 0.22, 0.16);
  }
}

export const audio = new AudioEngine();

export const PRAISES = [
  '太棒啦！你真聪明！',
  '答对啦！给你一颗大星星！',
  '哇塞，小车神就是你！',
  '好厉害呀，一眼就认出来啦！',
  '真棒！继续加油哦！'
];

export const ENCOURAGES = [
  '没关系，再仔细看看哦！',
  '差点就对啦，再试一次吧！',
  '加油加油，你可以的！'
];

export function randomPraise() {
  return PRAISES[Math.floor(Math.random() * PRAISES.length)];
}

export function randomEncourage() {
  return ENCOURAGES[Math.floor(Math.random() * ENCOURAGES.length)];
}
