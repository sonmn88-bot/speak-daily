# speak-daily

하루 15분 영어 말하기 연습 앱. 사용자 본인 + 여자친구(사용자 gf) 2명이 실제 사용 중. 주 사용 기기는 아이폰.
- 학습 페이지: GitHub Pages (`main` 브랜치)
- 서버: Cloudflare Worker `speak-daily.sonmn88.workers.dev` + KV (바인딩 이름 `KV`) — Worker 코드는 이 저장소에 없음
- 알림: `.github/workflows/remind.yml`이 예약 실행으로 Worker `/run` 호출 → 카카오톡 발송 (Cloudflare 크론은 작동 안 해서 대체한 것)

## 파일 구조
- `index.html` 앱 본체(홈·학습·기록·분석 탭), `admin.html` 관리자 페이지(본인 계정의 ⚙️로만 진입)
- `js/core.js` 공통·진도, `js/learn.js` 학습 흐름, `js/stats.js` 기록·분석, `js/persona.js` 개인 맞춤 질문지
- `content/wNN.json` 주차별 레슨 (현재 w01~w05, w04·05는 뉴욕 여행 상황)
- 음성: 레슨 문장은 미리 만든 AI 음성(서버 `/api/voice`, 파일은 speak-content `audio/`), 없거나 느리면 기기 음성. 전부 `js/core.js`의 `speak()`를 거침
- `DESIGN.md` 디자인 규칙·색 토큰 → 화면 수정 전 반드시 읽을 것

## 학습 설계 (바꾸지 말 것)
- 대화문 방식. 대화 속 '나'는 사용자 본인(수능 영어 과외 선생님) 관점
- 진도는 달력이 아니라 레슨 기준. 하루 레슨 수 제한 없음, 놓친 레슨이 다음 과제
- 주기: 1~5일 학습, 6~7일 복습, 4주차 6~7일은 한 달치 총복습
- 표현 나열식 카드·창작형 말하기는 사용자가 거부함
- 보류 중: ElevenLabs 음성, AI 채점/대화 파트너

## 작업 방식
- 서버 구조·테스트·레슨 수정 절차는 `speak-daily-ops` 스킬에 있음 (여기에 다시 적지 않기)
- 필요한 함수·부분만 수정. 파일 전체 재작성 금지, 필요한 파일만 읽기
- 수정한 JS는 `node --check`, JSON은 파싱 검사 후 커밋
- 작업은 브랜치에서 하고, 사용자가 "배포해줘"라고 할 때만 `main`에 반영
- 비밀값(카카오 토큰, 관리자 비밀번호 등)은 코드에 넣지 말고 Worker 비밀값/KV에만
- 답변은 결론 먼저, 짧게, 한국어로
