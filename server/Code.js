/**
 * ARKive+ 서버 진입점.
 *
 * 요청: POST { action, session?, ...데이터 }  (Content-Type은 text/plain — CORS 사전 요청을 피하려고)
 * 응답: { ok: true, ... } 또는 { ok: false, code, error }
 */

// 로그인하지 않아도 부를 수 있는 action
const PUBLIC_ACTIONS = {
  "auth.login": (body) => login(body.token),
};

// 로그인이 필요한 action. 누구인지는 화면이 보낸 값이 아니라 세션으로 정한 user만 믿는다.
const USER_ACTIONS = {
  "auth.me": (body, user) => {
    purgeOncePerDay(); // 화면이 기다리지 않는 요청이라 여기서 한다
    return { user: toMyProfile(user) };
  },
  "auth.logout": (body) => logout(body.session),
  "home.get": getHome,
  "roster.list": getRoster,
  "roster.sync": syncRoster,
  "roster.setMain": setMainCharacter,
  "characters.search": searchCharacter,
  "checks.set": setCheck,
  "raids.setLevel": setRaidLevel,
  "raids.setMode": setRaidMode,
  "ai.recommend": recommend,
  "posts.list": listPosts,
  "posts.get": getPost,
  "posts.create": createPost,
  "posts.update": updatePost,
  "posts.delete": deletePost,
  "comments.create": createComment,
  "comments.delete": deleteComment,
  "likes.set": setLike,
  "parties.list": listParties,
  "parties.options": getPartyOptions,
  "parties.get": getParty,
  "parties.create": createParty,
  "parties.setClosed": setPartyClosed,
  "parties.delete": deleteParty,
  "applications.create": applyToParty,
  "applications.cancel": cancelApplication,
  "applications.decide": decideApplication,
  "notifications.count": countNotifications,
  "notifications.list": listNotifications,
  "notifications.read": readNotifications,
};

/** 화면에 그대로 보여 줘도 되는 오류 */
class AppError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function doPost(e) {
  readCache = {};
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    return jsonResponse(Object.assign({ ok: true }, route(body)));
  } catch (err) {
    if (err instanceof AppError) {
      return jsonResponse({ ok: false, code: err.code, error: err.message });
    }
    // 예상하지 못한 오류는 내부 정보가 새지 않게 로그에만 남긴다 (토큰 · 세션은 남기지 않음)
    console.error(err && err.stack ? err.stack : String(err));
    return jsonResponse({ ok: false, code: "SERVER", error: "서버에서 오류가 났어요. 잠시 후 다시 시도해 주세요." });
  }
}

function route(body) {
  const action = String(body.action || "");
  if (Object.prototype.hasOwnProperty.call(PUBLIC_ACTIONS, action)) {
    return PUBLIC_ACTIONS[action](body);
  }
  if (Object.prototype.hasOwnProperty.call(USER_ACTIONS, action)) {
    return USER_ACTIONS[action](body, requireUser(body.session));
  }
  throw new AppError("BAD_REQUEST", "알 수 없는 요청이에요.");
}

/** 브라우저로 웹앱 주소를 열면 API 문서(ApiDoc.html)를 보여 준다 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile("ApiDoc")
    .setTitle("ARKive+ API 문서")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
