# PRD — ARKive+

> 로스트아크 모험가 관리 서비스 (웹앱)
> 작성일: 2026-12-29 · 중간발표: 2026-12-30 · 마무리: 2027-01-06 · 상태: 초안

---

## 1. 개요

내 원정대의 숙제 · 골드 · 성장을 관리하고, 다른 모험가와 글 · 댓글 · 파티 모집으로 교류하는 웹앱.
크롬 확장 프로그램 ARKive의 원정대 기능을 여러 사람이 함께 쓰는 서비스로 넓힌다.

### 과제 조건 대응

| 조건 | 이 프로젝트에서 |
|---|---|
| 프론트엔드 | React (Vite), Vercel 배포 |
| 백엔드 | Google Apps Script 웹앱 (`doGet` · `doPost`) |
| 데이터베이스 | Google Sheets — 시트 하나 = 테이블 하나 |
| 필수 ① Gemini AI | 쓸 곳을 다시 정하는 중 (서버 기능은 있고, AI 도우미 화면은 2026-12-31 삭제) |
| 필수 ② 구글 소셜 로그인 | ID 토큰을 Apps Script에서 검증하고 `Users`에 저장 |
| 필수 ③ PWA | `vite-plugin-pwa`로 설치 · 기본 화면 캐시 |

---

## 2. 화면 구성

| 화면 | 주소 | 내용 |
|---|---|---|
| 메인 대시보드 | `/` | 이번 주 숙제 진행률 · 예상 골드(보상표가 정해지면) · 최근 글 · 모집 중인 파티 · 안 읽은 알림 |
| 내 원정대 | `/roster` | 캐릭터 등록 · 장비 정보 · 주간 숙제 체크 · 골드 계산 · 성장 기록 |
| 캐릭터 검색 | `/search` | 이름이 같은 캐릭터 한 명의 정보만 (게임 API, 저장하지 않음) |
| 모험가 찾기 | `/users` · `/users/:id` | 유저 검색, 프로필(원정대 구경 · 팔로우) |
| 커뮤니티 | `/posts` · `/posts/:id` | 게시글 · 댓글 · 대댓글 · 좋아요 |
| 파티 모집 | `/parties` · `/parties/:id` | 모집 글 · 참가 신청 · 신청자 수락/거절 |
| 알림 | `/notifications` | 댓글 · 파티 신청 · 신청 결과 · 새 팔로워 |

로그인하지 않으면 로그인 화면만 보인다.

---

## 3. 기능과 우선순위

**P0** = 중간발표(12/30) · **P1** = 1/4까지 · **P2** = 시간이 남으면

| 순위 | 기능 | 완료 기준 |
|---|---|---|
| P0 | 구글 로그인 | 로그인하면 `Users`에 한 줄이 생기고, 다시 로그인해도 줄이 늘지 않는다 |
| P0 | 원정대 등록 · 조회 | 대표 캐릭터 이름을 넣으면 원정대를 불러와 `Characters`에 저장하고 화면에 보인다 |
| P1 | 대표 캐릭터 지정 | 원정대 카드의 왕관을 누르면 대표가 바뀌고, 커뮤니티처럼 다른 회원에게 보이는 이름은 대표 캐릭터 닉네임이다. 본인 화면 우상단에만 구글 닉네임이 보인다 |
| P0 | 날짜별 성장 저장 | 원정대를 불러올 때 아이템 레벨 · 전투력이 **바뀐 날만** `GrowthLogs`에 한 줄 저장한다. 기록이 없는 날은 바로 전 값과 같다 (그래프는 P2) |
| P1 | 주간 숙제 · 골드 | 모든 캐릭터의 레이드 체크(전투력으로 갈 수 있는 가장 높은 난이도, 모든 난이도를 갈 수 있는 레이드는 난이도 선택, 동료 · 파티 선택(노말은 동료만, 나이트메어는 파티만. 바꾸면 그 방법으로 갈 수 있는 가장 높은 난이도로), 골드를 받는 레이드는 상위 6명과 상관없이 캐릭터마다 주 2개까지) · 진행률, 수요일 06:00(KST) 초기화. 체크한 레이드의 귀속 · 원정대 · 합계 골드를 카드 밑과 숙제 제목 줄(원정대 전체)에 표시 |
| P1 | Gemini 활용 | 원정대 창의 AI 도우미 화면은 쓸모가 적어 삭제 (사용자 결정, 2026-12-31). 서버의 `ai.recommend`는 남겨 두고, 다른 곳에 쓸 방법을 정한다 |
| P1 | 캐릭터 검색 | 닉네임을 넣으면 그 캐릭터의 정보만 보인다. 한 사람이 1분에 10번, 같은 이름은 5분 동안 저장된 결과를 쓴다 |
| P1 | 게시글 · 댓글 · 좋아요 | 자유 · 질문 · 공략으로 나눠 쓰기, 내 글 수정/삭제, 답글, 좋아요는 한 사람이 한 번. 글쓴이는 구글 이름 대신 대표 캐릭터 이름으로 보인다 |
| P1 | 파티 모집 · 신청 관리 | 파티로 갈 수 있는 레이드(노말 제외)와 그 레이드에 갈 내 캐릭터를 고르고 글을 쓴다(글쓴이 이름 = 고른 캐릭터). 최소 아이템 레벨 · 전투력을 넘는 캐릭터만 신청 → 글쓴이가 수락/거절, 정원이 차면 자동 마감 |
| P1 | 알림 | 댓글 · 파티 신청 · 신청 결과가 쌓이고 읽음 처리된다 |
| P1 | PWA | 휴대폰 홈 화면에 설치되고 앱처럼 열린다 |
| P2 | 모험가 찾기 · 원정대 구경 | 공개로 둔 원정대만 보인다 |
| P2 | 팔로우 | 팔로우 / 취소, 새 팔로워 알림 |
| P2 | 성장 기록 그래프 | `GrowthLogs`의 날짜별 아이템 레벨 · 전투력 |

