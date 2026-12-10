/* 한글 타일 게임 - 게임 로직 (DOM과 무관, Node에서도 테스트 가능) */
(function (root) {
  'use strict';

  const WORDS = (typeof HT_WORDS !== 'undefined') ? HT_WORDS
    : (typeof require !== 'undefined' ? require('./words.js') : { common: '', all: '' });

  // ---------- 규칙 상수 ----------
  const HAND_SIZE = 12;     // 시작 타일
  const MAX_HAND = 25;      // 이보다 많아지면 패배
  const TOTAL_TILES = 200;  // 전체 타일 수 (조커 포함)
  const JOKERS = 4;

  // ---------- 한글 자모 ----------
  const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  const JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  // 복합 모음·겹받침 → 기본 타일 조합 (쌍자음 ㄲㄸㅃㅆㅉ은 회전으로 만드는 타일 하나)
  const SPLIT = {
    'ㅒ':'ㅑㅣ','ㅖ':'ㅕㅣ','ㅘ':'ㅗㅏ','ㅙ':'ㅗㅐ','ㅚ':'ㅗㅣ','ㅝ':'ㅜㅓ','ㅞ':'ㅜㅔ','ㅟ':'ㅜㅣ','ㅢ':'ㅡㅣ',
    'ㄳ':'ㄱㅅ','ㄵ':'ㄴㅈ','ㄶ':'ㄴㅎ','ㄺ':'ㄹㄱ','ㄻ':'ㄹㅁ','ㄼ':'ㄹㅂ','ㄽ':'ㄹㅅ','ㄾ':'ㄹㅌ','ㄿ':'ㄹㅍ','ㅀ':'ㄹㅎ','ㅄ':'ㅂㅅ'
  };
  const CONS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.split('');
  const VOWS = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣㅐㅔ'.split('');
  const JOKER = '♥'; // 조커: 사랑(love)의 하트, 어떤 자모로든 쓸 수 있음

  // 회전: 모음은 시계 방향 90°, 쌍자음이 있는 자음은 쌍자음과 서로 바뀜
  const ROT = {
    'ㅓ':'ㅗ','ㅗ':'ㅏ','ㅏ':'ㅜ','ㅜ':'ㅓ',
    'ㅕ':'ㅛ','ㅛ':'ㅑ','ㅑ':'ㅠ','ㅠ':'ㅕ',
    'ㅡ':'ㅣ','ㅣ':'ㅡ',
    'ㄱ':'ㄲ','ㄲ':'ㄱ','ㄷ':'ㄸ','ㄸ':'ㄷ','ㅂ':'ㅃ','ㅃ':'ㅂ','ㅅ':'ㅆ','ㅆ':'ㅅ','ㅈ':'ㅉ','ㅉ':'ㅈ'
  };
  // 회전으로 서로 바뀌는 타일 묶음 (첫 글자가 대표)
  const GROUPS = [['ㄱ','ㄲ'],['ㄴ'],['ㄷ','ㄸ'],['ㄹ'],['ㅁ'],['ㅂ','ㅃ'],['ㅅ','ㅆ'],['ㅇ'],['ㅈ','ㅉ'],['ㅊ'],['ㅋ'],['ㅌ'],['ㅍ'],['ㅎ'],
    ['ㅏ','ㅗ','ㅓ','ㅜ'],['ㅑ','ㅛ','ㅕ','ㅠ'],['ㅣ','ㅡ'],['ㅐ'],['ㅔ']];
  const GROUP_OF = {};
  GROUPS.forEach((g, i) => g.forEach(j => (GROUP_OF[j] = i)));
  const baseOf = j => (j in GROUP_OF ? GROUPS[GROUP_OF[j]][0] : j);

  function basic(j) { return SPLIT[j] ? SPLIT[j].split('') : (j ? [j] : []); }
  function decompose(ch) {
    const c = ch.charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) return [ch];
    return [...basic(CHO[Math.floor(c / 588)]), ...basic(JUNG[Math.floor((c % 588) / 28)]), ...basic(JONG[c % 28])];
  }
  const jamoKey = w => [...w].map(decompose).flat().join('');
  const isV = j => JUNG.includes(j);
  const isC = j => CHO.includes(j) && !isV(j);

  // 미리보기용 조합기 (정확한 판정은 사전 대조로 함)
  const VCOMB = {'ㅗㅏ':'ㅘ','ㅗㅐ':'ㅙ','ㅗㅣ':'ㅚ','ㅜㅓ':'ㅝ','ㅜㅔ':'ㅞ','ㅜㅣ':'ㅟ','ㅡㅣ':'ㅢ','ㅑㅣ':'ㅒ','ㅕㅣ':'ㅖ'};
  // 겹받침: 자음 두 장 → 하나의 받침
  const JCOMB = {'ㄱㅅ':'ㄳ','ㄴㅈ':'ㄵ','ㄴㅎ':'ㄶ','ㄹㄱ':'ㄺ','ㄹㅁ':'ㄻ','ㄹㅂ':'ㄼ','ㄹㅅ':'ㄽ','ㄹㅌ':'ㄾ','ㄹㅍ':'ㄿ','ㄹㅎ':'ㅀ','ㅂㅅ':'ㅄ'};
  const mkSyl = (cho, v, jong) => String.fromCharCode(0xAC00 + (CHO.indexOf(cho) * 21 + JUNG.indexOf(v)) * 28 + JONG.indexOf(jong || ''));

  // 자모 배열 → 글자 조합 + 어떤 타일이 합쳐졌는지 (겹모음·겹받침 안내용)
  function composeDetail(js) {
    let out = '', i = 0;
    const merges = [];
    while (i < js.length) {
      const x = js[i];
      if (!isC(x)) { out += x; i++; continue; }
      const cho = x; i++;
      if (!isV(js[i])) { out += cho; continue; }
      let v = js[i]; i++;
      if (VCOMB[v + js[i]]) { merges.push({ from: v + '+' + js[i], to: VCOMB[v + js[i]], kind: '겹모음' }); v = VCOMB[v + js[i]]; i++; }
      let jong = '';
      const pair = (js[i] || '') + (js[i + 1] || '');
      if (JCOMB[pair] && !isV(js[i + 2])) {
        jong = JCOMB[pair]; merges.push({ from: js[i] + '+' + js[i + 1], to: jong, kind: '겹받침' }); i += 2;
      } else if (isC(js[i]) && !isV(js[i + 1]) && JONG.includes(js[i])) { jong = js[i]; i++; }
      out += mkSyl(cho, v, jong);
    }
    return { text: out, merges };
  }
  const compose = js => composeDetail(js).text;

  // ---------- 겹받침 발음 팁 (표준 발음법 제10·11·14항 기준의 간단 규칙) ----------
  // sound: 뒤에 자음이 오거나 단어가 끝날 때 나는 소리, silent: 소리 나지 않는 자음
  const JONG_SOUND = {
    'ㄳ':{ sound:'ㄱ', silent:'ㅅ' }, 'ㄵ':{ sound:'ㄴ', silent:'ㅈ' }, 'ㄶ':{ sound:'ㄴ', silent:'ㅎ' },
    'ㄺ':{ sound:'ㄱ', silent:'ㄹ', note:'동사·형용사에서 ㄱ 앞이면 [ㄹ]로 소리 나요. 예) 맑게 [말께]' },
    'ㄻ':{ sound:'ㅁ', silent:'ㄹ' },
    'ㄼ':{ sound:'ㄹ', silent:'ㅂ', note:'‘밟다’는 예외로 [밥따]예요.' },
    'ㄽ':{ sound:'ㄹ', silent:'ㅅ' }, 'ㄾ':{ sound:'ㄹ', silent:'ㅌ' }, 'ㄿ':{ sound:'ㅂ', silent:'ㄹ' },
    'ㅀ':{ sound:'ㄹ', silent:'ㅎ' }, 'ㅄ':{ sound:'ㅂ', silent:'ㅅ' }
  };
  const ASPIRATE = { 'ㄱ':'ㅋ', 'ㄷ':'ㅌ', 'ㅈ':'ㅊ' };
  const TENSE = { 'ㄱ':'ㄲ', 'ㄷ':'ㄸ', 'ㅂ':'ㅃ', 'ㅅ':'ㅆ', 'ㅈ':'ㅉ' };
  const rawSyl = ch => {
    const c = ch.charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) return null;
    return { cho: CHO[Math.floor(c / 588)], v: JUNG[Math.floor((c % 588) / 28)], jong: JONG[c % 28] };
  };
  // 우리말샘 표준 발음 (철자와 발음이 다른 단어만)
  const PRON_RAW = (typeof HT_PRON !== 'undefined') ? HT_PRON
    : (typeof require !== 'undefined' ? (() => { try { return require('./pron.js'); } catch (e) { return ''; } })() : '');
  let PRON = null;
  const stdPron = w => {
    if (!PRON) PRON = new Map(PRON_RAW.split('\n').map(l => l.split('\t')));
    return PRON.get(w) || '';
  };
  // 단어의 발음 정보: 겹받침이면 규칙 설명(tips) 포함, 그 밖에 발음이 철자와 다르면 발음만. 둘 다 아니면 null
  // 발음은 사전의 표준 발음을 우선 사용하고, 없을 때만 규칙으로 계산
  function pronunciationTip(word) {
    const rule = ruleTip(word);
    const std = stdPron(word);
    if (rule) return { pron: std || rule.pron, tips: rule.tips, source: std ? 'dict' : 'rule' };
    if (std) return { pron: std, tips: [], source: 'dict' };
    return null;
  }
  function ruleTip(word) {
    const syl = [...word].map(rawSyl);
    if (syl.some(s => !s) || !syl.some(s => JONG_SOUND[s.jong])) return null;
    const tips = [];
    syl.forEach((s, k) => {
      const info = JONG_SOUND[s.jong];
      if (!info) return;
      const next = syl[k + 1];
      const [a, b] = SPLIT[s.jong].split('');
      if (next && next.cho === 'ㅇ') {
        if (b === 'ㅎ') {
          // ㄶ·ㅀ + 모음: ㅎ은 소리 나지 않고 남은 자음이 다음 글자로 넘어감 (많이 [마니])
          tips.push({ jong: s.jong, text: `${s.jong} 뒤에 모음이 오면 ㅎ은 소리 나지 않고, ${a}이 다음 글자로 넘어가 소리 나요.` });
          s.jong = ''; next.cho = a;
        } else {
          // 그 밖의 겹받침 + 모음: 두 번째 자음이 다음 글자로 넘어감 (ㅅ은 된소리: 값이 [갑씨])
          tips.push({ jong: s.jong, text: `${s.jong} 뒤에 모음이 오면 ${a}은 받침으로 남고, ${b}은 다음 글자로 넘어가 소리 나요.` });
          s.jong = a; next.cho = b === 'ㅅ' ? 'ㅆ' : b;
        }
      } else {
        let sound = info.sound, silent = info.silent, extra = '';
        if (s.jong === 'ㄼ' && s.cho === 'ㅂ' && s.v === 'ㅏ') { sound = 'ㅂ'; silent = 'ㄹ'; extra = ' ‘밟-’은 예외예요.'; }
        else if (s.jong === 'ㄺ' && next && next.cho === 'ㄱ') extra = ' 단, 동사·형용사에서 ㄱ 앞이면 [ㄹ]로 소리 나요. 예) 맑게 [말께]';
        tips.push({ jong: s.jong, text: `${s.jong}은 [${sound}]으로 소리 나고, ${silent}은 소리 나지 않아요.${extra}` });
        if ((s.jong === 'ㄶ' || s.jong === 'ㅀ') && next && ASPIRATE[next.cho]) next.cho = ASPIRATE[next.cho]; // 많다 [만타]
        else if (next && TENSE[next.cho]) next.cho = TENSE[next.cho]; // 겹받침 뒤 예사소리는 된소리로 (읽다 [익따], 앉다 [안따])
        s.jong = sound;
      }
    });
    return { pron: syl.map(s => mkSyl(s.cho, s.v, s.jong)).join(''), tips };
  }

  // ---------- 영어 뜻 (학습용 기본 단어) ----------
  const MEANINGS_RAW = `가수=singer|나비=butterfly|나무=tree|바다=sea|하늘=sky|고구마=sweet potato|감자=potato|개미=ant|가을=autumn|고향=hometown|사과=apple|바나나=banana|포도=grape|우유=milk|커피=coffee|오이=cucumber|배추=napa cabbage|두부=tofu|김치=kimchi|라면=ramen|비누=soap|모자=hat|바지=pants|치마=skirt|구두=dress shoes|가방=bag|시계=clock, watch|의자=chair|노래=song|아기=baby|아이=child|어머니=mother|아버지=father|누나=older sister (of a male)|언니=older sister (of a female)|오빠=older brother (of a female)|형=older brother (of a male)|친구=friend|여우=fox|오리=duck|사자=lion|호랑이=tiger|기린=giraffe|토끼=rabbit|고래=whale|거미=spider|다리=leg; bridge|머리=head; hair|허리=waist|이마=forehead|마음=heart, mind|사랑=love|하나=one|다섯=five|여섯=six|아홉=nine|바람=wind|구름=cloud|노을=sunset glow|여름=summer|겨울=winter|저녁=evening|아침=morning|오후=afternoon|주말=weekend|휴가=vacation|기차=train|버스=bus|자리=seat|도로=road|지도=map|우표=stamp|편지=letter|사진=photo|그림=picture, drawing|미소=smile|거리=street|시장=market|가게=store|학교=school|교실=classroom|공부=study|숙제=homework|연필=pencil|지우개=eraser|공책=notebook|책상=desk|문제=problem|시간=time|이름=name|나라=country|도시=city|마을=village|사람=person|남자=man|여자=woman|가족=family|부모=parents|형제=brothers|동생=younger sibling|선생님=teacher|의사=doctor|요리=cooking|주스=juice|피자=pizza|토마토=tomato|수박=watermelon|참외=Korean melon|딸기=strawberry|자두=plum|레몬=lemon|고기=meat|생선=fish (food)|계란=egg|과자=snack|사탕=candy|국수=noodles|만두=dumpling|비빔밥=bibimbap|소리=sound|음악=music|가구=furniture|거울=mirror|수건=towel|우산=umbrella|창문=window|바위=rock|모래=sand|파도=wave|호수=lake|강물=river water|나이=age|이야기=story|기억=memory|하루=one day|오늘=today|내일=tomorrow|어제=yesterday|요일=day of the week|날씨=weather|고양이=cat|강아지=puppy|돼지=pig|소나무=pine tree|장미=rose|개나리=forsythia|꽃잎=petal|열매=fruit (of a plant)|씨앗=seed|바구니=basket|모기=mosquito|벌레=bug|새우=shrimp|조개=clam|문어=octopus|오징어=squid|가위=scissors|치약=toothpaste|가슴=chest|어깨=shoulder|무릎=knee|손가락=finger|발가락=toe|부자=rich person|대학=university|회사=company|은행=bank|병원=hospital|공원=park|극장=theater|도서관=library|우체국=post office|카메라=camera|라디오=radio|피아노=piano|기타=guitar|축구=soccer|야구=baseball|수영=swimming|여행=travel|주소=address|번호=number|가격=price|선물=gift|생일=birthday|파티=party|소금=salt|설탕=sugar|후추=black pepper|간장=soy sauce|기름=oil|냄비=pot|그릇=bowl|접시=plate|수저=spoon and chopsticks|이불=blanket|베개=pillow|침대=bed|거실=living room|부엌=kitchen|화장실=restroom|지하철=subway|비행기=airplane|자동차=car|자전거=bicycle|배우=actor|기자=reporter|보리=barley|하마=hippo|두더지=mole|너구리=raccoon dog|미나리=water parsley|고추=chili pepper|마늘=garlic|양파=onion|버섯=mushroom|호박=pumpkin|당근=carrot|가지=eggplant|우비=raincoat|도마=cutting board|소파=sofa|휴지=tissue|녹차=green tea|피부=skin|코끼리=elephant|사슴=deer|다람쥐=squirrel|시소=seesaw|그네=swing|이모=aunt (mother's sister)|고모=aunt (father's sister)|삼촌=uncle|할머니=grandmother|할아버지=grandfather|아저씨=mister|우주=space, universe|지구=Earth|바퀴=wheel|거북이=turtle|무지개=rainbow|도시락=lunch box|도자기=pottery|떡볶이=tteokbokki|컴퓨터=computer|택시=taxi|인터넷=internet|텔레비전=television|영화=movie|전화=phone call|얼굴=face|엄마=mom|아빠=dad|경찰=police|아들=son|딸=daughter|눈물=tears|하루=one day|시작=start|생각=thought|이유=reason|운동=exercise|회의=meeting|약속=promise|비밀=secret|행복=happiness|기분=mood|준비=preparation|직업=job|숙소=lodging|공항=airport|여권=passport|지갑=wallet|열쇠=key|안경=glasses|신발=shoes|양말=socks|장갑=gloves|목도리=scarf|우산=umbrella|과일=fruit|야채=vegetable|반찬=side dish|김밥=gimbap|불고기=bulgogi|냉면=cold noodles|된장=soybean paste|식당=restaurant|메뉴=menu|계산=payment, calculation`;
  const MEANINGS = {};
  MEANINGS_RAW.split('|').forEach(p => { const [w, m] = p.split('='); if (w) MEANINGS[w] = m; });
  // 그 외 단어의 영어 뜻 (Kengdic)
  const EXT_RAW = (typeof HT_MEANINGS !== 'undefined') ? HT_MEANINGS
    : (typeof require !== 'undefined' ? require('./meanings.js') : '');
  const EXT_MEAN = new Map(EXT_RAW.split('\n').map(l => l.split('\t')));
  const meaningOf = w => MEANINGS[w] || EXT_MEAN.get(w) || '';

  // ---------- 사전 ----------
  function makeEntry(w) {
    const syl = [...w].map(ch => ({ ch, jamo: decompose(ch) }));
    const flat = [], startAt = {};
    syl.forEach((s, k) => { startAt[flat.length] = k; s.jamo.forEach(j => flat.push({ j, k })); });
    return { w, m: meaningOf(w), syl, flat, startAt };
  }
  // 컴퓨터가 쓰는 단어: 자주 쓰는 명사 + 학습용 기본 단어
  const commonWords = new Set(WORDS.common.split(' ').filter(Boolean));
  Object.keys(MEANINGS).forEach(w => { if (w.length >= 2) commonWords.add(w); });
  const COMMON = [...commonWords].map(makeEntry);
  const SYL_INDEX = {};
  COMMON.forEach(e => e.syl.forEach((s, k) => (SYL_INDEX[s.ch] = SYL_INDEX[s.ch] || []).push({ e, k })));

  // 플레이어 단어 판정용 전체 사전 (자모 키로 색인, 처음 쓸 때 생성)
  let KEYMAP = null, LENBUCKET = null;
  const extraWords = WORDS.all.split(' ').filter(Boolean);
  const customWords = new Set();
  function indexWord(w) {
    const k = jamoKey(w);
    if (!KEYMAP.has(k)) KEYMAP.set(k, []);
    const arr = KEYMAP.get(k);
    if (arr.includes(w)) return;
    arr.push(w);
    if (!LENBUCKET.has(k.length)) LENBUCKET.set(k.length, []);
    LENBUCKET.get(k.length).push([w, k]);
  }
  function ensureIndex() {
    if (KEYMAP) return;
    KEYMAP = new Map(); LENBUCKET = new Map();
    commonWords.forEach(indexWord);
    extraWords.forEach(indexWord);
    customWords.forEach(indexWord);
  }
  function addCustomWord(w) {
    if (!/^[가-힣]{2,}$/.test(w)) return false;
    customWords.add(w);
    if (KEYMAP) indexWord(w);
    return true;
  }
  const entryCache = new Map();
  const getEntry = w => entryCache.get(w) || (entryCache.set(w, makeEntry(w)), entryCache.get(w));

  // ---------- 타일 (실제 한국어 자모 사용 빈도에 비례) ----------
  // 출처: 명사 사전(mecab-ko-dic) ∩ 자막 빈도 상위 5만 단어(OpenSubtitles 2018)를
  //       단어 사용 횟수로 가중해 자모 약 248만 개를 센 결과 (%, 모음 합계 42.8%)
  const FREQ = {
    'ㅇ':10.78,'ㅏ':10.18,'ㅣ':9.04,'ㄱ':7.76,'ㄴ':6.74,'ㅈ':5.72,'ㅗ':5.62,'ㅁ':5.14,'ㄹ':5.09,'ㅅ':4.71,
    'ㅓ':4.56,'ㅡ':3.31,'ㅜ':3.24,'ㅂ':2.61,'ㄷ':2.59,'ㅎ':2.02,'ㅐ':1.95,'ㅕ':1.87,'ㅔ':1.70,'ㅌ':0.93,
    'ㅊ':0.93,'ㅍ':0.80,'ㅑ':0.58,'ㅋ':0.54,'ㅛ':0.53,'ㄲ':0.29,'ㅃ':0.22,'ㅠ':0.19,'ㅆ':0.18,'ㄸ':0.08,'ㅉ':0.08
  };
  // 회전 묶음별 개수: 빈도 비율 그대로 나누고 반올림 오차는 최대 나머지 방식으로 보정 (각 묶음 최소 1장)
  const GROUP_COUNT = (() => {
    const n = TOTAL_TILES - JOKERS;
    const gf = GROUPS.map(g => g.reduce((a, j) => a + (FREQ[j] || 0), 0));
    const total = gf.reduce((a, b) => a + b, 0);
    const exact = gf.map(f => f / total * n);
    const d = exact.map(x => Math.max(1, Math.floor(x)));
    let rest = n - d.reduce((a, b) => a + b, 0);
    const byRem = exact.map((x, i) => i).sort((a, b) => (exact[b] - Math.floor(exact[b])) - (exact[a] - Math.floor(exact[a])));
    for (let k = 0; rest > 0; k = (k + 1) % byRem.length, rest--) d[byRem[k]]++;
    for (let k = byRem.length - 1; rest < 0; k = (k - 1 + byRem.length) % byRem.length) if (d[byRem[k]] > 1) { d[byRem[k]]--; rest++; }
    return d;
  })();
  const VOWEL_RATIO = GROUPS.reduce((a, g, i) => a + (isV(g[0]) ? GROUP_COUNT[i] : 0), 0) / (TOTAL_TILES - JOKERS);
  const DIST = {};
  GROUPS.forEach((g, i) => (DIST[g.join('')] = GROUP_COUNT[i]));
  // 타일의 처음 모양도 실제 빈도 비율대로 (예: ㅏ/ㅗ/ㅓ/ㅜ 묶음은 ㅏ가 가장 자주)
  function pickFace(g) {
    const tot = g.reduce((a, j) => a + FREQ[j], 0);
    let r = Math.random() * tot;
    for (const j of g) { r -= FREQ[j]; if (r <= 0) return j; }
    return g[0];
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1)); [a[i], a[r]] = [a[r], a[i]]; }
    return a;
  }
  function makeTiles() {
    const tiles = []; let id = 1;
    GROUPS.forEach((g, i) => { for (let n = 0; n < GROUP_COUNT[i]; n++) tiles.push({ id: id++, j: pickFace(g) }); });
    for (let n = 0; n < JOKERS; n++) tiles.push({ id: id++, j: JOKER });
    return tiles;
  }

  // ---------- 게임 상태 ----------
  function newGame(names, aiFlags) {
    const bag = shuffle(makeTiles());
    // 시작 타일도 실제 모음·자음 비율대로 (12장 → 모음 5장 · 자음 7장, 조커는 아무 쪽으로나 셈)
    const deal = () => {
      const hand = []; let v = 0, c = 0;
      const nV = Math.round(HAND_SIZE * VOWEL_RATIO), nC = HAND_SIZE - nV;
      for (let i = bag.length - 1; i >= 0 && hand.length < HAND_SIZE; i--) {
        const t = bag[i], isVow = isV(t.j), isJ = t.j === JOKER;
        if (isJ || (isVow && v < nV) || (!isVow && c < nC)) {
          if (!isJ) isVow ? v++ : c++;
          hand.push(bag.splice(i, 1)[0]);
        }
      }
      return hand;
    };
    const players = names.map((name, i) => ({ name, isAI: !!aiFlags[i], hand: deal() }));
    const s = { bag, players, cells: {}, words: [], turn: 0, placedThisTurn: 0, passes: 0, over: false, winners: null, loser: null, nextId: 1, snapshot: null };
    beginTurn(s);
    return s;
  }
  function beginTurn(s) {
    s.placedThisTurn = 0;
    s.snapshot = JSON.stringify({ bag: s.bag, players: s.players, cells: s.cells, words: s.words, nextId: s.nextId });
  }
  function undoTurn(s) {
    Object.assign(s, JSON.parse(s.snapshot));
    s.placedThisTurn = 0;
  }

  // ---------- 격자 ----------
  const key = (x, y) => x + ',' + y;
  const cellAt = (s, x, y) => s.cells[key(x, y)];
  const parseKey = k => k.split(',').map(Number);
  // 이 칸에서 새 단어가 뻗을 방향 (가로 단어의 글자면 세로로, 세로 단어의 글자면 가로로)
  function anchorDir(c) {
    if (!c) return null;
    if (c.h && !c.v) return 'V';
    if (c.v && !c.h) return 'H';
    return null;
  }
  // 새 단어가 놓일 자리가 비어 있고, 다른 단어와 옆으로 붙지 않는지 확인
  function fits(s, sx, sy, dir, len, anchorK) {
    const dx = dir === 'H' ? 1 : 0, dy = dir === 'V' ? 1 : 0;
    if (cellAt(s, sx - dx, sy - dy) || cellAt(s, sx + dx * len, sy + dy * len)) return false;
    for (let i = 0; i < len; i++) {
      if (i === anchorK) continue;
      const x = sx + dx * i, y = sy + dy * i;
      if (cellAt(s, x, y) || cellAt(s, x + dy, y + dx) || cellAt(s, x - dy, y - dx)) return false;
    }
    return true;
  }
  // 새 단어(이어 붙이지 않은 단어)의 자리: 나(0번)는 가운데 왼쪽, 컴퓨터는 가운데 오른쪽에 가깝게 빈자리를 찾음
  // 가운데 x=-1..1 세 칸은 비워 두어 양쪽을 구분
  function freeSpot(s, len, side) {
    let best = null;
    for (let y = -30; y <= 30; y++) for (let gap = 0; gap <= 30; gap++) {
      const cost = Math.abs(y) * 1.6 + gap;
      if (best && cost >= best.cost) continue;
      const x = side === 0 ? -2 - gap - (len - 1) : 2 + gap;
      if (fits(s, x, y, 'H', len, -1)) best = { x, y, cost };
    }
    if (best) return best;
    let maxY = 0;
    Object.keys(s.cells).forEach(k => { maxY = Math.max(maxY, parseKey(k)[1]); });
    return { x: side === 0 ? -2 - (len - 1) : 2, y: maxY + 2 };
  }

  // 토큰 배열 ↔ 단어 대조. 토큰: {type:'tile', tile} | {type:'anchor', key, ch}
  function matchEntry(tokens, e) {
    let pos = 0, tiles = 0, anchors = 0;
    const assign = [];
    for (const t of tokens) {
      if (t.type === 'tile') {
        if (pos >= e.flat.length) return null;
        const need = e.flat[pos];
        if (t.tile.j !== JOKER && t.tile.j !== need.j) return null;
        assign.push({ kind: 'tile', tile: t.tile, j: need.j, k: need.k });
        pos++; tiles++;
      } else {
        const k = e.startAt[pos];
        if (k === undefined || e.syl[k].ch !== t.ch) return null;
        assign.push({ kind: 'anchor', k, token: t });
        pos += e.syl[k].jamo.length; anchors++;
      }
    }
    if (pos !== e.flat.length || tiles < 1 || anchors > 1 || e.syl.length < 2) return null;
    return assign;
  }
  // 단어가 놓일 위치 계산 (불가능하면 null)
  function placementFor(s, assign, e) {
    const anc = assign.find(a => a.kind === 'anchor');
    if (!anc) { const p = freeSpot(s, e.syl.length, s.turn === 0 ? 0 : 1); return { x: p.x, y: p.y, dir: 'H', anchorK: -1 }; }
    const c = s.cells[anc.token.key];
    const dir = anchorDir(c);
    if (!dir || c.ch !== anc.token.ch) return null;
    const [cx, cy] = parseKey(anc.token.key);
    const x = dir === 'H' ? cx - anc.k : cx, y = dir === 'V' ? cy - anc.k : cy;
    return fits(s, x, y, dir, e.syl.length, anc.k) ? { x, y, dir, anchorK: anc.k } : null;
  }

  // 플레이어 입력에 맞는 단어 후보 (사전 + 자리 확인)
  function findCandidates(s, tokens) {
    if (!tokens.length || tokens.filter(t => t.type === 'anchor').length > 1) return [];
    ensureIndex();
    const pat = [];
    tokens.forEach(t => t.type === 'tile' ? pat.push(t.tile.j === JOKER ? '?' : t.tile.j) : pat.push(...decompose(t.ch)));
    let words;
    if (!pat.includes('?')) words = KEYMAP.get(pat.join('')) || [];
    else words = (LENBUCKET.get(pat.length) || []).filter(([, k]) => {
      for (let i = 0; i < pat.length; i++) if (pat[i] !== '?' && pat[i] !== k[i]) return false;
      return true;
    }).map(([w]) => w);
    const out = [];
    for (const w of words) {
      const e = getEntry(w), a = matchEntry(tokens, e);
      if (a && placementFor(s, a, e)) out.push(e);
      if (out.length >= 12) break;
    }
    return out.sort((a, b) => (commonWords.has(b.w) - commonWords.has(a.w)) || (!!b.m - !!a.m));
  }
  // 조합칸이 단어가 아닐 때, 앞뒤 연결 문제인지(자리 없음) 사전 문제인지 구분
  function whyNot(s, tokens) {
    ensureIndex();
    if (!tokens.some(t => t.type === 'anchor') || tokens.some(t => t.type === 'tile' && t.tile.j === JOKER)) return 'dict';
    const pat = [];
    tokens.forEach(t => t.type === 'tile' ? pat.push(t.tile.j) : pat.push(...decompose(t.ch)));
    const ws = KEYMAP.get(pat.join('')) || [];
    return ws.some(w => matchEntry(tokens, getEntry(w))) ? 'space' : 'dict';
  }

  function placeWord(s, tokens, e) {
    const p = s.players[s.turn];
    const assign = matchEntry(tokens, e);
    if (!assign) return { ok: false, msg: '단어와 타일이 맞지 않아요.' };
    const ids = tokens.filter(t => t.type === 'tile').map(t => t.tile.id);
    if (new Set(ids).size !== ids.length || !ids.every(id => p.hand.some(t => t.id === id)))
      return { ok: false, msg: '손에 없는 타일이 있어요.' };
    const pl = placementFor(s, assign, e);
    if (!pl) return { ok: false, msg: '그 방향으로 단어를 놓을 자리가 없어요. (다른 단어와 겹치거나 붙어요)' };
    const id = s.nextId++;
    const dx = pl.dir === 'H' ? 1 : 0, dy = pl.dir === 'V' ? 1 : 0;
    const prop = pl.dir === 'H' ? 'h' : 'v';
    e.syl.forEach((sy, i) => {
      const k = key(pl.x + dx * i, pl.y + dy * i);
      if (i === pl.anchorK) { s.cells[k][prop] = id; return; }
      const parts = assign.filter(a => a.kind === 'tile' && a.k === i).map(a => ({ j: a.j, joker: a.tile.j === JOKER, tileId: a.tile.id }));
      s.cells[k] = { ch: sy.ch, parts, owner: s.turn, h: null, v: null, [prop]: id };
    });
    p.hand = p.hand.filter(t => !ids.includes(t.id));
    const word = { id, text: e.w, meaning: e.m, owner: s.turn, x: pl.x, y: pl.y, dir: pl.dir, anchorCh: pl.anchorK >= 0 ? e.syl[pl.anchorK].ch : null };
    s.words.push(word);
    s.placedThisTurn += ids.length;
    return { ok: true, word, used: ids.length };
  }

  // 바닥의 조커를 진짜 타일로 바꾸고 조커 가져오기
  function swapJoker(s, cellKey, pi) {
    const p = s.players[s.turn];
    const c = s.cells[cellKey];
    const part = c && c.parts[pi];
    if (!part || !part.joker) return { ok: false, msg: '조커가 아니에요.' };
    // 같은 모양이 없으면 회전해서 같은 모양이 되는 타일을 사용
    let idx = p.hand.findIndex(t => t.j === part.j);
    if (idx < 0) idx = p.hand.findIndex(t => t.j !== JOKER && GROUP_OF[t.j] === GROUP_OF[part.j]);
    if (idx < 0) return { ok: false, msg: `이 조커는 '${part.j}' 역할이에요. '${part.j}' 타일(또는 회전해서 '${part.j}'가 되는 타일)이 있어야 바꿀 수 있어요.` };
    const t = p.hand.splice(idx, 1)[0];
    p.hand.push({ id: part.tileId, j: JOKER });
    part.joker = false; part.tileId = t.id;
    return { ok: true, j: part.j, ch: c.ch };
  }

  // 손에 든 타일 회전 (모음: 시계 방향 90°, 자음: 쌍자음과 전환)
  function rotateTile(s, tileId) {
    const t = s.players[s.turn].hand.find(x => x.id === tileId);
    if (!t || !ROT[t.j]) return { ok: false };
    t.j = ROT[t.j];
    return { ok: true, j: t.j };
  }

  function finishByFewest(s, exclude) {
    const alive = s.players.map((p, i) => i).filter(i => i !== exclude);
    const min = Math.min(...alive.map(i => s.players[i].hand.length));
    s.over = true;
    s.winners = alive.filter(i => s.players[i].hand.length === min);
  }

  function endTurn(s) {
    const p = s.players[s.turn];
    const res = { ok: true, drew: null, passed: false, lost: false };
    if (s.placedThisTurn > 0) {
      s.passes = 0;
      if (p.hand.length === 0) { s.over = true; s.winners = [s.turn]; return res; }
    } else if (s.bag.length) {
      res.drew = s.bag.pop(); p.hand.push(res.drew);
      if (p.hand.length > MAX_HAND) { res.lost = true; s.loser = s.turn; finishByFewest(s, s.turn); return res; }
    } else {
      s.passes++; res.passed = true;
      if (s.passes >= s.players.length) { finishByFewest(s, -1); return res; }
    }
    s.turn = (s.turn + 1) % s.players.length;
    beginTurn(s);
    return res;
  }

  // 손 타일로 만들 수 있는 가장 좋은 단어 (컴퓨터 & 힌트용, 자주 쓰는 단어에서만 찾음)
  // 회전으로 바뀌는 타일은 같은 묶음으로 보고, 필요한 모양(face)을 함께 돌려줌
  function findBestPlay(s, pi) {
    const hand = s.players[pi].hand;
    const byG = {}, jokers = [];
    hand.forEach(t => (t.j === JOKER ? jokers.push(t) : (byG[GROUP_OF[t.j]] = byG[GROUP_OF[t.j]] || []).push(t)));
    let best = null;
    const tryEntry = (e, anchorK, anchorRef) => {
      const need = {}; let n = 0;
      for (const f of e.flat) {
        if (f.k === anchorK) continue;
        const g = GROUP_OF[f.j];
        if (g === undefined) return;
        need[g] = (need[g] || 0) + 1; n++;
      }
      let def = 0;
      for (const g in need) { const have = byG[g] ? byG[g].length : 0; if (need[g] > have) def += need[g] - have; }
      if (def > jokers.length) return;
      const score = n - def * 0.6 + Math.random() * 0.3;
      if (best && score <= best.score) return;
      const used = {}; let ju = 0; const tokens = [];
      e.syl.forEach((x, k) => {
        if (k === anchorK) { tokens.push(Object.assign({ type: 'anchor' }, anchorRef)); return; }
        for (const j of x.jamo) {
          const g = GROUP_OF[j], arr = byG[g], u = used[g] || 0;
          if (arr && u < arr.length) { tokens.push({ type: 'tile', tile: arr[u], face: j }); used[g] = u + 1; }
          else tokens.push({ type: 'tile', tile: jokers[ju++] });
        }
      });
      best = { score, entry: e, tokens, n, anchorCh: anchorRef ? anchorRef.ch : null };
    };
    COMMON.forEach(e => tryEntry(e, -1, null));
    for (const k in s.cells) {
      const c = s.cells[k], dir = anchorDir(c);
      if (!dir) continue;
      const [cx, cy] = parseKey(k);
      (SYL_INDEX[c.ch] || []).forEach(({ e, k: ak }) => {
        const x = dir === 'H' ? cx - ak : cx, y = dir === 'V' ? cy - ak : cy;
        if (fits(s, x, y, dir, e.syl.length, ak)) tryEntry(e, ak, { key: k, ch: c.ch });
      });
    }
    return best;
  }

  // 컴퓨터 차례 진행 → 로그 메시지 배열
  function aiTakeTurn(s) {
    const p = s.players[s.turn], name = p.name, msgs = [];
    for (const k in s.cells) s.cells[k].parts.forEach((part, pi) => {
      if (part.joker && p.hand.some(t => t.j !== JOKER && GROUP_OF[t.j] === GROUP_OF[part.j])) {
        const r = swapJoker(s, k, pi);
        if (r.ok) msgs.push(`${name}: '${r.ch}'의 조커를 '${r.j}' 타일로 바꾸고 조커를 가져갔어요.`);
      }
    });
    for (;;) {
      const b = findBestPlay(s, s.turn);
      if (!b) break;
      b.tokens.forEach(t => { if (t.face) t.tile.j = t.face; }); // 필요한 모양으로 회전
      const r = placeWord(s, b.tokens, b.entry);
      if (!r.ok) break;
      const m = r.word.meaning ? ` (${r.word.meaning})` : '';
      msgs.push(r.word.anchorCh ? `${name}: 바닥의 '${r.word.anchorCh}'에 이어 '${r.word.text}'${m}` : `${name}: '${r.word.text}'${m}`);
    }
    const r = endTurn(s);
    if (r.drew) msgs.push(`${name}: 타일을 1장 가져갔어요.`);
    if (r.lost) msgs.push(`${name}: 타일이 ${MAX_HAND}장을 넘어 패배!`);
    if (r.passed) msgs.push(`${name}: 낼 수 있는 단어가 없어 패스.`);
    return msgs;
  }

  const api = {
    CONS, VOWS, JOKER, HAND_SIZE, MAX_HAND, DIST, COMMON, ROT, GROUPS,
    decompose, compose, composeDetail, pronunciationTip, jamoKey, isV, isC, parseKey, anchorDir, meaningOf, baseOf,
    newGame, beginTurn, undoTurn, matchEntry, findCandidates, whyNot, placeWord, swapJoker, rotateTile, endTurn,
    findBestPlay, aiTakeTurn, addCustomWord, warmup: () => { ensureIndex(); stdPron(''); }, dictSize: () => (ensureIndex(), [...KEYMAP.values()].reduce((a, b) => a + b.length, 0))
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HangulTile = api;
})(typeof window !== 'undefined' ? window : this);
