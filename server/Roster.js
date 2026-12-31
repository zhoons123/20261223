/** 내 원정대: 불러와서 저장하고 보여 주기 (prd.md 3장 P0) */

const SYNC_COOLDOWN_SECONDS = 60;

/** 로스트아크에서 원정대를 받아 저장한다 */
function syncRoster(body, user) {
  const mainCharacter = String(body.mainCharacter || user.mainCharacter || "").trim();
  if (!mainCharacter) throw new AppError("BAD_REQUEST", "대표 캐릭터 이름을 입력해 주세요.");
  if (mainCharacter.length > 20) throw new AppError("BAD_REQUEST", "캐릭터 이름이 너무 길어요.");

  // 새로고침을 연달아 눌러 다른 회원 몫의 호출까지 쓰지 않게 한다
  const cache = CacheService.getScriptCache();
  const cooldownKey = "sync:" + user.id;
  if (cache.get(cooldownKey)) throw new AppError("COOLDOWN", "방금 불러왔어요. 1분 뒤에 다시 시도해 주세요.");

  // API는 느리므로 잠그기 전에 받아 둔다
  const roster = fetchRoster(mainCharacter);
  cache.put(cooldownKey, "1", SYNC_COOLDOWN_SECONDS);

  withLock(() => {
    saveCharacters(user.id, roster);
    // 기다리는 동안 회원 줄 번호가 바뀌었을 수 있어 다시 찾는다
    updateRow("Users", findRow("Users", (row) => row.id === user.id), { mainCharacter });
  });
  // missing: 이번에 전투력 · 모습을 못 받은 캐릭터 수
  return Object.assign(rosterView(user.id, mainCharacter), { missing: roster.filter((c) => c.failed).length });
}

/** 원정대에 이미 있는 캐릭터를 대표로 정한다. 다른 회원에게는 이 이름으로 보인다 */
function setMainCharacter(body, user) {
  const mainCharacter = withLock(() => {
    const character = findRow("Characters", (row) => row.id === body.characterId && row.userId === user.id);
    if (!character) throw new AppError("NOT_FOUND", "내 원정대에 없는 캐릭터예요.");
    updateRow("Users", findRow("Users", (row) => row.id === user.id), { mainCharacter: character.name });
    return character.name;
  });
  keepAdvice(user.id, user.mainCharacter, mainCharacter);
  return { mainCharacter };
}

function getRoster(body, user) {
  return rosterView(user.id, user.mainCharacter);
}

/** 화면에 보낼 원정대. 이번 주 숙제도 함께 담는다 */
function rosterView(userId, mainCharacter) {
  const { weekStart, resetAt } = weekOf(new Date());
  return {
    mainCharacter,
    weekStart,
    resetAt,
    clearLimit: WEEKLY_CLEARS_PER_CHARACTER,
    characters: attachRaids(userId, listCharacters(userId), weekStart),
    advice: lastAdvice(userId, mainCharacter),
  };
}

function saveCharacters(userId, roster) {
  const now = new Date();
  const existing = {};
  readRows("Characters").forEach((row) => { if (row.userId === userId) existing[row.id] = row; });

  const saved = roster.map((c) => {
    const id = characterId(userId, c.name);
    const before = existing[id] || {};
    // 이번에 전투력 · 모습을 못 받았으면 전에 저장한 값을 남긴다
    const profile = c.profile || { combatPower: before.combatPower, image: before.image };
    return {
      id,
      userId,
      name: c.name,
      server: c.server,
      className: c.className,
      itemLevel: c.itemLevel,
      combatPower: profile.combatPower,
      image: profile.image,
      detailJson: before.detailJson,
      updatedAt: now.toISOString(),
      raidLevels: before.raidLevels,
    };
  });

  saved.filter((c) => existing[c.id]).forEach((c) => updateRow("Characters", existing[c.id], c));
  insertRows("Characters", saved.filter((c) => !existing[c.id]));

  // 원정대에서 빠진 캐릭터(삭제 · 이름 변경 · 대표 캐릭터 변경)는 목록에서 뺀다. 성장 기록은 남긴다
  const current = new Set(saved.map((c) => c.id));
  deleteRows("Characters", (row) => row.userId === userId && !current.has(row.id));

  saveGrowth(saved, now);
}

/**
 * 성장 기록은 값이 바뀐 날만 한 줄. 기록이 없는 날은 바로 전 기록과 같다는 뜻이다.
 * 같은 날 다시 바뀌면 그날 줄을 고친다.
 */
function saveGrowth(characters, now) {
  const date = Utilities.formatDate(now, "Asia/Seoul", "yyyy-MM-dd");
  const latest = {};
  readRows("GrowthLogs").forEach((row) => {
    const seen = latest[row.characterId];
    if (!seen || row.date > seen.date) latest[row.characterId] = row;
  });

  const added = [];
  characters.forEach((c) => {
    const values = { itemLevel: c.itemLevel, combatPower: c.combatPower };
    const last = latest[c.id];
    // 빈칸은 null이 아니라 ""로 읽히므로 시트에 적는 모양으로 바꿔 비교한다
    if (last && last.itemLevel === toCell(values.itemLevel) && last.combatPower === toCell(values.combatPower)) return;
    if (last && last.date === date) updateRow("GrowthLogs", last, values);
    else added.push(Object.assign({ id: Utilities.getUuid(), characterId: c.id, date }, values));
  });
  insertRows("GrowthLogs", added);
}

/** 회원 + 이름으로 늘 같은 id를 만든다. 대표 캐릭터를 잘못 바꿨다 되돌려도 성장 기록이 다시 이어진다 */
function characterId(userId, name) {
  return hashToken(userId + "|" + name).slice(0, 32);
}

function listCharacters(userId) {
  return readRows("Characters")
    .filter((row) => row.userId === userId)
    .sort((a, b) => b.itemLevel - a.itemLevel || (a.name < b.name ? -1 : 1)) // 레벨이 같아도 순서가 늘 같게
    .map((row) => ({
      id: row.id,
      name: row.name,
      server: row.server,
      className: row.className,
      itemLevel: row.itemLevel,
      combatPower: row.combatPower === "" ? null : row.combatPower,
      image: row.image,
      updatedAt: row.updatedAt,
    }));
}
