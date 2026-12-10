export type SpeechPriority = 'normal' | 'high';

interface QueuedSpeech {
  text: string;
  priority: SpeechPriority;
  pitch: number;
  rate: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private preferredVoice: SpeechSynthesisVoice | null = null;
  private voiceListenerBound = false;

  private speechQueue: QueuedSpeech[] = [];
  private isSpeaking = false;
  private currentSpeechPriority: SpeechPriority | null = null;
  private lastNormalSpokenAt = 0;
  private safetyTimer: number | null = null;
  private gapTimer: number | null = null;
  private delayTimers = new Set<number>();

  private bindVoiceSelection(): void {
    if (
      this.voiceListenerBound ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    this.voiceListenerBound = true;
    const updateVoice = () => {
      this.preferredVoice = this.pickBestVoice();
    };
    updateVoice();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', updateVoice);
    }
  }

  private pickBestVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const preferredPatterns = [
      /google us english/i,
      /google uk english female/i,
      /microsoft aria/i,
      /microsoft jenny/i,
      /microsoft guy/i,
      /natural/i,
      /online/i,
      /enhanced/i,
      /samantha/i,
      /karen/i,
      /daniel/i,
    ];

    for (const pattern of preferredPatterns) {
      const match = voices.find(
        (v) => v.lang.toLowerCase().startsWith('en') && pattern.test(v.name)
      );
      if (match) return match;
    }

