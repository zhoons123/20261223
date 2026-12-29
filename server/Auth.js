/** 구글 로그인 검증과 세션 (prd.md 5장 · 6장) */

const ALLOWED_ISSUERS = ["accounts.google.com", "https://accounts.google.com"];
const SESSION_DAYS = 14;
const SESSION_CACHE_SECONDS = 60 * 60; // 요청마다 Sessions 시트를 읽지 않게 한다

/** 구글 ID 토큰을 확인하고 회원으로 저장한 뒤 세션을 준다 */
function login(idToken) {
  const google = verifyGoogleIdToken(idToken);
  return withLock(() => {
    const { user, isNewUser } = saveUser(google);
    return { user: toMyProfile(user), isNewUser, session: createSession(user.id) };
  });
}

function logout(session) {
  const tokenHash = hashToken(session);
  withLock(() => deleteRows("Sessions", (row) => row.tokenHash === tokenHash));
  CacheService.getScriptCache().remove("session:" + tokenHash);
  return {};
}

/** 세션의 주인을 찾는다. 없거나 만료됐으면 UNAUTHORIZED */
function requireUser(session) {
  if (!session) throw new AppError("UNAUTHORIZED", "로그인이 필요해요.");
  const tokenHash = hashToken(session);
  const cache = CacheService.getScriptCache();
  const cached = JSON.parse(cache.get("session:" + tokenHash) || "null");
  const found = cached || findRow("Sessions", (row) => row.tokenHash === tokenHash);
  if (!found || new Date(found.expiresAt).getTime() <= Date.now()) {
    throw new AppError("UNAUTHORIZED", "로그인이 만료됐어요. 다시 로그인해 주세요.");
  }
  if (!cached) {
    cache.put("session:" + tokenHash, JSON.stringify({ userId: found.userId, expiresAt: found.expiresAt }), SESSION_CACHE_SECONDS);
  }
  const user = findRow("Users", (row) => row.id === found.userId);
  if (!user) throw new AppError("UNAUTHORIZED", "회원 정보를 찾지 못했어요. 다시 로그인해 주세요.");
  return user;
}

function verifyGoogleIdToken(token) {
  if (!token) throw new AppError("BAD_REQUEST", "로그인 토큰이 없어요.");
  const clientId = PropertiesService.getScriptProperties().getProperty("GOOGLE_CLIENT_ID");
  if (!clientId) throw new AppError("CONFIG", "서버의 스크립트 속성에 GOOGLE_CLIENT_ID가 없어요.");

  // 서명과 만료는 구글이 확인해 준다
  const res = UrlFetchApp.fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(token),
    { muteHttpExceptions: true },
  );
  if (res.getResponseCode() !== 200) throw new AppError("INVALID_TOKEN", "유효하지 않은 로그인이에요.");
  const info = JSON.parse(res.getContentText());

  // 다른 앱에서 받은 토큰을 가져와 로그인하는 것을 막는다
  if (info.aud !== clientId) throw new AppError("INVALID_TOKEN", "이 앱을 위해 발급된 로그인이 아니에요.");
  if (ALLOWED_ISSUERS.indexOf(info.iss) === -1) throw new AppError("INVALID_TOKEN", "발급자가 올바르지 않아요.");
  if (!(Number(info.exp) * 1000 > Date.now())) throw new AppError("INVALID_TOKEN", "만료된 로그인이에요.");
  if (String(info.email_verified) !== "true") throw new AppError("INVALID_TOKEN", "이메일이 인증되지 않은 계정이에요.");

  return { sub: String(info.sub), email: info.email || "", name: info.name || "", picture: info.picture || "" };
}

/** 처음이면 새 줄, 있던 회원이면 바뀌는 값만 고친다. 닉네임은 회원이 바꿀 수 있어 덮어쓰지 않는다 */
function saveUser(google) {
  const now = new Date().toISOString();
  const existing = findRow("Users", (row) => row.googleSub === google.sub);
  if (existing) {
    const changes = { email: google.email, picture: google.picture, lastLoginAt: now };
    updateRow("Users", existing, changes);
    return { user: Object.assign({}, existing, changes), isNewUser: false };
  }
  const user = {
    id: Utilities.getUuid(),
    googleSub: google.sub,
    email: google.email,
    nickname: google.name || "모험가",
    picture: google.picture,
    mainCharacter: "",
    bio: "",
    isPublic: "false", // 회원이 직접 켜기 전에는 공개하지 않는다
    createdAt: now,
    lastLoginAt: now,
  };
  insertRow("Users", user);
  return { user, isNewUser: true };
}

/** 세션 토큰은 회원에게만 주고, 시트에는 해시만 남긴다 */
function createSession(userId) {
  const now = Date.now();
  deleteRows("Sessions", (row) => new Date(row.expiresAt).getTime() <= now); // 만료된 줄이 쌓이지 않게
  const token = Utilities.getUuid() + Utilities.getUuid();
  insertRow("Sessions", {
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(now + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(now).toISOString(),
  });
  return token;
}

function hashToken(token) {
  // 문자셋을 정하지 않으면 한글이 모두 ?로 바뀌어, 글자 수가 같은 이름의 해시가 같아진다
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token), Utilities.Charset.UTF_8);
  return bytes.map((b) => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
}

/** 본인에게만 주는 정보. 다른 회원에게 보낼 때는 이 함수를 쓰지 않는다 (이메일이 들어 있음) */
function toMyProfile(user) {
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    picture: user.picture,
    mainCharacter: user.mainCharacter,
    bio: user.bio,
    isPublic: user.isPublic === "true",
  };
}
