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
      // 드럼롤(두구두구~) 후 심벌 크래시 + 웅장한 브라스 팡파레 폭발!
      if (muted) return;
      const c = getCtx();
      if (!c) return;
      const now = c.currentTime;

      // 공용 노이즈 버퍼 (스네어 & 심벌용, 1.6초)
      const noiseLen = Math.floor(c.sampleRate * 1.6);
      const noiseBuf = c.createBuffer(1, noiseLen, c.sampleRate);
      const noiseData = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        noiseData[i] = Math.random() * 2 - 1;
      }

      // 1) 긴장감 있는 스네어 드럼롤 (0.0s ~ 1.42s, 점점 빨라지고 커짐)
      const rollHits = 24;
      let t = 0;
      for (let i = 0; i < rollHits; i++) {
        const progress = i / (rollHits - 1);
        const hitTime = now + t;
        const vol = 0.04 + progress * progress * 0.24;

        // 스네어 와이어(노이즈)
        const src = c.createBufferSource();
        src.buffer = noiseBuf;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1900 + progress * 400, hitTime);
        bp.Q.setValueAtTime(1.2, hitTime);
        const g = c.createGain();
        g.gain.setValueAtTime(vol, hitTime);
        g.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.055);
        src.connect(bp);
        bp.connect(g);
        g.connect(c.destination);
        src.start(hitTime);
        src.stop(hitTime + 0.06);

        // 스네어 바디(저음 타격)
        const body = c.createOscillator();
        const bg = c.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(195, hitTime);
        body.frequency.exponentialRampToValueAtTime(125, hitTime + 0.04);
        bg.gain.setValueAtTime(vol * 0.75, hitTime);
        bg.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.045);
        body.connect(bg);
        bg.connect(c.destination);
        body.start(hitTime);
        body.stop(hitTime + 0.05);

        t += 0.072 - progress * 0.026; // 점차 가속
      }

      const boomTime = now + t + 0.08; // 팡파레 폭발 시점 (~1.5s)

      // 2) 심벌 크래시 + 팀파니 임팩트
      const crash = c.createBufferSource();
      crash.buffer = noiseBuf;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, boomTime);
      const cg = c.createGain();
      cg.gain.setValueAtTime(0.001, boomTime);
      cg.gain.linearRampToValueAtTime(0.22, boomTime + 0.015);
      cg.gain.exponentialRampToValueAtTime(0.0001, boomTime + 1.45);
      crash.connect(hp);
      hp.connect(cg);
      cg.connect(c.destination);
      crash.start(boomTime);
      crash.stop(boomTime + 1.5);

      const timpani = c.createOscillator();
      const tg = c.createGain();
      timpani.type = 'sine';
      timpani.frequency.setValueAtTime(130.81, boomTime); // C3
      timpani.frequency.exponentialRampToValueAtTime(65.41, boomTime + 0.45);
      tg.gain.setValueAtTime(0.36, boomTime);
      tg.gain.exponentialRampToValueAtTime(0.0001, boomTime + 0.6);
      timpani.connect(tg);
      tg.connect(c.destination);
      timpani.start(boomTime);
      timpani.stop(boomTime + 0.65);

      // 3) 웅장한 브라스 팡파레 (디튠 톱니파 + 로우패스 필터 스윕)
      const playBrass = (freq, offset, dur, vol = 0.14) => {
        const start = boomTime + offset;
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(750, start);
        filter.frequency.exponentialRampToValueAtTime(3400, start + 0.05);
        filter.frequency.exponentialRampToValueAtTime(1900, start + dur);

        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(vol, start + 0.025);
        g.gain.setValueAtTime(vol * 0.9, start + Math.max(0.03, dur - 0.12));
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        filter.connect(g);
        g.connect(c.destination);

        [-6, 6].forEach((detune) => {
          const osc = c.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, start);
          osc.detune.setValueAtTime(detune, start);
          osc.connect(filter);
          osc.start(start);
          osc.stop(start + dur + 0.03);
        });
      };

      // 빠-바-바-밤~~~! (C 장조 우승 팡파레)
      const brassEvents = [
        // 1타: C5 화음
        [523.25, 0.0,  0.14, 0.14],
        [392.00, 0.0,  0.14, 0.10],
        // 2타: C5 화음
        [523.25, 0.16, 0.14, 0.14],
        [392.00, 0.16, 0.14, 0.10],
        // 3타: D5 화음
        [587.33, 0.32, 0.16, 0.15],
        [493.88, 0.32, 0.16, 0.10],
        // 피날레 대폭발 화음 (C3 + E4 + G4 + C5 + E5 + G5 + C6)
        [130.81, 0.50, 1.55, 0.14],
        [329.63, 0.50, 1.55, 0.10],
        [392.00, 0.50, 1.55, 0.11],
        [523.25, 0.50, 1.55, 0.13],
        [659.25, 0.50, 1.55, 0.13],
        [783.99, 0.50, 1.55, 0.13],
        [1046.5, 0.50, 1.65, 0.12]
      ];
      brassEvents.forEach(([f, o, d, v]) => playBrass(f, o, d, v));

      // 4) 피날레 반짝임 차임 아르페지오
      const sparkles = [
        [1046.50, 0.55],
        [1318.51, 0.65],
        [1567.98, 0.75],
        [2093.00, 0.87]
      ];
      sparkles.forEach(([f, o]) => {
        playTone(f, 0.65, 'sine', (boomTime - now) + o, 0.14);
      });
    }
  };
})();