    return (
      voices.find((v) => v.lang.toLowerCase() === 'en-us') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
      voices[0]
    );
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private clearTimers(): void {
    if (this.safetyTimer !== null) {
      window.clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    if (this.gapTimer !== null) {
      window.clearTimeout(this.gapTimer);
      this.gapTimer = null;
    }
    this.delayTimers.forEach((id) => window.clearTimeout(id));
    this.delayTimers.clear();
  }

  public clearSpeech(): void {
    this.speechQueue = [];
    this.isSpeaking = false;
    this.currentSpeechPriority = null;
    if (typeof window !== 'undefined') {
      this.clearTimers();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.clearSpeech();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
    this.bindVoiceSelection();
  }

  private processSpeechQueue(): void {
    if (
      this.muted ||
      this.isSpeaking ||
      this.speechQueue.length === 0 ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }

    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      this.gapTimer = window.setTimeout(() => {
        this.processSpeechQueue();
      }, 120);
      return;
    }

    const next = this.speechQueue.shift();
    if (!next) return;

    this.bindVoiceSelection();
    if (!this.preferredVoice) {
      this.preferredVoice = this.pickBestVoice();
    }

    try {
      const utterance = new SpeechSynthesisUtterance(next.text);
      if (this.preferredVoice) {
        utterance.voice = this.preferredVoice;
        utterance.lang = this.preferredVoice.lang;
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = next.rate;
      utterance.pitch = next.pitch;
      utterance.volume = 1;

      this.isSpeaking = true;
      this.currentSpeechPriority = next.priority;

      const finishUtterance = () => {
        if (this.safetyTimer !== null) {
          window.clearTimeout(this.safetyTimer);
          this.safetyTimer = null;
        }
        this.isSpeaking = false;
        this.currentSpeechPriority = null;
        const nextDelay = this.speechQueue.some((q) => q.priority === 'high')
          ? 40
          : 95;
        this.gapTimer = window.setTimeout(() => {
          this.processSpeechQueue();
        }, nextDelay);
      };

      utterance.onend = finishUtterance;
      utterance.onerror = finishUtterance;

      // Safety fallback in case browser misses onend
      const estimatedMs = Math.max(1200, next.text.length * 75 + 600);
      this.safetyTimer = window.setTimeout(finishUtterance, estimatedMs);

      synth.speak(utterance);
    } catch {
      this.isSpeaking = false;
      this.currentSpeechPriority = null;
    }
  }

  public speakPhrase(
    text: string,
    options?: {
      priority?: SpeechPriority;
      pitch?: number;
      rate?: number;
      delayMs?: number;
      interruptNormal?: boolean;
    }
  ): void {
    if (
      this.muted ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }

    const spokenText = text.replace(/\bWasif\b/gi, 'Wasef');
    const priority: SpeechPriority = options?.priority ?? 'normal';
    const interruptNormal = options?.interruptNormal ?? priority === 'high';
    const item: QueuedSpeech = {
      text: spokenText,
      priority,
      pitch: options?.pitch ?? 1.08,
      rate: options?.rate ?? 0.98,
    };

    const enqueue = () => {
      if (this.muted) return;
      if (priority === 'high') {
        // Drop stale normal chatter so power & milestone announcements speak reliably
        this.speechQueue = this.speechQueue.filter((q) => q.priority === 'high');
        if (this.speechQueue.length >= 6) {
          this.speechQueue.shift();
        }
        this.speechQueue.push(item);

        // Immediately interrupt ongoing normal chatter so powers always announce right away
        if (
          interruptNormal &&
          this.isSpeaking &&
          this.currentSpeechPriority === 'normal'
        ) {
          if (this.safetyTimer !== null) {
            window.clearTimeout(this.safetyTimer);
            this.safetyTimer = null;
          }
          if (this.gapTimer !== null) {
            window.clearTimeout(this.gapTimer);
            this.gapTimer = null;
          }
          this.isSpeaking = false;
          this.currentSpeechPriority = null;
          window.speechSynthesis.cancel();
          const id = window.setTimeout(() => {
            this.delayTimers.delete(id);
            this.processSpeechQueue();
          }, 25);
          this.delayTimers.add(id);
          return;
        }
      } else {
        const now = Date.now();
        // Speak normal reactions sparingly: skip if already speaking or within 4.2s cooldown
        if (
          this.isSpeaking ||
          this.speechQueue.length > 0 ||
          now - this.lastNormalSpokenAt < 4200
        ) {
          return;
        }
        this.lastNormalSpokenAt = now;
        this.speechQueue.push(item);
      }
      this.processSpeechQueue();
    };

    if (options?.delayMs && options.delayMs > 0) {
      const id = window.setTimeout(() => {
        this.delayTimers.delete(id);
        enqueue();
      }, options.delayMs);
      this.delayTimers.add(id);
    } else {
      enqueue();
    }
  }

  public playCatch(combo: number, isGem: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const semitoneOffset = Math.min(combo, 12);
    const baseFreq = isGem ? 587.33 : 440;
    const freq = baseFreq * Math.pow(2, semitoneOffset / 24);

    osc.type = isGem ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playCrown(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    });
  }

  public playHazard(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /**
   * Viral-style celebratory "Ooh-hoo!" vocal formant cheer + sparkling triad fanfare
   * played when completing a stage/level.
   */
  public playLevelUp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Expressive "Ooh-hoo!" vocal formant synthesis (two chorus voices)
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.22, now + 0.04);
    masterGain.gain.setValueAtTime(0.22, now + 0.12);
    masterGain.gain.linearRampToValueAtTime(0.06, now + 0.16);
    masterGain.gain.linearRampToValueAtTime(0.26, now + 0.21);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    masterGain.connect(ctx.destination);

    // Parallel vowel formant filters ("Ooh" -> "Hoo!")
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.setValueAtTime(4.5, now);
    f1.frequency.setValueAtTime(340, now);
    f1.frequency.exponentialRampToValueAtTime(430, now + 0.28);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.setValueAtTime(5.0, now);
    f2.frequency.setValueAtTime(760, now);
    f2.frequency.exponentialRampToValueAtTime(980, now + 0.28);

    f1.connect(masterGain);
    f2.connect(masterGain);

    [1, 1.006].forEach((detuneRatio, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      // Pitch glide: "Ooh" (260->330) -> "Hoo!" (410->540->470)
      osc.frequency.setValueAtTime(255 * detuneRatio, now);
      osc.frequency.exponentialRampToValueAtTime(335 * detuneRatio, now + 0.13);
      osc.frequency.setValueAtTime(405 * detuneRatio, now + 0.17);
      osc.frequency.exponentialRampToValueAtTime(545 * detuneRatio, now + 0.31);
      osc.frequency.exponentialRampToValueAtTime(465 * detuneRatio, now + 0.52);

      osc.connect(f1);
      osc.connect(f2);
      osc.start(now);
      osc.stop(now + 0.57);
    });

    // 2. Crisp celebratory fanfare sparkle underneath
    const chimeNotes = [523.25, 659.25, 783.99, 1046.5];
    chimeNotes.forEach((freq, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playPowerUp(isSuper: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = isSuper
      ? [440, 554.37, 659.25, 880, 1108.73, 1318.51]
      : [392, 493.88, 587.33, 783.99];

    notes.forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isSuper ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playShieldBlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playGameOver(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [329.63, 293.66, 246.94, 196.0];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }
}

export const soundEngine = new SoundEngine();
