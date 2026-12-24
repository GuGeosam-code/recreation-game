// Web Audio API + 실제 녹음 원음(MP3) 하이브리드 퀴즈쇼 효과음 엔진
const SoundFX = (() => {
  let ctx = null;
  let muted = false;

  // 실제 녹음 원음 파일 프리로드 (오프라인/로컬 즉시 재생)
  const audioClips = {
    wrong: typeof Audio !== 'undefined' ? new Audio('sounds/wrong.mp3') : null,
    fanfare: typeof Audio !== 'undefined' ? new Audio('sounds/fanfare.mp3') : null,
    applause: typeof Audio !== 'undefined' ? new Audio('sounds/applause.mp3') : null
  };
  Object.values(audioClips).forEach((a) => {
    if (a) a.preload = 'auto';
  });

  function playRealAudio(key, volume = 0.9, onFail = null) {
    if (muted) return true;
    const clip = audioClips[key];
    if (!clip) {
      if (onFail) onFail();
      return false;
    }
    try {
      clip.pause();
      clip.currentTime = 0;
      clip.volume = volume;
      const p = clip.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (onFail) onFail();
        });
      }
      return true;
    } catch {
      if (onFail) onFail();
      return false;
    }
  }

  function stopRealAudio() {
    Object.values(audioClips).forEach((a) => {
      if (a) {
        try {
          a.pause();
          a.currentTime = 0;
        } catch {}
      }
    });
  }

  function getCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = 'sine', startTimeOffset = 0, volume = 0.25) {
    if (muted) return;
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + startTimeOffset;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      if (muted) stopRealAudio();
      return muted;
    },
    click() {
      playTone(620, 0.07, 'triangle', 0, 0.14);
    },
    reveal() {
      // 정답 공개 스파클
      playTone(523.25, 0.14, 'triangle', 0, 0.2);
      playTone(659.25, 0.14, 'triangle', 0.08, 0.2);
      playTone(783.99, 0.28, 'triangle', 0.16, 0.25);
    },
    correct() {
      // 딩-동-댕!
      playTone(523.25, 0.16, 'sine', 0, 0.28);
      playTone(659.25, 0.16, 'sine', 0.12, 0.28);
      playTone(783.99, 0.18, 'sine', 0.24, 0.28);
      playTone(1046.5, 0.45, 'sine', 0.36, 0.32);
    },
    wrong() {
      // 실제 녹음 원음(sounds/wrong.mp3) 우선 재생, 실패 시 Web Audio 폴백
      if (muted) return;
      playRealAudio('wrong', 0.95, () => {
        const c = getCtx();
        if (!c) return;
        const now = c.currentTime;
        const baseFreq = 392.0;
        const partials = [
          { ratio: 1.0,  gain: 0.42, decay: 0.95, type: 'sine' },
          { ratio: 2.0,  gain: 0.22, decay: 0.65, type: 'sine' },
          { ratio: 2.76, gain: 0.24, decay: 0.45, type: 'sine' },
          { ratio: 4.07, gain: 0.12, decay: 0.24, type: 'triangle' },
          { ratio: 5.40, gain: 0.09, decay: 0.14, type: 'sine' }
        ];
        partials.forEach(({ ratio, gain: peak, decay, type }) => {
          const osc = c.createOscillator();
          const g = c.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(baseFreq * ratio, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(peak, now + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
          osc.connect(g);
          g.connect(c.destination);
          osc.start(now);
          osc.stop(now + decay + 0.03);
        });
      });
    },
    tick(urgent = false) {
      playTone(urgent ? 980 : 720, 0.06, 'square', 0, urgent ? 0.18 : 0.09);
    },
    relaySwitch() {
      // 다음 주자 교대 알림음 (경쾌한 2연음)
      playTone(880, 0.12, 'triangle', 0, 0.28);
      playTone(1174.66, 0.24, 'triangle', 0.11, 0.32);
    },
    timeUp() {
      // 타임업 부저
      playTone(440, 0.16, 'sawtooth', 0, 0.22);
      playTone(392, 0.16, 'sawtooth', 0.18, 0.22);
      playTone(311, 0.55, 'sawtooth', 0.36, 0.25);
    },
    fanfare() {
      // 실제 녹음 원음(트럼펫 팡파레 + 관객 환호·박수) 우선 재생, 실패 시 Web Audio 폴백
      if (muted) return;
      const playFallback = () => {
        const c = getCtx();
        if (!c) return;
        const now = c.currentTime;
        const notes = [
          [523.25, 0.15, 0.0],
          [523.25, 0.15, 0.16],
          [587.33, 0.16, 0.32],
          [783.99, 0.75, 0.50],
          [1046.5, 0.85, 0.50]
        ];
        notes.forEach(([f, d, t]) => playTone(f, d, 'triangle', t, 0.24));
      };

      playRealAudio('fanfare', 0.92, playFallback);
      setTimeout(() => {
        if (!muted) playRealAudio('applause', 0.75);
      }, 650);
    }
  };
})();
