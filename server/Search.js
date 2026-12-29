/** 캐릭터 검색: 이름이 정확히 같은 캐릭터 한 명의 정보만 보여 준다. 시트에는 저장하지 않는다 */

const SEARCH_CACHE_SECONDS = 5 * 60;
const SEARCH_LIMIT_PER_MINUTE = 10; // 게임 API 한도(1분 100회)를 모든 회원이 나눠 쓴다

function searchCharacter(body, user) {
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("BAD_REQUEST", "캐릭터 이름을 입력해 주세요.");
  if (!/^[0-9A-Za-z가-힣]{1,20}$/.test(name)) {
    throw new AppError("BAD_REQUEST", "캐릭터 이름은 한글, 영문, 숫자로만 입력해 주세요.");
  }

  const cache = CacheService.getScriptCache();
  const cacheKey = "character:" + hashToken(name);
  const saved = cache.get(cacheKey);
  if (saved) return { character: JSON.parse(saved) };

  const countKey = "searchCount:" + user.id + ":" + Math.floor(Date.now() / 60000);
  const count = Number(cache.get(countKey)) || 0;
  if (count >= SEARCH_LIMIT_PER_MINUTE) throw new AppError("COOLDOWN", "검색을 많이 했어요. 1분 뒤에 다시 시도해 주세요.");
  cache.put(countKey, String(count + 1), 120);

  const character = fetchCharacter(name);
  cache.put(cacheKey, JSON.stringify(character), SEARCH_CACHE_SECONDS);
  return { character };
}
