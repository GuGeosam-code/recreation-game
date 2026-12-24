// Web Audio API 기반 퀴즈쇼 효과음 엔진 (외부 오디오 파일 불필요)
const SoundFX = (() => {
  let ctx = null;
  let muted = false;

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
      // 땡!
      playTone(210, 0.18, 'sawtooth', 0, 0.18);
      playTone(155, 0.35, 'sawtooth', 0.16, 0.22);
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
      // 우승 팡파레
      const notes = [
        [523.25, 0.15, 0.0],
        [523.25, 0.15, 0.16],
        [523.25, 0.15, 0.32],
        [659.25, 0.35, 0.48],
        [587.33, 0.18, 0.85],
        [659.25, 0.18, 1.04],
        [783.99, 0.75, 1.24],
        [1046.5, 0.85, 1.24]
      ];
      notes.forEach(([f, d, t]) => playTone(f, d, 'triangle', t, 0.24));
    }
  };
})();
