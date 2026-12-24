(() => {
  const STORAGE_KEY = 'recreation_gala_data_v12';

  // ==================== 상태 관리 ====================
  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefault();
      const parsed = JSON.parse(raw);
      return { ...cloneDefault(), ...parsed };
    } catch {
      return cloneDefault();
    }
  }

  let data = loadData();

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  const state = {
    currentView: 'opening',
    introGameKey: 'chosung',
    done: { chosung: false, topics: false, relay: false, music: false, hidden: false },

    // 게임 1: 초성
    chosungIdx: 0,
    chosungHintShown: {}, // idx -> boolean (진행자가 힌트 버튼을 눌렀을 때만 표시)
    chosungAnswerShown: {}, // idx -> boolean (클릭/Space로 정답 공개)

    // 게임 2: 줄줄이 말해요
    topicsIdx: 0,
    topicsRevealed: {},
    topicDuration: 15,
    topicRemaining: 15,
    topicTimerId: null,

    // 게임 3: 릴레이 그림
    relayTeamIdx: 0, // 0: 남성팀, 1: 여성팀
    relayIdx: 0,
    relayVisible: false,
    relayDuration: 60,
    relayRemaining: 60,
    relayTimerId: null,

    // 게임 4: 1초 전주 퀴즈
    musicIdx: 0,
    musicRevealed: {},
    musicHintLevel: {}, // idx -> 1(1초), 3(3초 힌트), 5(5초 힌트)

    // 히든 라운드: 2단계 역사인물 퀴즈
    hiddenStage: 1, // 1: 1단계 인물 맞히기, 2: 2단계 6명 중 사진 찾기
    hiddenStage1Revealed: false,
    hiddenSelectedIdx: null,
    hiddenRevealed: false,

    scoredQuestions: {}, // 'chosung:0' 등 중복 자동 배점 표시용

    // 설정 모달
    settingsTab: 'general'
  };

  // ==================== 유틸 ====================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function extractYouTubeId(input) {
    if (!input) return '';
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const patterns = [
      /[?&]v=([a-zA-Z0-9_-]{11})/,
      /youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /embed\/([a-zA-Z0-9_-]{11})/,
      /shorts\/([a-zA-Z0-9_-]{11})/
    ];
    for (const p of patterns) {
      const m = trimmed.match(p);
      if (m) return m[1];
    }
    return trimmed;
  }

  // ==================== 컨페티 ====================
  const confettiCanvas = $('#confetti-canvas');
  const cCtx = confettiCanvas.getContext('2d');
  let confettiPieces = [];
  let confettiRAF = null;

  function resizeConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeConfetti);
  resizeConfetti();

  function launchConfetti(count = 130) {
    const colors = ['#00f0ff', '#ff2e93', '#ffe600', '#39ff88', '#a855f7', '#ffffff'];
    for (let i = 0; i < count; i++) {
      confettiPieces.push({
        x: Math.random() * confettiCanvas.width,
        y: -20 - Math.random() * 140,
        w: 8 + Math.random() * 8,
        h: 5 + Math.random() * 6,
        vx: (Math.random() - 0.5) * 5,
        vy: 3 + Math.random() * 5.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 160 + Math.random() * 80
      });
    }
    if (!confettiRAF) animateConfetti();
  }

  function animateConfetti() {
    cCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiPieces = confettiPieces.filter((p) => p.life > 0 && p.y < confettiCanvas.height + 40);
    for (const p of confettiPieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.06;
      p.rot += p.vRot;
      p.life--;
      cCtx.save();
      cCtx.translate(p.x, p.y);
      cCtx.rotate(p.rot);
      cCtx.fillStyle = p.color;
      cCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      cCtx.restore();
    }
    if (confettiPieces.length > 0) {
      confettiRAF = requestAnimationFrame(animateConfetti);
    } else {
      confettiRAF = null;
    }
  }

  // ==================== 점수판 & 공통 UI ====================
  function renderTopHeader() {
    $('#topbar-title').textContent = data.eventTitle;
    $('#opening-title').textContent = data.eventTitle;
    document.title = `${data.eventTitle} 레크레이션`;

    const metaWrap = $('#opening-meta');
    metaWrap.innerHTML = '';
    const teamNames = data.teams.map((t) => t.name).join(' vs ');
    const metas = [`🏆 ${teamNames}`];
    metas.forEach((m) => {
      const span = document.createElement('span');
      span.className = 'meta-chip';
      span.textContent = m;
      metaWrap.appendChild(span);
    });

    renderScoreboard();
    renderAllQuickScoreBars();
  }

  function renderScoreboard() {
    const wrap = $('#scoreboard');
    wrap.innerHTML = '';
    const maxScore = Math.max(...data.teams.map((t) => t.score));

    data.teams.forEach((team, idx) => {
      const pill = document.createElement('div');
      pill.className = 'team-pill' + (team.score === maxScore && maxScore > 0 ? ' leading' : '');

      pill.innerHTML = `
        <span class="team-dot" style="background:${team.color}"></span>
        <span class="team-name" title="클릭하여 팀명 변경">${team.name}</span>
        <button class="score-mini-btn" data-act="sub5" title="-5점">-5</button>
        <span class="team-score" title="클릭하여 점수 직접 수정">${team.score}</span>
        <button class="score-mini-btn" data-act="add5" title="+5점">+5</button>
        <button class="score-mini-btn" data-act="add10" title="+10점">+10</button>
      `;

      pill.querySelector('.team-name').addEventListener('click', () => {
        const next = prompt('팀 이름을 입력하세요:', team.name);
        if (next && next.trim()) {
          data.teams[idx].name = next.trim();
          saveData();
          renderTopHeader();
          renderRelay();
        }
      });

      pill.querySelector('.team-score').addEventListener('click', () => {
        const input = prompt(`${team.name}의 점수를 직접 입력하세요 (현재 ${team.score}점):`, String(team.score));
        if (input === null) return;
        const parsed = parseInt(input.trim(), 10);
        if (!Number.isNaN(parsed)) {
          data.teams[idx].score = Math.max(0, parsed);
          saveData();
          renderScoreboard();
          SoundFX.click();
          showToast(`✏️ ${team.name} 점수 → ${data.teams[idx].score}점`);
        }
      });

      pill.querySelector('[data-act="sub5"]').addEventListener('click', () => adjustScore(idx, -5));
      pill.querySelector('[data-act="add5"]').addEventListener('click', () => adjustScore(idx, 5));
      pill.querySelector('[data-act="add10"]').addEventListener('click', () => adjustScore(idx, 10));

      wrap.appendChild(pill);
    });
  }

  function adjustScore(teamIdx, delta, playCorrectSfx = false) {
    if (!data.teams[teamIdx]) return;
    data.teams[teamIdx].score = Math.max(0, data.teams[teamIdx].score + delta);
    saveData();
    renderScoreboard();
    if (playCorrectSfx && delta > 0) {
      SoundFX.correct();
      showToast(`🎉 ${data.teams[teamIdx].name} +${delta}점!`);
    } else {
      SoundFX.click();
    }
  }

  function getAutoPointsInfo(gameKey) {
    if (gameKey === 'chosung') {
      const usedHint = !!state.chosungHintShown[state.chosungIdx];
      return {
        points: usedHint ? 10 : 15,
        label: usedHint ? '힌트 사용 자동 배점' : '노힌트 자동 배점',
        qKey: `chosung:${state.chosungIdx}`
      };
    }
    if (gameKey === 'topics') {
      return {
        points: 10,
        label: '성공 자동 배점',
        qKey: `topics:${state.topicsIdx}`
      };
    }
    if (gameKey === 'relay') {
      return {
        points: 15,
        label: '정답 자동 배점',
        qKey: `relay:${state.relayTeamIdx}:${state.relayIdx}`
      };
    }
    if (gameKey === 'music') {
      const lv = state.musicHintLevel[state.musicIdx] || 1;
      const pts = lv >= 5 ? 5 : lv >= 3 ? 10 : 20;
      const lbl = lv >= 5 ? '5초 힌트 자동 배점' : lv >= 3 ? '3초 힌트 자동 배점' : '1초 컷 자동 배점';
      return {
        points: pts,
        label: lbl,
        qKey: `music:${state.musicIdx}`
      };
    }
    if (gameKey === 'hidden') {
      return {
        points: 50,
        label: '대역전 자동 배점',
        qKey: `hidden:${data.hiddenQuiz?.targetIndex ?? 0}`
      };
    }
    return { points: 10, label: '자동 배점', qKey: '' };
  }

  function renderQuickScoreBar(containerId, gameKey) {
    const el = $(containerId);
    if (!el) return;
    const info = getAutoPointsInfo(gameKey);

    const presetMap = {
      chosung: [15, 10],
      topics: [10],
      relay: [15],
      music: [20, 10, 5],
      hidden: [50]
    };
    const presets = presetMap[gameKey] || [10];

    el.innerHTML = '';
    data.teams.forEach((team, idx) => {
      const group = document.createElement('div');
      group.style.cssText =
        'display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:10px; background:#f8faff; border:2px solid ' +
        team.color +
        ';';

      const label = document.createElement('span');
      label.style.cssText =
        'font-weight:900; font-size:0.95rem; color:var(--ink); display:inline-flex; align-items:center; gap:5px; margin-right:2px;';
      label.innerHTML = `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${team.color}"></span>${team.name}`;
      group.appendChild(label);

      presets.forEach((pts) => {
        const btn = document.createElement('button');
        btn.className = 'btn btn-outline btn-sm';
        btn.style.cssText = 'padding:5px 11px; font-size:0.9rem; border-color:' + team.color + ';';
        btn.textContent = `+${pts}`;
        btn.addEventListener('click', () => {
          adjustScore(idx, pts, true);
          state.scoredQuestions[info.qKey] = team.id;
          if (gameKey === 'chosung' && !state.chosungAnswerShown[state.chosungIdx]) {
            state.chosungAnswerShown[state.chosungIdx] = true;
            renderChosung();
          } else if (gameKey === 'music' && !state.musicRevealed[state.musicIdx]) {
            state.musicRevealed[state.musicIdx] = true;
            renderMusic();
          } else if (gameKey === 'hidden' && !state.hiddenRevealed) {
            state.hiddenStage = 2;
            state.hiddenStage1Revealed = true;
            state.hiddenRevealed = true;
            renderHiddenQuiz();
            launchConfetti(100);
          }
        });
        group.appendChild(btn);
      });

      el.appendChild(group);
    });
  }

  function renderAllQuickScoreBars() {
    renderQuickScoreBar('#chosung-score-bar', 'chosung');
    renderQuickScoreBar('#topics-score-bar', 'topics');
    renderQuickScoreBar('#relay-score-bar', 'relay');
    renderQuickScoreBar('#music-score-bar', 'music');
    renderQuickScoreBar('#hidden-score-bar', 'hidden');
  }

  // ==================== 게임별 진행 방법 설명 ====================
  const GAME_INTROS = {
    chosung: {
      round: 'ROUND 1',
      meta: '약 10분 · 10문제',
      icon: '🔤',
      title: '학교 초성 퀴즈',
      subtitle: '고3 선생님이라면 누구나 공감하는 학교·입시 초성 맞히기!',
      rules: [
        '<strong>개인전</strong>으로 진행되며, 정답을 맞힌 분의 <strong>소속팀(남성팀/여성팀)에 점수가 부여</strong>됩니다!',
        '처음에는 <strong>초성만</strong> 화면에 공개됩니다. 정답을 아시는 분은 손을 들고 외쳐주세요!',
        '정답이 안 나올 때는 진행자가 필요 시 <strong>💡 힌트 제시</strong> 버튼(또는 H 키)으로 힌트를 드립니다.',
        '화면을 클릭하거나 Space를 누르면 정답이 공개되고, 팀별 정답 버튼을 눌러 바로 점수를 부여합니다.'
      ],
      scoring: '🏆 배점 안내: 노힌트 정답 +15점  ·  힌트 사용 후 정답 +10점'
    },
    topics: {
      round: 'ROUND 2',
      meta: '약 15분 · 10주제',
      icon: '🗣️',
      title: '줄줄이 말해요',
      subtitle: '주제에 맞는 답을 팀원들이 번갈아 가며 막힘없이 외쳐보세요!',
      rules: [
        '<strong>주제마다 여성팀·남성팀이 번갈아 도전</strong>합니다! (팀당 5주제, 총 10주제)',
        '화면을 클릭하면 <strong>주제가 공개됨과 동시에 타이머가 바로 시작</strong>됩니다!',
        '팀원들이 한 명씩 돌아가며 주제에 맞는 답을 말합니다. <strong>중복·망설임(3초 이상)·오답</strong> 시 땡!',
        '제한 시간 안에 팀원 전원이 막힘없이 성공하면 승리합니다!'
      ],
      scoring: '🏆 배점 안내: 라운드 성공 +10점  ·  센스 만점 답변은 진행자 보너스 점수 가능!'
    },
    relay: {
      round: 'ROUND 3',
      meta: '약 15분 · 팀당 4개 (총 8개)',
      icon: '🎨',
      title: '릴레이 그림',
      subtitle: '정답자는 뒤돌아 서고, 팀원들이 릴레이로 그림을 이어 그려 맞혀요!',
      rules: [
        '<strong>여성팀(4문제) → 남성팀(4문제)</strong> 순서로 진행됩니다.',
        '<strong>정답자는 화면을 등지고 서주세요!</strong> 준비가 끝나면 화면을 클릭해 제시어를 확인합니다.',
        '릴레이 시작 후 <strong>15초마다 교대 알림음</strong>이 울리면 다음 주자가 그림을 이어 그립니다.',
        '제한 시간(60초/90초) 안에 정답자가 제시어를 맞히면 성공!'
      ],
      scoring: '🏆 배점 안내: 제시어 정답 시 +15점 자동 부여'
    },
    music: {
      round: 'ROUND 4',
      meta: '약 18분 · 16곡 (80년대~2007년)',
      icon: '🎵',
      title: '1초 전주 퀴즈',
      subtitle: '추억의 8090~2007년 국민 메가히트곡! 1초만 듣고 맞혀보세요!',
      rules: [
        '<strong>개인전</strong>으로 진행되며, 정답을 맞힌 분의 <strong>소속팀(남성팀/여성팀)에 점수가 부여</strong>됩니다!',
        '먼저 <strong>▶ 1초(20점)</strong>로 전주를 들려드립니다. 제목과 가수를 정확히 외쳐주세요!',
        '못 맞히면 진행자가 <strong>🎧 3초(10점) → 🎧 5초(5점)</strong>를 추가로 들려드릴 수 있습니다.',
        '정답 공개 후에는 <strong>🎶 계속 듣기</strong>로 추억의 노래를 함께 즐겨보세요!'
      ],
      scoring: '🏆 배점 안내: 1초 컷 +20점  ·  3초 힌트 +10점  ·  5초 힌트 +5점'
    },
    hidden: {
      round: 'HIDDEN ROUND',
      meta: '대역전 찬스 · 2단계 퀴즈',
      icon: '👑',
      title: '역사인물 퀴즈',
      subtitle: '1단계 인물 맞히기 → 2단계 6명 중 진짜 얼굴 찾기! 대역전을 노려라!',
      rules: [
        '<strong>1단계</strong>: 먼저 역사 퀴즈를 듣고 <strong>주인공 인물 이름</strong>을 맞힙니다!',
        '<strong>2단계</strong>: 1단계를 맞히면 <strong>6명의 사극 역사 인물 초상화(①~⑥)</strong>가 공개됩니다!',
        '6명 중 <strong>1단계 정답 인물이 몇 번인지</strong> 팀별로 상의해 최종 정답을 맞혀주세요!',
        '정답을 공개하면 6명 전원의 정체와 드라마 제목이 한꺼번에 밝혀집니다!'
      ],
      scoring: '🔥 대역전 배점: 최종 정답 시 +50점 자동 부여!'
    }
  };

  function showGameIntro(gameKey) {
    const info = GAME_INTROS[gameKey];
    if (!info) {
      showView(gameKey);
      return;
    }
    state.introGameKey = gameKey;
    $('#intro-round-badge').textContent = info.round;
    $('#intro-meta-badge').textContent = info.meta;
    $('#intro-icon').textContent = info.icon;
    $('#intro-title').textContent = info.title;
    $('#intro-scoring-box').textContent = info.scoring;

    const listEl = $('#intro-rules-list');
    listEl.innerHTML = '';
    info.rules.forEach((ruleHtml, idx) => {
      const div = document.createElement('div');
      div.className = 'intro-rule-item';
      div.innerHTML = `<span class="intro-rule-num">${idx + 1}</span><span>${ruleHtml}</span>`;
      listEl.appendChild(div);
    });

    showView('intro');
  }

  // ==================== 화면 전환 ====================
  function showView(viewName) {
    // 타이머 및 유튜브 정리
    stopTopicTimer();
    stopRelayTimer();
    stopMusicPlayback();

    state.currentView = viewName;
    $$('.view').forEach((v) => v.classList.remove('active'));
    const target = $(`#view-${viewName}`);
    if (target) target.classList.add('active');

    if (viewName === 'lobby') updateLobbyDoneBadges();
    if (viewName === 'chosung') renderChosung();
    if (viewName === 'topics') renderTopics();
    if (viewName === 'relay') renderRelay();
    if (viewName === 'music') renderMusic();
    if (viewName === 'hidden') renderHiddenQuiz();
    if (viewName === 'finale') renderFinale();
  }

  function updateLobbyDoneBadges() {
    ['chosung', 'topics', 'relay', 'music', 'hidden'].forEach((k) => {
      const tag = $(`#done-${k}`);
      if (tag) tag.style.display = state.done[k] ? 'inline-block' : 'none';
    });
  }

  // ==================== 게임 1: 학교 초성 퀴즈 ====================
  function renderChosung() {
    const list = data.chosung;
    if (!list.length) return;
    state.chosungIdx = Math.max(0, Math.min(state.chosungIdx, list.length - 1));
    const item = list[state.chosungIdx];
    const hintShown = !!state.chosungHintShown[state.chosungIdx];
    const answerShown = !!state.chosungAnswerShown[state.chosungIdx];

    $('#chosung-progress').textContent = `${state.chosungIdx + 1} / ${list.length}`;

    const boxes = $('#chosung-boxes');
    boxes.innerHTML = '';
    item.chosung.split(/\s+/).filter(Boolean).forEach((ch) => {
      const tile = document.createElement('div');
      tile.className = 'chosung-tile';
      tile.textContent = ch;
      boxes.appendChild(tile);
    });

    const hintEl = $('#chosung-hint');
    const ansEl = $('#chosung-answer');
    const guideEl = $('#chosung-click-guide');
    const hintBtn = $('#chosung-btn-hint');

    if (hintShown) {
      hintEl.textContent = `💡 힌트: ${item.hint}`;
      hintEl.style.display = 'block';
      hintBtn.textContent = '🙈 힌트 숨기기';
    } else {
      hintEl.style.display = 'none';
      hintBtn.textContent = '💡 힌트 제시';
    }

    if (answerShown) {
      ansEl.textContent = item.answer;
      ansEl.style.display = 'block';
      guideEl.textContent = '정답 공개 완료! 다시 클릭하거나 Space를 누르면 다음 문제로 이동합니다.';
      if (state.chosungIdx === list.length - 1) state.done.chosung = true;
    } else {
      ansEl.style.display = 'none';
      guideEl.textContent = '화면을 클릭하거나 Space를 누르면 정답이 공개됩니다 (힌트 필요 시 H 키 또는 힌트 제시 버튼)';
    }

    renderDots('#chosung-dots', list.length, state.chosungIdx, (i) => !!state.chosungAnswerShown[i], (i) => {
      state.chosungIdx = i;
      SoundFX.click();
      renderChosung();
    });
    renderQuickScoreBar('#chosung-score-bar', 'chosung');
  }

  function advanceChosungStep() {
    if (!state.chosungAnswerShown[state.chosungIdx]) {
      state.chosungAnswerShown[state.chosungIdx] = true;
      SoundFX.reveal();
      renderChosung();
    } else if (state.chosungIdx < data.chosung.length - 1) {
      state.chosungIdx++;
      SoundFX.click();
      renderChosung();
    }
  }

  function toggleChosungHint() {
    state.chosungHintShown[state.chosungIdx] = !state.chosungHintShown[state.chosungIdx];
    SoundFX.click();
    renderChosung();
  }

  // ==================== 게임 2: 줄줄이 말해요 ====================
  function renderTopics() {
    const list = data.topics;
    if (!list.length) return;
    state.topicsIdx = Math.max(0, Math.min(state.topicsIdx, list.length - 1));
    const revealed = !!state.topicsRevealed[state.topicsIdx];

    $('#topics-progress').textContent = `${state.topicsIdx + 1} / ${list.length}`;
    $('#topics-blind').style.display = revealed ? 'none' : 'block';
    const disp = $('#topics-display');
    disp.style.display = revealed ? 'block' : 'none';
    disp.textContent = `"${list[state.topicsIdx]}"`;

    updateTopicTimerUI();
    renderDots('#topics-dots', list.length, state.topicsIdx, (i) => !!state.topicsRevealed[i], (i) => {
      stopTopicTimer();
      state.topicsIdx = i;
      state.topicRemaining = state.topicDuration;
      SoundFX.click();
      renderTopics();
    });
    renderQuickScoreBar('#topics-score-bar', 'topics');
  }

  function revealTopic() {
    if (!state.topicsRevealed[state.topicsIdx]) {
      state.topicsRevealed[state.topicsIdx] = true;
      if (state.topicsIdx === data.topics.length - 1) state.done.topics = true;
      SoundFX.reveal();
      renderTopics();
      if (!state.topicTimerId) {
        state.topicRemaining = state.topicDuration;
        toggleTopicTimer();
      }
    }
  }

  function updateTopicTimerUI() {
    const el = $('#topics-timer-digits');
    el.textContent = `${state.topicRemaining}초`;
    el.classList.toggle('urgent', state.topicRemaining <= 3 && state.topicRemaining > 0);
    $('#topics-timer-start').textContent = state.topicTimerId ? '⏸ 일시정지' : '▶ 시작';
  }

  function stopTopicTimer() {
    if (state.topicTimerId) {
      clearInterval(state.topicTimerId);
      state.topicTimerId = null;
    }
    updateTopicTimerUI();
  }

  function toggleTopicTimer() {
    if (state.topicTimerId) {
      stopTopicTimer();
      return;
    }
    if (state.topicRemaining <= 0) state.topicRemaining = state.topicDuration;
    SoundFX.click();
    state.topicTimerId = setInterval(() => {
      state.topicRemaining--;
      if (state.topicRemaining > 0 && state.topicRemaining <= 3) {
        SoundFX.tick(true);
      } else if (state.topicRemaining > 3) {
        SoundFX.tick(false);
      } else {
        stopTopicTimer();
        SoundFX.timeUp();
        showToast('⏰ 시간 종료!');
      }
      updateTopicTimerUI();
    }, 1000);
    updateTopicTimerUI();
  }

  // ==================== 게임 3: 릴레이 그림 ====================
  function getRelayTeamOrder() {
    // data.relay에 등장한 팀 순서대로 정렬 (기본: 여성팀 → 남성팀)
    const seen = [];
    data.relay.forEach((r) => {
      if (r.team && !seen.includes(r.team)) seen.push(r.team);
    });
    if (seen.length === 0) return data.teams.slice(0, 2).map((t) => t.name);
    return seen;
  }

  function getRelayItemsForTeam(tabIdx) {
    const order = getRelayTeamOrder();
    const teamName = order[tabIdx];
    const matched = data.relay.filter((r) => r.team === teamName);
    if (matched.length > 0) return matched;
    const half = Math.ceil(data.relay.length / 2);
    return tabIdx === 0 ? data.relay.slice(0, half) : data.relay.slice(half);
  }

  function getActiveRelayScoreTeamIdx() {
    const order = getRelayTeamOrder();
    const teamName = order[state.relayTeamIdx];
    const idx = data.teams.findIndex((t) => t.name === teamName);
    return idx >= 0 ? idx : 0;
  }

  function renderRelay() {
    // 팀 탭 (data.relay 출제 순서대로: 여성팀 → 남성팀)
    const tabWrap = $('#relay-team-tabs');
    tabWrap.innerHTML = '';
    const relayTeams = getRelayTeamOrder();
    state.relayTeamIdx = Math.max(0, Math.min(state.relayTeamIdx, relayTeams.length - 1));

    relayTeams.forEach((teamName, idx) => {
      const btn = document.createElement('button');
      btn.className = 'team-tab' + (state.relayTeamIdx === idx ? ' active' : '');
      btn.textContent = `${teamName} 세트 (${getRelayItemsForTeam(idx).length}개)`;
      btn.addEventListener('click', () => {
        stopRelayTimer();
        state.relayTeamIdx = idx;
        state.relayIdx = 0;
        state.relayVisible = false;
        state.relayRemaining = state.relayDuration;
        SoundFX.click();
        renderRelay();
      });
      tabWrap.appendChild(btn);
    });

    const items = getRelayItemsForTeam(state.relayTeamIdx);
    if (!items.length) return;
    state.relayIdx = Math.max(0, Math.min(state.relayIdx, items.length - 1));
    const item = items[state.relayIdx];

    $('#relay-progress').textContent = `${relayTeams[state.relayTeamIdx] || ''} ${state.relayIdx + 1} / ${items.length}`;
    $('#relay-blind').style.display = state.relayVisible ? 'none' : 'flex';
    $('#relay-revealed').style.display = state.relayVisible ? 'block' : 'none';
    $('#relay-category').textContent = item.category || '제시어';
    $('#relay-word').textContent = item.word;

    updateRelayTimerUI();
    renderDots('#relay-dots', items.length, state.relayIdx, () => false, (i) => {
      stopRelayTimer();
      state.relayIdx = i;
      state.relayVisible = false;
      state.relayRemaining = state.relayDuration;
      SoundFX.click();
      renderRelay();
    });
    renderQuickScoreBar('#relay-score-bar', 'relay');
  }

  function toggleRelayVisibility() {
    state.relayVisible = !state.relayVisible;
    if (state.relayVisible) {
      SoundFX.reveal();
      if (state.relayTeamIdx === 1 && state.relayIdx === getRelayItemsForTeam(1).length - 1) {
        state.done.relay = true;
      }
    } else {
      SoundFX.click();
    }
    renderRelay();
  }

  function updateRelayTimerUI() {
    const el = $('#relay-timer-digits');
    el.textContent = `${state.relayRemaining}초`;
    el.classList.toggle('urgent', state.relayRemaining <= 5 && state.relayRemaining > 0);
    $('#relay-timer-start').textContent = state.relayTimerId ? '⏸ 일시정지' : '▶ 릴레이 시작';
  }

  function stopRelayTimer() {
    if (state.relayTimerId) {
      clearInterval(state.relayTimerId);
      state.relayTimerId = null;
    }
    $('#relay-switch-banner').style.display = 'none';
    updateRelayTimerUI();
  }

  function toggleRelayTimer() {
    if (state.relayTimerId) {
      stopRelayTimer();
      return;
    }
    if (state.relayRemaining <= 0) state.relayRemaining = state.relayDuration;
    SoundFX.click();
    state.relayTimerId = setInterval(() => {
      state.relayRemaining--;
      const elapsed = state.relayDuration - state.relayRemaining;
      if (state.relayRemaining > 0 && elapsed > 0 && elapsed % 15 === 0) {
        SoundFX.relaySwitch();
        const banner = $('#relay-switch-banner');
        banner.style.display = 'inline-block';
        setTimeout(() => {
          banner.style.display = 'none';
        }, 2800);
      } else if (state.relayRemaining > 0 && state.relayRemaining <= 5) {
        SoundFX.tick(true);
      } else if (state.relayRemaining <= 0) {
        stopRelayTimer();
        SoundFX.timeUp();
        showToast('⏰ 릴레이 시간 종료! 정답을 외쳐주세요!');
      }
      updateRelayTimerUI();
    }, 1000);
    updateRelayTimerUI();
  }

  // ==================== 게임 4: 1초 전주 퀴즈 (YouTube IFrame API) ====================
  let ytPlayer = null;
  let ytReady = false;
  let pendingPlay = null; // { videoId, startSec, durationMs, onDone }
  let snippetStopTimer = null;

  function initYouTubeAPI() {
    if (window.location.protocol === 'file:') {
      $('#file-protocol-warning').style.display = 'block';
    }
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  }

  window.onYouTubeIframeAPIReady = function () {
    ytPlayer = new YT.Player('yt-player', {
      height: '180',
      width: '320',
      playerVars: {
        autoplay: 0,
        controls: 1,
        rel: 0,
        modestbranding: 1,
        origin: window.location.origin !== 'null' ? window.location.origin : undefined
      },
      events: {
        onReady: () => {
          ytReady = true;
          if (pendingPlay) {
            const p = pendingPlay;
            playYouTubeClip(p.videoId, p.startSec, p.durationMs);
          }
        },
        onStateChange: (event) => {
          if (event.data === YT.PlayerState.PLAYING) {
            $('#music-eq').classList.add('playing');
            if (pendingPlay && pendingPlay.durationMs) {
              const dur = pendingPlay.durationMs;
              const secLabel = (dur / 1000).toFixed(0);
              $('#music-status').textContent = `🎵 ${secLabel}초 전주 재생 중...`;
              clearTimeout(snippetStopTimer);
              snippetStopTimer = setTimeout(() => {
                stopMusicPlayback(`⏹ ${secLabel}초 재생 완료! 정답을 맞혀보세요.`);
              }, dur);
              pendingPlay = null;
            } else {
              $('#music-status').textContent = '🎶 노래 재생 중...';
            }
          } else if (event.data === YT.PlayerState.PAUSED || event.data === YT.PlayerState.ENDED) {
            $('#music-eq').classList.remove('playing');
          }
        },
        onError: (event) => {
          clearTimeout(snippetStopTimer);
          pendingPlay = null;
          $('#music-eq').classList.remove('playing');
          $('#music-status').innerHTML =
            `⚠️ 유튜브 임베드 제한(코드 ${event.data})이 발생했습니다. <strong>'↗️ 유튜브 새 탭'</strong>으로 재생하거나 설정에서 다른 영상 링크로 바꿔주세요.`;
          showToast('⚠️ 이 영상은 임베드가 차단되어 새 탭 재생이 필요합니다.');
        }
      }
    });
  };

  function playYouTubeClip(videoId, startSec = 0, durationMs = 1000) {
    clearTimeout(snippetStopTimer);
    const id = extractYouTubeId(videoId);
    if (!id) {
      $('#music-status').textContent = '⚠️ 유튜브 영상 ID가 비어 있습니다. 설정에서 입력해주세요.';
      return;
    }

    pendingPlay = { videoId: id, startSec: Number(startSec) || 0, durationMs };
    $('#music-status').textContent = '⏳ 음원 불러오는 중...';

    if (!ytReady || !ytPlayer) {
      $('#music-status').textContent = '⏳ 유튜브 플레이어 준비 중... (인터넷 연결을 확인해 주세요)';
      return;
    }

    try {
      ytPlayer.loadVideoById({
        videoId: id,
        startSeconds: Number(startSec) || 0
      });
    } catch {
      $('#music-status').textContent = '⚠️ 재생을 시작하지 못했습니다. 유튜브 새 탭 버튼을 이용해 주세요.';
    }
  }

  function stopMusicPlayback(statusMsg) {
    clearTimeout(snippetStopTimer);
    pendingPlay = null;
    $('#music-eq').classList.remove('playing');
    if (ytReady && ytPlayer && typeof ytPlayer.pauseVideo === 'function') {
      try {
        ytPlayer.pauseVideo();
      } catch {}
    }
    if (statusMsg && $('#music-status')) {
      $('#music-status').textContent = statusMsg;
    }
  }

  function renderMusic() {
    const list = data.music;
    if (!list.length) return;
    state.musicIdx = Math.max(0, Math.min(state.musicIdx, list.length - 1));
    const item = list[state.musicIdx];
    const revealed = !!state.musicRevealed[state.musicIdx];

    $('#music-progress').textContent = `${state.musicIdx + 1} / ${list.length}`;
    $('#music-era').textContent = `${item.era} · ${state.musicIdx + 1}번 곡`;
    $('#music-status').textContent = '버튼을 눌러 1초 전주를 재생하세요';

    const ansBox = $('#music-answer-box');
    const ytHost = $('#yt-player-host');

    if (revealed) {
      ansBox.style.display = 'block';
      $('#music-answer-title').textContent = item.title;
      $('#music-answer-artist').textContent = `${item.artist} (${item.era})`;
      ytHost.className = 'yt-visible-wrap';
      if (state.musicIdx === list.length - 1) state.done.music = true;
    } else {
      ansBox.style.display = 'none';
      ytHost.className = 'yt-hidden-wrap';
    }

    renderDots('#music-dots', list.length, state.musicIdx, (i) => !!state.musicRevealed[i], (i) => {
      stopMusicPlayback();
      state.musicIdx = i;
      SoundFX.click();
      renderMusic();
    });
    renderQuickScoreBar('#music-score-bar', 'music');
  }

  function revealMusicAnswer() {
    if (!state.musicRevealed[state.musicIdx]) {
      state.musicRevealed[state.musicIdx] = true;
      SoundFX.reveal();
      renderMusic();
    }
  }

  // ==================== 히든 라운드: 2단계 역사인물 퀴즈 ====================
  function renderHiddenQuiz() {
    const hq = data.hiddenQuiz || DEFAULT_DATA.hiddenQuiz;
    const choices = hq.choices || [];
    if (!choices.length) return;
    const targetIdx = Math.max(0, Math.min(hq.targetIndex ?? 0, choices.length - 1));
    const target = choices[targetIdx];
    const fallbackTarget = DEFAULT_DATA.hiddenQuiz.choices[targetIdx];
    const stage1Q =
      target.stage1Question ||
      fallbackTarget?.stage1Question ||
      `${target.era}의 주인공은?`;

    // 진행자 출제 인물 드롭다운 (정답 번호 스포일러 방지를 위해 번호 숨김 + 가나다순 정렬)
    // 1단계 정답 공개 전에는 화면 스포일러 방지를 위해 드롭다운 숨김
    const picker = $('#hidden-target-picker');
    const sel = $('#hidden-target-select');
    sel.innerHTML = '';
    choices
      .map((c, i) => ({ name: c.name, idx: i }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
      .forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.idx;
        opt.textContent = item.name;
        if (item.idx === targetIdx) opt.selected = true;
        sel.appendChild(opt);
      });
    if (picker) {
      picker.style.visibility =
        state.hiddenStage === 1 && !state.hiddenStage1Revealed ? 'hidden' : 'visible';
    }

    const stepPill = $('#hidden-step-pill');
    const banner = $('#hidden-question-banner');
    const stage1Card = $('#hidden-stage1-card');
    const grid = $('#hidden-grid');
    const bottomRevealBtn = $('#hidden-btn-reveal');

    if (state.hiddenStage === 1) {
      if (stepPill) stepPill.textContent = 'STEP 1 / 2';
      banner.innerHTML = `STEP 1 · Q. <span>${stage1Q}</span>`;
      stage1Card.style.display = 'flex';
      grid.style.display = 'none';

      $('#hidden-stage1-question').textContent = stage1Q;
      const answerBox = $('#hidden-stage1-answer-box');
      const stage1RevealBtn = $('#hidden-btn-stage1-reveal');
      const toStage2Btn = $('#hidden-btn-to-stage2');

      if (state.hiddenStage1Revealed) {
        answerBox.innerHTML = `<div class="hidden-stage1-answer">🎉 정답: ${target.name}</div>`;
        stage1RevealBtn.style.display = 'none';
        toStage2Btn.style.display = 'inline-flex';
        bottomRevealBtn.textContent = '▶ 2단계로';
      } else {
        answerBox.innerHTML = `<div class="hidden-stage1-prompt">정답을 맞히면 2단계 사진 퀴즈가 열립니다! (클릭 또는 Space)</div>`;
        stage1RevealBtn.style.display = 'inline-flex';
        toStage2Btn.style.display = 'none';
        bottomRevealBtn.textContent = '✨ 1단계 정답 공개';
      }
    } else {
      if (stepPill) stepPill.textContent = 'STEP 2 / 2';
      banner.innerHTML = `STEP 2 · Q. 다음 6명 중 <span>「${target.name}」</span>은 몇 번일까요?`;
      stage1Card.style.display = 'none';
      grid.style.display = 'grid';
      bottomRevealBtn.textContent = '✨ 정답 공개';

      // 6개 선택지 카드
      grid.innerHTML = '';
      choices.forEach((item, idx) => {
        const card = document.createElement('div');
        let cls = 'hidden-choice-card';
        if (state.hiddenRevealed) {
          if (idx === targetIdx) cls += ' correct';
          else cls += ' dimmed';
        } else if (state.hiddenSelectedIdx === idx) {
          cls += ' selected';
        }
        card.className = cls;

        card.innerHTML = `
          <span class="hidden-num-badge">${idx + 1}</span>
          ${state.hiddenRevealed && idx === targetIdx ? '<span class="hidden-answer-tag">🎉 정답!</span>' : ''}
          <div class="hidden-img-wrap">
            <img src="${item.image}" alt="보기 ${idx + 1}번" />
          </div>
          ${
            state.hiddenRevealed
              ? `<div class="hidden-caption"><div class="hidden-caption-name">${item.name}</div><div class="hidden-caption-drama">${item.drama} · ${item.era}</div></div>`
              : ''
          }
        `;

        card.addEventListener('click', () => {
          if (state.hiddenRevealed) return;
          state.hiddenSelectedIdx = idx;
          SoundFX.click();
          renderHiddenQuiz();
        });

        grid.appendChild(card);
      });
    }

    if (state.hiddenRevealed) state.done.hidden = true;
    renderQuickScoreBar('#hidden-score-bar', 'hidden');
  }

  // ==================== 5. 최종 우승 시상식 ====================
  function renderFinale() {
    const sorted = [...data.teams].sort((a, b) => b.score - a.score);
    const isTie = sorted.length > 1 && sorted[0].score === sorted[1].score;
    $('#finale-winner').textContent = isTie
      ? `🤝 공동 우승! (${sorted.filter((t) => t.score === sorted[0].score).map((t) => t.name).join(' · ')})`
      : `🎉 ${sorted[0].name} 최종 우승!`;

    const listEl = $('#finale-ranking');
    listEl.innerHTML = '';
    sorted.forEach((team, idx) => {
      const row = document.createElement('div');
      row.className = 'ranking-row' + (idx === 0 ? ' first' : '');
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}위`;
      row.innerHTML = `
        <span>${medal} &nbsp;${team.name}</span>
        <span>${team.score}점</span>
      `;
      listEl.appendChild(row);
    });

    SoundFX.fanfare();
    launchConfetti(180);
  }

  // ==================== 공통 번호 도트 ====================
  function renderDots(containerSel, count, activeIdx, isDoneFn, onSelect) {
    const wrap = $(containerSel);
    wrap.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const btn = document.createElement('button');
      btn.className = 'num-dot' + (i === activeIdx ? ' active' : isDoneFn(i) ? ' revealed' : '');
      btn.textContent = i + 1;
      btn.addEventListener('click', () => onSelect(i));
      wrap.appendChild(btn);
    }
  }

  // ==================== 진행자 설정 모달 ====================
  function openSettings() {
    $('#settings-modal').classList.add('open');
    renderSettingsTab(state.settingsTab);
  }

  function closeSettings() {
    stopMusicPlayback();
    $('#settings-modal').classList.remove('open');
  }

  function renderSettingsTab(tab) {
    state.settingsTab = tab;
    $$('#settings-tabs .modal-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });

    const body = $('#settings-body');
    body.innerHTML = '';

    if (tab === 'general') {
      body.innerHTML = `
        <div class="form-group">
          <label>행사 제목</label>
          <input class="input" id="set-title" value="${escapeAttr(data.eventTitle)}" />
        </div>
        <div class="form-group">
          <label>부제목</label>
          <input class="input" id="set-subtitle" value="${escapeAttr(data.eventSubtitle)}" />
        </div>
        <div class="form-group">
          <label>팀 구성 및 점수 (최대 4팀)</label>
          <div class="editor-list" id="set-teams-list"></div>
          <div style="margin-top:10px; display:flex; gap:8px;">
            <button class="btn btn-outline btn-sm" id="btn-add-team">+ 팀 추가</button>
            <button class="btn btn-outline btn-sm" id="btn-reset-scores">점수 모두 0점으로 초기화</button>
          </div>
        </div>
      `;

      const teamList = $('#set-teams-list');
      const renderTeamRows = () => {
        teamList.innerHTML = '';
        data.teams.forEach((t, i) => {
          const row = document.createElement('div');
          row.className = 'editor-row';
          row.style.gridTemplateColumns = '40px 1fr 90px 70px 64px';
          row.innerHTML = `
            <span class="row-idx">${i + 1}</span>
            <input class="input" data-f="name" value="${escapeAttr(t.name)}" placeholder="팀명" />
            <input class="input" type="number" data-f="score" value="${t.score}" placeholder="점수" />
            <input class="input" type="color" data-f="color" value="${t.color}" style="height:40px;padding:4px;" />
            <button class="btn btn-coral btn-sm" data-del="${i}" ${data.teams.length <= 2 ? 'disabled style="opacity:0.4"' : ''}>삭제</button>
          `;
          row.querySelector('[data-f="name"]').addEventListener('input', (e) => (data.teams[i].name = e.target.value));
          row.querySelector('[data-f="score"]').addEventListener('input', (e) => (data.teams[i].score = Number(e.target.value) || 0));
          row.querySelector('[data-f="color"]').addEventListener('input', (e) => (data.teams[i].color = e.target.value));
          row.querySelector(`[data-del="${i}"]`).addEventListener('click', () => {
            if (data.teams.length > 2) {
              data.teams.splice(i, 1);
              renderTeamRows();
            }
          });
          teamList.appendChild(row);
        });
      };
      renderTeamRows();

      $('#set-title').addEventListener('input', (e) => (data.eventTitle = e.target.value));
      $('#set-subtitle').addEventListener('input', (e) => (data.eventSubtitle = e.target.value));
      $('#btn-add-team').addEventListener('click', () => {
        if (data.teams.length >= 4) return showToast('최대 4팀까지 추가할 수 있습니다.');
        const palette = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24'];
        data.teams.push({
          id: 'team_' + Date.now(),
          name: `${data.teams.length + 1}팀`,
          color: palette[data.teams.length % palette.length],
          score: 0
        });
        renderTeamRows();
      });
      $('#btn-reset-scores').addEventListener('click', () => {
        data.teams.forEach((t) => (t.score = 0));
        renderTeamRows();
        showToast('모든 팀 점수가 0점으로 초기화되었습니다.');
      });
    }

    if (tab === 'chosung') {
      const list = document.createElement('div');
      list.className = 'editor-list';
      data.chosung.forEach((item, i) => {
        const row = document.createElement('div');
        row.className = 'editor-row cols-chosung';
        row.innerHTML = `
          <span class="row-idx">${i + 1}</span>
          <input class="input" value="${escapeAttr(item.chosung)}" placeholder="초성 (예: ㄱ ㅁ ㅅ)" />
          <input class="input" value="${escapeAttr(item.answer)}" placeholder="정답" />
          <input class="input" value="${escapeAttr(item.hint)}" placeholder="힌트" />
        `;
        const inputs = row.querySelectorAll('input');
        inputs[0].addEventListener('input', (e) => (data.chosung[i].chosung = e.target.value));
        inputs[1].addEventListener('input', (e) => (data.chosung[i].answer = e.target.value));
        inputs[2].addEventListener('input', (e) => (data.chosung[i].hint = e.target.value));
        list.appendChild(row);
      });
      body.appendChild(list);
    }

    if (tab === 'topics') {
      const list = document.createElement('div');
      list.className = 'editor-list';
      data.topics.forEach((topic, i) => {
        const row = document.createElement('div');
        row.className = 'editor-row cols-topic';
        row.innerHTML = `
          <span class="row-idx">${i + 1}</span>
          <input class="input" value="${escapeAttr(topic)}" placeholder="주제 입력" />
        `;
        row.querySelector('input').addEventListener('input', (e) => (data.topics[i] = e.target.value));
        list.appendChild(row);
      });
      body.appendChild(list);
    }

    if (tab === 'relay') {
      const list = document.createElement('div');
      list.className = 'editor-list';
      data.relay.forEach((item, i) => {
        const row = document.createElement('div');
        row.className = 'editor-row cols-relay';
        row.innerHTML = `
          <span class="row-idx">${i + 1}</span>
          <input class="input" value="${escapeAttr(item.team)}" placeholder="팀명" />
          <input class="input" value="${escapeAttr(item.category)}" placeholder="카테고리" />
          <input class="input" value="${escapeAttr(item.word)}" placeholder="제시어" />
        `;
        const inputs = row.querySelectorAll('input');
        inputs[0].addEventListener('input', (e) => (data.relay[i].team = e.target.value));
        inputs[1].addEventListener('input', (e) => (data.relay[i].category = e.target.value));
        inputs[2].addEventListener('input', (e) => (data.relay[i].word = e.target.value));
        list.appendChild(row);
      });
      body.appendChild(list);
    }

    if (tab === 'music') {
      const info = document.createElement('p');
      info.style.cssText = 'color:var(--text-muted);font-size:0.9rem;margin-bottom:12px;';
      info.textContent = '유튜브 주소(URL) 또는 11자리 영상 ID를 입력하고 "테스트" 버튼으로 1초 전주를 미리 확인하세요. (시작 초를 조절해 앞부분 공백을 건너뛸 수 있습니다)';
      body.appendChild(info);

      const list = document.createElement('div');
      list.className = 'editor-list';
      data.music.forEach((item, i) => {
        const row = document.createElement('div');
        row.className = 'editor-row cols-music';
        row.innerHTML = `
          <span class="row-idx">${i + 1}</span>
          <input class="input" value="${escapeAttr(item.era)}" placeholder="연도" />
          <input class="input" value="${escapeAttr(item.title)}" placeholder="제목" />
          <input class="input" value="${escapeAttr(item.artist)}" placeholder="가수" />
          <input class="input" value="${escapeAttr(item.youtubeId)}" placeholder="YouTube URL 또는 ID" />
          <input class="input" type="number" min="0" value="${item.startSec || 0}" placeholder="시작초" title="시작 초(초)" />
          <button class="btn btn-gold btn-sm">▶ 테스트</button>
        `;
        const inputs = row.querySelectorAll('input');
        inputs[0].addEventListener('input', (e) => (data.music[i].era = e.target.value));
        inputs[1].addEventListener('input', (e) => (data.music[i].title = e.target.value));
        inputs[2].addEventListener('input', (e) => (data.music[i].artist = e.target.value));
        inputs[3].addEventListener('input', (e) => (data.music[i].youtubeId = extractYouTubeId(e.target.value)));
        inputs[4].addEventListener('input', (e) => (data.music[i].startSec = Number(e.target.value) || 0));
        row.querySelector('button').addEventListener('click', () => {
          playYouTubeClip(data.music[i].youtubeId, data.music[i].startSec, 1500);
          showToast(`🎵 [${i + 1}번] ${data.music[i].title} 1.5초 테스트 재생`);
        });
        list.appendChild(row);
      });
      body.appendChild(list);
    }
  }

  function escapeAttr(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ==================== 이벤트 바인딩 ====================
  function bindEvents() {
    // 헤더 & 네비게이션
    $('#btn-home').addEventListener('click', () => {
      SoundFX.click();
      showView('lobby');
    });
    $('#btn-start-show').addEventListener('click', () => {
      SoundFX.reveal();
      showView('lobby');
    });
    $('#btn-back-opening').addEventListener('click', () => {
      SoundFX.click();
      showView('opening');
    });
    $('#btn-go-finale').addEventListener('click', () => {
      showView('finale');
    });
    $('#btn-secret-hidden').addEventListener('click', () => {
      SoundFX.reveal();
      showView('hidden');
    });
    $('#btn-finale-confetti').addEventListener('click', () => {
      SoundFX.fanfare();
      launchConfetti(180);
    });

    $$('[data-back-lobby]').forEach((btn) =>
      btn.addEventListener('click', () => {
        SoundFX.click();
        showView('lobby');
      })
    );

    $$('.game-card').forEach((card) => {
      card.addEventListener('click', () => {
        SoundFX.click();
        if (card.dataset.game === 'hidden') {
          showView('hidden');
        } else {
          showGameIntro(card.dataset.game);
        }
      });
    });

    $('#btn-intro-start').addEventListener('click', () => {
      SoundFX.reveal();
      showView(state.introGameKey);
    });

    $$('[data-show-intro]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        showGameIntro(btn.dataset.showIntro);
      });
    });

    $('#btn-sfx-toggle').addEventListener('click', () => {
      const muted = SoundFX.toggleMute();
      $('#btn-sfx-toggle').textContent = muted ? '🔇 음소거' : '🔊 효과음';
    });

    $('#btn-fullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    // 설정 모달
    $('#btn-settings').addEventListener('click', openSettings);
    $('#btn-open-settings-hero').addEventListener('click', openSettings);
    $('#btn-close-settings').addEventListener('click', closeSettings);
    $('#btn-save-settings').addEventListener('click', () => {
      saveData();
      renderTopHeader();
      if (state.currentView === 'chosung') renderChosung();
      if (state.currentView === 'topics') renderTopics();
      if (state.currentView === 'relay') renderRelay();
      if (state.currentView === 'music') renderMusic();
      closeSettings();
      showToast('💾 설정이 저장되었습니다!');
    });

    $$('#settings-tabs .modal-tab').forEach((tab) => {
      tab.addEventListener('click', () => renderSettingsTab(tab.dataset.tab));
    });

    $('#btn-reset-default').addEventListener('click', () => {
      if (confirm('모든 문제와 점수를 기본값으로 초기화할까요?')) {
        data = cloneDefault();
        saveData();
        renderTopHeader();
        renderSettingsTab(state.settingsTab);
        showToast('↺ 기본값으로 초기화되었습니다.');
      }
    });

    $('#btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '해단식_레크레이션_설정.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    $('#input-import-json').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          data = { ...cloneDefault(), ...parsed };
          saveData();
          renderTopHeader();
          renderSettingsTab(state.settingsTab);
          showToast('📥 설정 파일을 불러왔습니다!');
        } catch {
          showToast('⚠️ 올바른 JSON 파일이 아닙니다.');
        }
      };
      reader.readAsText(file);
    });

    // 게임 1: 초성 퀴즈
    $('#chosung-stage').addEventListener('click', advanceChosungStep);
    $('#chosung-btn-hint').addEventListener('click', toggleChosungHint);
    $('#chosung-btn-answer').addEventListener('click', () => {
      state.chosungAnswerShown[state.chosungIdx] = true;
      SoundFX.reveal();
      renderChosung();
    });
    $('#chosung-btn-wrong').addEventListener('click', () => SoundFX.wrong());
    $('#chosung-prev').addEventListener('click', () => {
      if (state.chosungIdx > 0) {
        state.chosungIdx--;
        SoundFX.click();
        renderChosung();
      }
    });
    $('#chosung-next').addEventListener('click', () => {
      if (state.chosungIdx < data.chosung.length - 1) {
        state.chosungIdx++;
        SoundFX.click();
        renderChosung();
      }
    });

    // 게임 2: 줄줄이 말해요
    $('#topics-stage').addEventListener('click', (e) => {
      if (e.target.closest('#topics-timer-panel')) return;
      revealTopic();
    });
    $('#topics-btn-reveal').addEventListener('click', revealTopic);
    $('#topics-btn-ok').addEventListener('click', () => SoundFX.correct());
    $('#topics-btn-fail').addEventListener('click', () => SoundFX.wrong());
    $('#topics-timer-start').addEventListener('click', toggleTopicTimer);
    $('#topics-timer-reset').addEventListener('click', () => {
      stopTopicTimer();
      state.topicRemaining = state.topicDuration;
      updateTopicTimerUI();
    });
    $$('[data-topic-sec]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTopicTimer();
        state.topicDuration = Number(b.dataset.topicSec);
        state.topicRemaining = state.topicDuration;
        updateTopicTimerUI();
      });
    });
    $('#topics-prev').addEventListener('click', () => {
      if (state.topicsIdx > 0) {
        stopTopicTimer();
        state.topicsIdx--;
        state.topicRemaining = state.topicDuration;
        SoundFX.click();
        renderTopics();
      }
    });
    $('#topics-next').addEventListener('click', () => {
      if (state.topicsIdx < data.topics.length - 1) {
        stopTopicTimer();
        state.topicsIdx++;
        state.topicRemaining = state.topicDuration;
        SoundFX.click();
        renderTopics();
      }
    });

    // 게임 3: 릴레이 그림
    $('#relay-stage').addEventListener('click', (e) => {
      if (e.target.closest('#relay-timer-panel')) return;
      toggleRelayVisibility();
    });
    $('#relay-btn-toggle').addEventListener('click', toggleRelayVisibility);
    $('#relay-btn-correct').addEventListener('click', () => {
      stopRelayTimer();
      const info = getAutoPointsInfo('relay');
      const scoreTeamIdx = getActiveRelayScoreTeamIdx();
      adjustScore(scoreTeamIdx, info.points, true);
      state.scoredQuestions[info.qKey] = data.teams[scoreTeamIdx]?.id;
      renderQuickScoreBar('#relay-score-bar', 'relay');
      launchConfetti(60);
    });
    $('#relay-timer-start').addEventListener('click', toggleRelayTimer);
    $('#relay-timer-reset').addEventListener('click', () => {
      stopRelayTimer();
      state.relayRemaining = state.relayDuration;
      updateRelayTimerUI();
    });
    $$('[data-relay-sec]').forEach((b) => {
      b.addEventListener('click', () => {
        stopRelayTimer();
        state.relayDuration = Number(b.dataset.relaySec);
        state.relayRemaining = state.relayDuration;
        updateRelayTimerUI();
      });
    });
    $('#relay-prev').addEventListener('click', () => {
      if (state.relayIdx > 0) {
        stopRelayTimer();
        state.relayIdx--;
        state.relayVisible = false;
        state.relayRemaining = state.relayDuration;
        SoundFX.click();
        renderRelay();
      }
    });
    $('#relay-next').addEventListener('click', () => {
      const items = getRelayItemsForTeam(state.relayTeamIdx);
      const relayTeams = getRelayTeamOrder();
      if (state.relayIdx < items.length - 1) {
        stopRelayTimer();
        state.relayIdx++;
        state.relayVisible = false;
        state.relayRemaining = state.relayDuration;
        SoundFX.click();
        renderRelay();
      } else if (state.relayTeamIdx < relayTeams.length - 1) {
        stopRelayTimer();
        state.relayTeamIdx++;
        state.relayIdx = 0;
        state.relayVisible = false;
        state.relayRemaining = state.relayDuration;
        SoundFX.click();
        renderRelay();
      }
    });

    // 게임 4: 1초 전주 퀴즈
    $('#music-play-1s').addEventListener('click', () => {
      const item = data.music[state.musicIdx];
      state.musicHintLevel[state.musicIdx] = Math.max(state.musicHintLevel[state.musicIdx] || 1, 1);
      renderQuickScoreBar('#music-score-bar', 'music');
      playYouTubeClip(item.youtubeId, item.startSec, 1000);
    });
    $('#music-play-3s').addEventListener('click', () => {
      const item = data.music[state.musicIdx];
      state.musicHintLevel[state.musicIdx] = Math.max(state.musicHintLevel[state.musicIdx] || 1, 3);
      renderQuickScoreBar('#music-score-bar', 'music');
      playYouTubeClip(item.youtubeId, item.startSec, 3000);
    });
    $('#music-play-5s').addEventListener('click', () => {
      const item = data.music[state.musicIdx];
      state.musicHintLevel[state.musicIdx] = Math.max(state.musicHintLevel[state.musicIdx] || 1, 5);
      renderQuickScoreBar('#music-score-bar', 'music');
      playYouTubeClip(item.youtubeId, item.startSec, 5000);
    });
    $('#music-play-full').addEventListener('click', () => {
      const item = data.music[state.musicIdx];
      playYouTubeClip(item.youtubeId, item.startSec, null);
    });
    $('#music-stop').addEventListener('click', () => stopMusicPlayback('⏹ 정지됨'));
    $('#music-btn-reveal').addEventListener('click', revealMusicAnswer);
    $('#music-btn-wrong').addEventListener('click', () => SoundFX.wrong());
    $('#music-btn-open-yt').addEventListener('click', () => {
      const item = data.music[state.musicIdx];
      const id = extractYouTubeId(item.youtubeId);
      if (id) window.open(`https://www.youtube.com/watch?v=${id}&t=${item.startSec || 0}s`, '_blank');
    });
    $('#music-prev').addEventListener('click', () => {
      if (state.musicIdx > 0) {
        stopMusicPlayback();
        state.musicIdx--;
        SoundFX.click();
        renderMusic();
      }
    });
    $('#music-next').addEventListener('click', () => {
      if (state.musicIdx < data.music.length - 1) {
        stopMusicPlayback();
        state.musicIdx++;
        SoundFX.click();
        renderMusic();
      }
    });

    // 히든 라운드: 2단계 역사인물 퀴즈
    function advanceHiddenStep() {
      if (state.hiddenStage === 1) {
        if (!state.hiddenStage1Revealed) {
          state.hiddenStage1Revealed = true;
          SoundFX.correct();
          renderHiddenQuiz();
        } else {
          state.hiddenStage = 2;
          SoundFX.reveal();
          renderHiddenQuiz();
        }
      } else if (!state.hiddenRevealed) {
        state.hiddenRevealed = true;
        SoundFX.reveal();
        launchConfetti(100);
        renderHiddenQuiz();
      }
    }

    $('#hidden-target-select').addEventListener('change', (e) => {
      if (!data.hiddenQuiz) data.hiddenQuiz = JSON.parse(JSON.stringify(DEFAULT_DATA.hiddenQuiz));
      data.hiddenQuiz.targetIndex = Number(e.target.value) || 0;
      state.hiddenStage = 1;
      state.hiddenStage1Revealed = false;
      state.hiddenSelectedIdx = null;
      state.hiddenRevealed = false;
      saveData();
      SoundFX.click();
      renderHiddenQuiz();
    });
    $('#hidden-stage1-card').addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      advanceHiddenStep();
    });
    $('#hidden-btn-stage1-reveal').addEventListener('click', () => {
      if (!state.hiddenStage1Revealed) {
        state.hiddenStage1Revealed = true;
        SoundFX.correct();
        renderHiddenQuiz();
      }
    });
    $('#hidden-btn-to-stage2').addEventListener('click', () => {
      state.hiddenStage = 2;
      state.hiddenStage1Revealed = true;
      SoundFX.reveal();
      renderHiddenQuiz();
    });
    $('#hidden-btn-reveal').addEventListener('click', () => advanceHiddenStep());
    $('#hidden-btn-reset').addEventListener('click', () => {
      state.hiddenStage = 1;
      state.hiddenStage1Revealed = false;
      state.hiddenSelectedIdx = null;
      state.hiddenRevealed = false;
      SoundFX.click();
      renderHiddenQuiz();
    });
    $('#hidden-btn-wrong').addEventListener('click', () => SoundFX.wrong());
    $('#hidden-btn-finale').addEventListener('click', () => showView('finale'));

    // 키보드 단축키 (모달이 닫혀 있고 입력 중이 아닐 때)
    window.addEventListener('keydown', (e) => {
      if ($('#settings-modal').classList.contains('open')) return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (document.activeElement?.isContentEditable) return;

      // 진행자 비밀 단축키: Shift + H → 히든 뒤집기 라운드 바로 진입
      if (e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        SoundFX.reveal();
        showView('hidden');
        return;
      }

      if (e.code === 'Space' || e.code === 'Enter') {
        if (state.currentView === 'intro') {
          e.preventDefault();
          SoundFX.reveal();
          showView(state.introGameKey);
          return;
        }
      }

      if (e.code === 'Space') {
        if (state.currentView === 'chosung') {
          e.preventDefault();
          advanceChosungStep();
        } else if (state.currentView === 'topics') {
          e.preventDefault();
          revealTopic();
        } else if (state.currentView === 'relay') {
          e.preventDefault();
          toggleRelayVisibility();
        } else if (state.currentView === 'music') {
          e.preventDefault();
          revealMusicAnswer();
        } else if (state.currentView === 'hidden') {
          e.preventDefault();
          $('#hidden-btn-reveal').click();
        }
      } else if (e.code === 'ArrowRight') {
        if (state.currentView === 'chosung') $('#chosung-next').click();
        if (state.currentView === 'topics') $('#topics-next').click();
        if (state.currentView === 'relay') $('#relay-next').click();
        if (state.currentView === 'music') $('#music-next').click();
      } else if (e.code === 'ArrowLeft') {
        if (state.currentView === 'chosung') $('#chosung-prev').click();
        if (state.currentView === 'topics') $('#topics-prev').click();
        if (state.currentView === 'relay') $('#relay-prev').click();
        if (state.currentView === 'music') $('#music-prev').click();
      } else if (state.currentView === 'chosung' && e.key.toLowerCase() === 'h') {
        toggleChosungHint();
      } else if (state.currentView === 'music') {
        if (e.key === '1') $('#music-play-1s').click();
        if (e.key === '3') $('#music-play-3s').click();
        if (e.key === '5') $('#music-play-5s').click();
        if (e.key === '0' || e.key.toLowerCase() === 's') $('#music-stop').click();
      }
    });
  }

  // ==================== 초기화 ====================
  renderTopHeader();
  bindEvents();
  initYouTubeAPI();
})();
