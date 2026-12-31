# ARKive+

로스트아크 모험가 관리 서비스 — React(Vercel) · Google Apps Script · Google Sheets.
기획은 [prd.md](prd.md).

## 처음 연결하기

### 1. 서버 (Apps Script)
1. `ARKive+` 스프레드시트에서 **확장 프로그램 → Apps Script**를 연다. 이렇게 만들면 시트와 저절로 연결된다.
2. `server/`의 파일을 넣는다: `Code` · `Auth` · `Db` · `Setup` · `Lostark` · `Roster` · `Raids` · `Checks` · `Ai` · `Search` · `Community` · `Party` · `Notifications` · `Home` · `Purge`, 그리고 HTML 파일 `ApiDoc`. `appsscript.json`은 프로젝트 설정에서 "매니페스트 파일 표시"를 켜야 보인다.
3. **프로젝트 설정 → 스크립트 속성**에 `GOOGLE_CLIENT_ID` · `LOSTARK_API_KEY` · `GEMINI_API_KEY`를 넣는다.
4. `setupDatabase`를 실행하고 권한을 승인한다 → 시트 12개와 열 이름이 생긴다.
5. **배포 → 새 배포 → 웹 앱** (실행: 나 / 액세스: 모든 사용자) → `/exec` 주소를 복사한다.

서버 코드를 고치면 **배포 관리 → 수정 → 새 버전**으로 배포해야 반영되고, 주소는 그대로다.

### 2. 화면 (React)
```
cd client
npm install
```
`.env.example`을 `.env.local`로 복사해 `VITE_GOOGLE_CLIENT_ID`와 `VITE_GAS_URL`을 채우고 `npm run dev`.

Google Cloud Console의 OAuth 클라이언트 → **승인된 자바스크립트 원본**에 `http://localhost:5173`과 배포 뒤 Vercel 주소가 있어야 한다.