> 로스트아크 오픈 API는 **조회한 순간의 상태만** 준다. 성장 기록은 저장을 시작한 날부터만 쌓인다.

---

## 4. 데이터베이스 (Google Sheets)

공통 규칙
- 첫 줄은 열 이름. `id`는 서버가 `Utilities.getUuid()`로 만든다. `Characters`만 회원 + 이름으로 늘 같은 `id`를 만들어, 다시 등록해도 성장 기록이 이어진다.
- 시각은 ISO 문자열, 날짜는 `YYYY-MM-DD`, 기준은 KST.
- 지운 글 · 댓글은 줄을 없애지 않고 `deletedAt`을 채운다 (대댓글과 알림이 가리키는 곳이 사라지지 않게). 30일이 지나면 딸린 댓글 · 좋아요 · 신청 · 알림과 함께 시트에서 완전히 지운다. 하루에 한 번 누군가 앱을 열 때 정리하고, 답글이 남은 댓글은 내용만 지운다.

### 4.1 처음 설계한 시트 9개

| 시트 | 저장할 데이터 | 열 |
|---|---|---|
| `Users` | 회원 정보 | `id` · `googleSub` · `email` · `nickname` · `picture` · `mainCharacter` · `bio` · `isPublic` · `createdAt` · `lastLoginAt` |
| `Characters` | 유저별 캐릭터 | `id` · `userId` · `name` · `server` · `className` · `itemLevel` · `combatPower` · `image` · `detailJson` · `updatedAt` · `raidLevels`(고른 난이도 · 파티 여부) |
| `Posts` | 게시글 | `id` · `userId` · `category` · `title` · `content` · `createdAt` · `updatedAt` · `deletedAt` |
| `Comments` | 댓글 · 대댓글 | `id` · `targetType`(post/roster) · `targetId` · `parentId` · `userId` · `content` · `createdAt` · `deletedAt` |
| `Likes` | 좋아요 | `id` · `postId` · `userId` · `createdAt` |
| `Follows` | 팔로우 | `id` · `followerId` · `followingId` · `createdAt` |
| `Parties` | 파티 모집 | `id` · `userId` · `raidId` · `title` · `content` · `minItemLevel` · `capacity` · `startAt` · `status`(open/closed) · `createdAt` · `deletedAt` · `characterId` · `characterName` · `minCombatPower` |
| `Applications` | 참가 신청 | `id` · `partyId` · `userId` · `characterId` · `message` · `status`(pending/accepted/rejected/canceled) · `createdAt` · `updatedAt` |
| `Notifications` | 유저별 알림 | `id` · `userId`(받는 사람) · `actorId`(한 사람) · `type` · `targetType` · `targetId` · `isRead` · `createdAt` |

