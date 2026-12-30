import type { LyricsLine, SongLang } from '../types';

export interface SpeechControllerCallbacks {
  onLineChange: (lineIndex: number) => void;
  onProgress: (current: number, duration: number) => void;
  onEnd: () => void;
}

class SpeechReadAloudPlayer {
  private active = false;
  private paused = false;
  private lines: LyricsLine[] = [];
  private currentIndex = 0;
  private rate = 1;
  private lang: SongLang = 'en';
  private callbacks: SpeechControllerCallbacks | null = null;
  private sessionToken = 0;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    );
  }

  private getEstimatedDuration(lines: LyricsLine[], rate: number): number {
    const base = Math.max(1, lines.length) * 3.8;
    return Math.round((base / Math.max(0.5, rate)) * 10) / 10;
  }

  start(
    lines: LyricsLine[],
    rate: number,
    callbacks: SpeechControllerCallbacks,
    startIndex = 0,
    lang: SongLang = 'en'
  ): void {
    this.stop();
    if (!this.isSupported() || lines.length === 0) {
      callbacks.onEnd();
      return;
    }

    this.sessionToken += 1;
    const token = this.sessionToken;
    this.active = true;
    this.paused = false;
    this.lines = lines;
    this.currentIndex = Math.max(0, Math.min(startIndex, lines.length - 1));
    this.rate = rate;
    this.lang = lang;
    this.callbacks = callbacks;

    this.speakCurrentLine(token);
  }

  private speakCurrentLine(token: number): void {
    if (!this.active || token !== this.sessionToken || !this.callbacks) return;
    if (this.currentIndex >= this.lines.length) {
      this.active = false;
      this.paused = false;
      this.callbacks.onEnd();
      return;
    }

    const line = this.lines[this.currentIndex];
    const total = this.getEstimatedDuration(this.lines, this.rate);
    const current = (this.currentIndex / Math.max(1, this.lines.length)) * total;
    this.callbacks.onLineChange(this.currentIndex);
    this.callbacks.onProgress(current, total);

    const textToSpeak = this.lang === 'zh' ? line.zh || line.en : line.en || line.zh;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = this.lang === 'zh' ? 'zh-CN' : 'en-US';
    utterance.rate = Math.max(0.65, Math.min(1.5, this.rate * 0.92));
    utterance.pitch = 1.05;

    const voices = window.speechSynthesis.getVoices();
    const chosenVoice =
      this.lang === 'zh'
        ? voices.find((v) => /zh[-_]CN/i.test(v.lang) && /natural|xiaoxiao|huihui|google/i.test(v.name)) ||
          voices.find((v) => /zh[-_]CN/i.test(v.lang)) ||
          voices.find((v) => /^zh/i.test(v.lang))
        : voices.find((v) => /en[-_]US/i.test(v.lang) && /natural|samantha|aria|google/i.test(v.name)) ||
          voices.find((v) => /en[-_]US/i.test(v.lang)) ||
          voices.find((v) => /^en/i.test(v.lang));
    if (chosenVoice) utterance.voice = chosenVoice;

    utterance.onend = () => {
      if (!this.active || token !== this.sessionToken || this.paused) return;
      this.currentIndex += 1;
      window.setTimeout(() => {
        if (this.active && token === this.sessionToken && !this.paused) {
          this.speakCurrentLine(token);
        }
      }, 260);
    };

    utterance.onerror = () => {
      if (!this.active || token !== this.sessionToken) return;
      this.currentIndex += 1;
      if (this.currentIndex < this.lines.length) {
        this.speakCurrentLine(token);
      } else {
        this.active = false;
        this.callbacks?.onEnd();
      }
    };

    window.speechSynthesis.speak(utterance);
  }

  pause(): void {
    if (!this.isSupported() || !this.active) return;
    this.paused = true;
    try {
      window.speechSynthesis.pause();
    } catch {
      // Some browsers don't support pause reliably
    }
  }

  resume(): void {
    if (!this.isSupported() || !this.active) return;
    this.paused = false;
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      } else {
        this.speakCurrentLine(this.sessionToken);
      }
    } catch {
      this.speakCurrentLine(this.sessionToken);
    }
  }

  setRate(rate: number): void {
    this.rate = rate;
  }

  stop(): void {
    this.sessionToken += 1;
    this.active = false;
    this.paused = false;
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
  }
}

export const speechPlayer = new SpeechReadAloudPlayer();
