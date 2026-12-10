# 한글 타일 (Hangul Tile)

자음·모음 타일을 모아 한글 단어를 만드는 학습용 단어 게임 프로토타입입니다.

▶ 플레이: https://kangkiho71.github.io/hangul-tile/

## 파일
- `index.html` — 한반도 레벨 지도 + 게임 화면
- `game.js` — 게임 규칙과 컴퓨터 상대
- `words.js` — 단어 사전 데이터 (약 42만 단어)
- `pron.js` — 표준 발음 데이터
- `meanings.js` — 영어 뜻 데이터
- `pos.js` — 품사(동사·형용사 등) 데이터 (우리말샘)
- `examples.js` — 예문 (생활 예문 약 460개+영어 번역 직접 작성, 그 밖의 약 2만 1천 단어는 우리말샘 사전 예문)
- `levels.js` — 레벨 정의 (제주 → 서울, 규칙·미션·엽서)

## 데이터 출처 및 라이선스
- 단어 목록·표준 발음·사전 예문: [우리말샘](https://opendict.korean.go.kr) (국립국어원) — CC BY-SA 2.0 KR. 일반어·어휘 단위·주요 품사, 2~6글자만 가공해 수록 (`words.js`, `pron.js`)
- 단어 목록: [mecab-ko-dic](https://bitbucket.org/eunjeon/mecab-ko-dic) 2.1.1 일반명사(NNG)·외래어 — Apache License 2.0
- 단어 빈도(컴퓨터 사용 단어 선정): [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (OpenSubtitles 2018) — CC BY-SA 4.0
- 영어 뜻: [Kengdic](https://github.com/garfieldnate/kengdic) — MPL 2.0 / LGPL 2.0+