### 4.2 기능에 필요해서 더한 시트 3개

| 시트 | 왜 필요한가 | 열 |
|---|---|---|
| `Sessions` | 구글 ID 토큰은 약 1시간 뒤 만료된다. 로그인을 유지하고, 요청마다 구글에 다시 묻지 않으려고 | `tokenHash` · `userId` · `expiresAt` · `createdAt` |
| `WeeklyChecks` | 주간 숙제 체크와 골드 계산을 저장할 곳이 위 9개에 없음 | `id` · `userId` · `characterId` · `weekStart` · `raidId` · `gold` · `checkedAt` |
| `GrowthLogs` | 캐릭터별 성장 기록 (API에 과거 기록이 없음) | `id` · `characterId` · `date` · `itemLevel` · `combatPower` |

### 4.3 중복 방지

같은 조합은 한 줄만 있어야 한다. 쓰기 전에 `LockService`로 잠그고 확인한다.

- `Users`: `googleSub` / `Characters`: `userId` + `name` / `Likes`: `postId` + `userId`
- `Follows`: `followerId` + `followingId` / `Applications`: `partyId` + `userId`
- `WeeklyChecks`: `characterId` + `weekStart` + `raidId` / `GrowthLogs`: `characterId` + `date`

---

## 5. 서버 (Apps Script)

모든 요청은 `doPost` 하나로 받고 `action`으로 나눈다. `doGet`은 API 문서(`server/ApiDoc.html`)를 보여 준다.

```
요청  { action: 'posts.list', session: '...', ...데이터 }
응답  { ok: true, ... }  또는  { ok: false, code: 'UNAUTHORIZED', error: '안내 문구' }
```

- 요청의 `Content-Type`은 `text/plain` — `application/json`은 CORS 사전 요청이 생기는데 Apps Script가 응답하지 못한다.
- `auth.login`만 구글 ID 토큰을 받는다. `tokeninfo`로 확인하고 `aud`가 내 Client ID인지 비교한 뒤 세션 토큰을 준다.

| 묶음 | action |
|---|---|
| 로그인 | `auth.login` · `auth.me` · `auth.logout` |
| 홈 | `home.get` |
| 원정대 | `roster.sync` · `roster.list` · `roster.setMain` · `checks.set` · `raids.setLevel` · `raids.setMode` · `growth.list` |
| 커뮤니티 | `posts.list/get/create/update/delete` · `comments.create/delete` · `likes.set` |
| 파티 | `parties.list/options/get/create/setClosed/delete` · `applications.create/cancel/decide` |
| 캐릭터 검색 | `characters.search` |
| 유저 | `users.search/get/updateMe` · `follows.toggle` |
| 알림 · AI | `notifications.count/list/read` · `ai.recommend` |

### 외부 API
- **로스트아크 오픈 API**: 서버에서만 호출. `GET /characters/{이름}/siblings`, `GET /armories/characters/{이름}/profiles`. 모든 회원이 키 하나(1분 100회)를 나눠 쓴다. 저장한 지 6시간이 지났을 때만 저절로 다시 받고, 새로고침은 한 사람이 1분에 한 번. 전투력 · 모습은 모든 캐릭터를 받고, 한도에 걸려 못 받은 캐릭터가 있으면 몇 명인지 알려 준다.
- **Gemini API**: 서버에서만 호출. 한 사람이 하루 10번. 빠른 `gemini-3.5-flash-lite`부터 쓰고 늦거나 붐비면 다음 모델로 차례로 넘어가며(`server/Ai.js`의 `GEMINI_MODELS`), 모두 붐비면 한 번 더 시도한다. 캐릭터 이름 · 직업 · 레벨 · 전투력 · 숙제 현황만 보내고 이메일 · 닉네임은 보내지 않는다(무료 등급에 보낸 내용은 Google 제품 개선에 쓰일 수 있음). AI가 말한 캐릭터 · 레이드가 실제로 있는지 서버가 확인하고, 없으면 뺀다.

---

## 6. 보안 규칙

