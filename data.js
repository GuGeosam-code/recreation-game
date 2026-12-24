// 3학년 교사 해단식 레크레이션 기본 데이터
// 진행자 설정 화면에서 실시간으로 수정 및 저장(localStorage) 가능합니다.

const DEFAULT_DATA = {
  eventTitle: '3학년 해단식',
  eventSubtitle: '1년 동안 수고하신 고3 선생님들을 위한 연말 레크레이션 퀴즈쇼',
  eventMeta: [
    '⏱️ 총 60분 코스',
    '🎯 4개 라운드 · 46문항',
    '🏆 남성팀 vs 여성팀'
  ],
  teams: [
    { id: 'male', name: '남성팀', color: '#00f0ff', score: 0 },
    { id: 'female', name: '여성팀', color: '#ff2e93', score: 0 }
  ],

  // 게임 1: 학교 초성 퀴즈 (10문제, 힌트 포함)
  chosung: [
    {
      chosung: 'ㅅ ㅎ ㄱ ㄹ ㅂ',
      answer: '생활기록부',
      hint: '방학 전 고3 담임선생님의 밤을 지새우게 만드는 그것!'
    },
    {
      chosung: 'ㅇ ㄱ ㅈ ㅇ ㅎ ㅅ',
      answer: '야간자율학습',
      hint: '저녁 먹고 교실에 남아 불을 밝히던 시간 (줄여서 야자!)'
    },
    {
      chosung: 'ㅅ ㅅ ㅅ ㄷ',
      answer: '수시상담',
      hint: '9월 원서 접수철, 담임실 문턱이 닳도록 진행하는 것'
    },
    {
      chosung: 'ㅁ ㅇ ㄱ ㅅ',
      answer: '모의고사',
      hint: '6월과 9월에 특히 긴장감이 감도는 실전 연습 시험'
    },
    {
      chosung: 'ㄱ ㄱ ㅅ ㅌ',
      answer: '교과세특',
      hint: '과목 선생님들의 필력이 총동원되는 생활기록부 핵심 항목!'
    },
    {
      chosung: 'ㅈ ㅇ ㅇ ㅂ',
      answer: '졸업앨범',
      hint: '고3 봄날, 반별 콘셉트 사진으로 추억을 남기는 책'
    },
    {
      chosung: 'ㅅ ㄴ ㅊ ㅈ',
      answer: '수능최저',
      hint: '수시 합격의 마지막 관문! 등급 합을 맞춰야 통과!'
    },
    {
      chosung: 'ㅈ ㅅ ㅈ ㅇ',
      answer: '정시지원',
      hint: '수능 성적표를 받아 들고 가·나·다군을 고민하는 시기'
    },
    {
      chosung: 'ㄱ ㅁ ㅅ',
      answer: '교무실',
      hint: '선생님들의 아지트이자 커피 향이 끊이지 않는 공간'
    },
    {
      chosung: 'ㅅ ㅅ ㅎ ㄱ',
      answer: '수시합격',
      hint: '"선생님 저 붙었어요!!" 교무실에 울려 퍼지는 가장 반가운 소식!'
    }
  ],

  // 게임 2: 줄줄이 말해요 (주제 10개)
  topics: [
    '고3 교실에 있는 물건',
    '편의점에서 파는 아이스크림 이름',
    '우리 학교 급식 반찬',
    '2글자 동물 이름',
    '학생이 지각했을 때 선생님께 대는 핑계',
    '천만 관객 돌파 한국 영화',
    "'ㅋ'으로 시작하는 단어",
    '대전에 있는 대학교 이름',
    '국산 자동차 브랜드(망한 회사도 됨)',
    '시험실 반입 금지 기기'
  ],

  // 게임 3: 릴레이 그림 (제시어 8개 — 여성팀 4개 → 남성팀 4개 순서)
  relay: [
    { team: '여성팀', category: '제시어 1', word: '한남대' },
    { team: '여성팀', category: '제시어 2', word: '원동휘 선생님' },
    { team: '여성팀', category: '제시어 3', word: '담배' },
    { team: '여성팀', category: '제시어 4', word: '졸업식' },
    { team: '남성팀', category: '제시어 1', word: '비둘기' },
    { team: '남성팀', category: '제시어 2', word: '정근이 선생님' },
    { team: '남성팀', category: '제시어 3', word: '드립커피' },
    { team: '남성팀', category: '제시어 4', word: '금속 탐지기' }
  ],

  // 게임 4: 1초 전주 퀴즈 (16곡, 80년대~2007년)
  // 80년대 3곡 · 90년대 7곡 · 2000~2007년 6곡
  music: [
    { era: '1988년', title: '붉은 노을', artist: '이문세', youtubeId: 'vO2Ve4nhNtk', startSec: 0 },
    { era: '1988년', title: '그대에게', artist: '무한궤도', youtubeId: 'H-_apFWQZDE', startSec: 0 },
    { era: '1987년', title: '어젯밤 이야기', artist: '소방차', youtubeId: '2wyk6mnm1FA', startSec: 0 },
    { era: '1992년', title: '난 알아요', artist: '서태지와 아이들', youtubeId: 't475OpPObSg', startSec: 0 },
    { era: '1995년', title: '잘못된 만남', artist: '김건모', youtubeId: 'n2AsXQtK8aA', startSec: 0 },
    { era: '1997년', title: '해변의 여인', artist: '쿨 (COOL)', youtubeId: 'GuKqGf74XF0', startSec: 0 },
    { era: '1996년', title: '캔디 (Candy)', artist: 'H.O.T.', youtubeId: 'i54a8uRJOp4', startSec: 0 },
    { era: '1997년', title: "I'm Your Girl", artist: 'S.E.S.', youtubeId: 'Fs2nhFBVrd4', startSec: 0 },
    { era: '1996년', title: '쿵따리 샤바라', artist: '클론', youtubeId: '1Dx0lIdl80I', startSec: 0 },
    { era: '1999년', title: '와 (Wa)', artist: '이정현', youtubeId: '-ewABj7LKH0', startSec: 0 },
    { era: '2000년', title: '촛불하나', artist: 'god', youtubeId: 'IJRo4GJqTfE', startSec: 0 },
    { era: '2002년', title: 'No.1', artist: '보아 (BoA)', youtubeId: 'n01q2Gqiap4', startSec: 0 },
    { era: '2005년', title: '가시', artist: '버즈 (Buzz)', youtubeId: 'KlIzxf3ViLY', startSec: 0 },
    { era: '2004년', title: '눈의 꽃', artist: '박효신', youtubeId: 'AqwyuF0Rp8k', startSec: 0 },
    { era: '2007년', title: '거짓말', artist: '빅뱅 (BIGBANG)', youtubeId: 'ZwKA-9t3T8E', startSec: 0 },
    { era: '2007년', title: 'Tell Me', artist: '원더걸스', youtubeId: '2nxIYH11FhM', startSec: 0 }
  ],

  // 히든 뒤집기 라운드: 2단계 역사인물 퀴즈 (1단계 인물 맞히기 → 2단계 6지선다 사진 찾기)
  hiddenQuiz: {
    targetIndex: 3, // 기본 출제: 4번 태조 왕건 (진행자가 화면에서 6명 중 자유롭게 변경 가능)
    choices: [
      {
        name: '대조영',
        stage1Question: '발해를 건국한 인물은?',
        drama: '대조영 (2006)',
        era: '발해 건국',
        hint: '북방 발해를 세운 영웅! 초승달 문양 머리띠와 화려한 금빛 어깨 갑옷이 포인트입니다.',
        image: 'images/hidden_3.jpg'
      },
      {
        name: '이순신',
        stage1Question: '임진왜란에서 조선 수군을 이끈 통제사는?',
        drama: '임진왜란 1592 (2016)',
        era: '조선 수군 통제사',
        hint: '조선 수군 통제사! 붉은색 두정갑(금속 징 박힌 갑옷)과 검은 머리띠를 착용했습니다.',
        image: 'images/hidden_6.jpg'
      },
      {
        name: '김춘추 (태종 무열왕)',
        stage1Question: '신라 삼국통일의 기틀을 마련한 왕은?',
        drama: '대왕의 꿈 (2012)',
        era: '신라 삼국통일',
        hint: '신라의 왕! 높게 솟은 신라 금관과 흰색 용포를 입고 있습니다.',
        image: 'images/hidden_4.jpg'
      },
      {
        name: '태조 왕건',
        stage1Question: '고려를 건국한 인물은?',
        drama: '태조 왕건 (2000)',
        era: '고려 건국',
        hint: '고려의 초대 왕! 자주색 금박 모자를 쓰고 온화하게 웃고 있는 모습입니다.',
        image: 'images/hidden_1.jpg'
      },
      {
        name: '장보고',
        stage1Question: '통일신라 시대 청해진을 세운 해상왕은?',
        drama: '해신 (2004)',
        era: '통일신라 해상왕',
        hint: '청해진의 해상왕! 긴 웨이브 머리에 검은 가죽 갑옷, 뒤편에 바다가 보입니다.',
        image: 'images/hidden_2.jpg'
      },
      {
        name: '강감찬',
        stage1Question: '고려 귀주대첩을 승리로 이끈 명장은?',
        drama: '고려 거란 전쟁 (2023)',
        era: '고려 귀주대첩',
        hint: '귀주대첩의 영웅! 비 내리는 전장에서 고려 갑옷을 입고 들꽃을 바라보고 있습니다.',
        image: 'images/hidden_5.jpg'
      }
    ]
  }
};
