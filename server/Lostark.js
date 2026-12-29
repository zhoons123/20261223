/** 로스트아크 오픈 API 호출. 키는 스크립트 속성 LOSTARK_API_KEY에만 둔다 */

const LOSTARK_BASE = "https://developer-lostark.game.onstove.com";
// 모든 회원이 키 하나(1분 100회)를 나눠 쓰므로, 전투력 · 모습은 레벨 높은 캐릭터만 받는다
const MAX_PROFILES = 20;

/** 원정대 전체. 아이템 레벨 높은 순. 전투력 · 모습을 받지 못한 캐릭터는 profile이 null */
function fetchRoster(mainCharacter) {
  const res = lostarkFetchAll(["/characters/" + encodeURIComponent(mainCharacter) + "/siblings"])[0];
  assertLostarkOk(res);
  const siblings = JSON.parse(res.getContentText() || "null");
  if (!Array.isArray(siblings) || siblings.length === 0) {
    throw new AppError("NOT_FOUND", "캐릭터를 찾지 못했어요. 이름을 확인해 주세요.");
  }

  const roster = siblings
    .map((c) => ({
      name: String(c.CharacterName),
      server: String(c.ServerName || ""),
      className: String(c.CharacterClassName || ""),
      itemLevel: toNumber(c.ItemAvgLevel) || 0,
      profile: null,
    }))
    .sort((a, b) => b.itemLevel - a.itemLevel);

  const targets = roster.slice(0, MAX_PROFILES);
  lostarkFetchAll(targets.map((c) => "/armories/characters/" + encodeURIComponent(c.name) + "/profiles"))
    .forEach((profileRes, i) => {
      // 한 명을 못 받아도 원정대 전체를 실패로 만들지 않는다
      if (profileRes.getResponseCode() !== 200) return;
      const profile = JSON.parse(profileRes.getContentText() || "null");
      if (!profile) return;
      const image = String(profile.CharacterImage || "");
      targets[i].profile = {
        combatPower: toNumber(profile.CombatPower),
        image: image.indexOf("https://") === 0 ? image : "",
      };
    });
  return roster;
}

function lostarkFetchAll(paths) {
  const key = PropertiesService.getScriptProperties().getProperty("LOSTARK_API_KEY");
  if (!key) throw new AppError("CONFIG", "서버의 스크립트 속성에 LOSTARK_API_KEY가 없어요.");
  try {
    return UrlFetchApp.fetchAll(paths.map((path) => ({
      url: LOSTARK_BASE + path,
      headers: { accept: "application/json", authorization: "bearer " + key.trim() },
      muteHttpExceptions: true,
    })));
  } catch (err) {
    // 원래 오류에는 요청 정보가 들어 있을 수 있어 로그에도 남기지 않는다
    throw new AppError("LOSTARK", "로스트아크 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}

function assertLostarkOk(res) {
  const status = res.getResponseCode();
  if (status === 200) return;
  if (status === 401 || status === 403) throw new AppError("CONFIG", "로스트아크 API 키가 올바르지 않아요. 스크립트 속성을 확인해 주세요.");
  if (status === 404) throw new AppError("NOT_FOUND", "캐릭터를 찾지 못했어요. 이름을 확인해 주세요.");
  if (status === 429) throw new AppError("RATE_LIMIT", "요청이 많아요. 1분 뒤에 다시 시도해 주세요.");
  if (status === 503) throw new AppError("MAINTENANCE", "로스트아크 서버가 점검 중이에요.");
  throw new AppError("LOSTARK", "로스트아크 정보를 가져오지 못했어요. (" + status + ")");
}

/** "1,640.00" → 1640. 값이 없으면 null */
function toNumber(text) {
  if (text === undefined || text === null || text === "") return null;
  const n = Number(String(text).replace(/,/g, ""));
  return isFinite(n) ? n : null;
}