1. Gemini 키 · 로스트아크 API 키는 Apps Script **스크립트 속성**에만 둔다. React 코드 · 커밋 · README · 스크린샷에 넣지 않는다.
2. 스프레드시트는 **공유하지 않는다**(본인만). 이메일이 들어 있고, 앱은 Apps Script를 거쳐서만 읽고 쓴다.
3. 누가 보낸 요청인지는 화면이 보낸 `userId`가 아니라 **세션으로 서버가 판단**한다. 수정 · 삭제 · 신청 수락은 주인인지 서버에서 확인한다.
4. 다른 사람에게 주는 응답에 `email` · `googleSub` · 구글 이름(`nickname`)을 넣지 않는다.
5. 유저가 쓴 글이 `=` · `+` · `-` · `@`로 시작하면 시트가 수식으로 실행할 수 있으므로 글자로 저장한다.
6. 글자는 React 기본 방식으로만 그린다 (`dangerouslySetInnerHTML` 금지).
7. 세션 토큰은 시트에 원래 값이 아니라 해시로 저장한다.

스크립트 속성: `GOOGLE_CLIENT_ID` · `GEMINI_API_KEY` · `LOSTARK_API_KEY`
React 환경 변수(공개돼도 되는 값만): `VITE_GAS_URL` · `VITE_GOOGLE_CLIENT_ID`

스크립트는 `ARKive+` 시트에 붙여 만들어 시트 ID가 필요 없다. 따로 만들 때만 `SPREADSHEET_ID`를 스크립트 속성에 넣는다.

---

## 7. 폴더 구조 (예정)

```
ARKive-Plus/
├─ client/    React (Vite) — Vercel 배포
├─ server/    Apps Script (Code 진입점 · Auth 로그인 · Db 시트 · Setup 시트 만들기 · Lostark 게임 API · Roster 원정대 · Raids 레이드 목록 · Checks 주간 숙제 · Ai 추천 · Search 캐릭터 검색 · Community 커뮤니티 · Party 파티 모집 · Notifications 알림 · Home 홈 · Purge 지운 글 정리)
└─ prd.md
```

---

## 8. 일정

| 날짜 | 할 일 |
|---|---|
| 12/29 | 기획서 · 시트 만들기 · 구글 로그인 |
| **12/30** | **중간발표** — 로그인 → 원정대 불러오기 → 시트에 저장되는 흐름 시연 |
| 12/31 | Gemini 첫 호출 · 주간 숙제와 골드 |
| 1/4 | 커뮤니티 · 파티 모집 · 알림 · AI 화면 완성 |
| 1/5 | PWA · (남으면) 모험가 찾기 · 팔로우 |
| **1/6** | 최종 배포 · 통합 테스트 |

---

## 9. 나중에 할 일 · 미정 사항

### 이용자가 많아지면
- 로스트아크 API 키는 지금 **공용 키 하나**로 쓴다 (2026-12-29 결정).
- "요청이 많아 받지 못했어요" 안내가 자주 나오면 **내 API 키 등록(선택)**을 더한다: 등록할 때 게임 API로 확인, 암호화해 저장, 화면에는 "등록됨"만 표시, 푸는 열쇠는 스크립트 속성에 따로 보관. 등록하지 않은 회원은 공용 키를 쓴다.
- 만들기 전에 확인: 회원 키를 맡아도 되는지 이용약관, 관리자가 키를 알 수 있다는 안내 문구.
- Apps Script의 하루 외부 호출 한도는 개인 키로도 늘지 않으므로, 더 커지면 서버와 데이터베이스를 옮긴다.

### 미정 사항

- [x] 게임 시스템 변경에 맞춘 레이드 목록 · 규칙 — 2026-12-31부터 입장 레벨 없이 전투력만으로 나눈다(성당 · 세르카 · 벨가르딘). 바뀌면 `server/Raids.js`만 고치면 된다
- [x] 레이드별 골드 보상표 — 2026-12-31 받음. 난이도마다 전체 골드와 파티로 갔을 때 유통되는 골드를 `server/Raids.js`에 적는다(더보기 비용은 넣지 않음)
- [ ] 원정대 공개 기본값 — 공개 / 비공개
- [ ] 캐릭터 주인 확인 — API로는 본인 캐릭터인지 알 수 없어 남의 이름도 등록할 수 있다. 그대로 둘지, 같은 캐릭터는 한 명만 등록하게 할지
- [ ] 다른 유저 원정대에 다는 댓글 — `Comments`의 `targetType`으로 자리는 마련해 둠, P1에 넣을지 P2로 둘지
