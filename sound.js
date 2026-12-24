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
      // 전국노래자랑 스타일 금속성 실로폰/종 '땡!' 타격음
      if (muted) return;
      const c = getCtx();
      if (!c) return;
      const now = c.currentTime;

      // 1) 금속 바(실로폰/벨) 고유 배음 (1x, 2x, 2.76x, 4.07x, 5.4x)
      const baseFreq = 392.0; // G4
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

      // 2) 말렛(채) 타격 순간 어택 노이즈
      const bufferSize = Math.floor(c.sampleRate * 0.03);
      const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
      }
      const noise = c.createBufferSource();
      noise.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.Q.setValueAtTime(1.8, now);
      const noiseGain = c.createGain();
      noiseGain.gain.setValueAtTime(0.28, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(c.destination);
      noise.start(now);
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
