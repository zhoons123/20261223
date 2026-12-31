/** 주간 숙제 체크. 주마다 weekStart가 달라서 지우지 않아도 저절로 초기화된다 */

/**
 * 이번 주의 시작일과 다음 초기화 시각. 한 주는 수요일 06:00(KST)에 시작한다.
 * KST에서 6시간을 빼면(UTC+3) 하루의 경계가 06:00이 되어 날짜만으로 셀 수 있다.
 */
function weekOf(now) {
  const day = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 4) % 7)); // 수요일이면 0
  const resetAt = new Date(day.getTime() + 7 * 24 * 60 * 60 * 1000 - 3 * 60 * 60 * 1000);
  return { weekStart: day.toISOString().slice(0, 10), resetAt: resetAt.toISOString() };
}

/** 내 캐릭터마다 숙제를 붙인다. 입장할 수 있는 레이드가 없으면 raids는 null */
function attachRaids(userId, characters, weekStart) {
  const done = {};
  readRows("WeeklyChecks").forEach((row) => {
    if (row.userId === userId && row.weekStart === weekStart) done[row.characterId + "|" + row.raidId] = true;
  });
  const chosen = {};
  readRows("Characters").forEach((row) => { if (row.userId === userId) chosen[row.id] = chosenLevels(row); });
  return characters.map((c) => {
    const raids = raidsForPower(c.combatPower, chosen[c.id])
      .map((raid) => Object.assign(raid, { done: Boolean(done[c.id + "|" + raid.id]) }));
    return Object.assign({}, c, { raids: raids.length > 0 ? raids : null });
  });
}

/** 캐릭터가 고른 난이도와 파티 여부. 시트에는 "serka:hard,serka:party"처럼 적는다 */
function chosenLevels(row) {
  return String(row.raidLevels || "").split(",").filter(Boolean);
}

/** 레이드의 난이도를 고른다. 전투력으로 모든 난이도를 갈 수 있는 레이드만 고를 수 있다. 다음 주에도 그대로 남는다 */
function setRaidLevel(body, user) {
  return chooseRaid(body, user, (raid) => {
    const level = raid.levels.length > 1 && raid.levels.find((l) => l.id === body.level);
    if (!level) throw new AppError("BAD_REQUEST", "이 캐릭터가 고를 수 없는 난이도예요.");
    return { level, party: raid.party };
  });
}

/** 동료로 갈지 파티로 갈지 고른다. 난이도는 그 방법으로 갈 수 있는 가장 높은 것으로 바뀐다 */
function setRaidMode(body, user) {
  return chooseRaid(body, user, (raid) => {
    const mode = body.party === true ? "party" : body.party === false ? "solo" : "";
    const level = raid.levels.filter((l) => l.modes.indexOf(mode) !== -1).pop();
    if (!level) throw new AppError("BAD_REQUEST", "이 캐릭터는 그 방법으로 갈 수 있는 난이도가 없어요.");
    return { level, party: body.party };
  });
}

/** pick이 고른 난이도와 파티 여부를 캐릭터에 저장한다 */
function chooseRaid(body, user, pick) {
  return withLock(() => {
    const row = findRow("Characters", (c) => c.id === body.characterId && c.userId === user.id);
    const raid = row && raidsForPower(row.combatPower, chosenLevels(row)).find((r) => r.id === body.raidId);
    if (!raid) throw new AppError("BAD_REQUEST", "이 캐릭터가 갈 수 없는 레이드예요.");
    const { level, party } = pick(raid);
    const chosen = chosenLevels(row).filter((id) => id.split(":")[0] !== raid.id);
    // 가장 높은 난이도는 적지 않는다. 전투력이 오르면 저절로 더 높은 난이도가 나오게
    if (level !== raid.levels[raid.levels.length - 1]) chosen.push(raid.id + ":" + level.id);
    if (party) chosen.push(raid.id + ":party");
    updateRow("Characters", row, { raidLevels: chosen.join(",") });
    return {};
  });
}

/** 체크하거나 푼다. 바꿀 값을 그대로 받아서 같은 요청이 두 번 와도 결과가 같다 */
function setCheck(body, user) {
  const now = new Date();
  const { weekStart } = weekOf(now);
  if (body.weekStart !== weekStart) {
    throw new AppError("WEEK_CHANGED", "새로운 주가 시작돼 숙제가 초기화됐어요.");
  }
  return withLock(() => {
    const character = attachRaids(user.id, listCharacters(user.id), weekStart).find((c) => c.id === body.characterId);
    const raid = character && character.raids && character.raids.find((r) => r.id === body.raidId);
    if (!raid) throw new AppError("BAD_REQUEST", "이 캐릭터가 체크할 수 없는 레이드예요.");

    const checked = body.checked === true;
    if (checked === raid.done) return {};
    if (!checked) {
      deleteRows("WeeklyChecks", (row) =>
        row.characterId === character.id && row.weekStart === weekStart && row.raidId === raid.id);
      return {};
    }
    if (character.raids.filter((r) => r.done).length >= WEEKLY_CLEARS_PER_CHARACTER) {
      throw new AppError("LIMIT", "골드를 받는 레이드는 캐릭터마다 한 주에 " + WEEKLY_CLEARS_PER_CHARACTER + "개까지예요.");
    }
    insertRow("WeeklyChecks", {
      id: Utilities.getUuid(),
      userId: user.id,
      characterId: character.id,
      weekStart,
      raidId: raid.id,
      gold: "", // 골드는 고른 난이도로 화면에서 계산한다. 지난주 기록이 필요해지면 적는다
      checkedAt: now.toISOString(),
    });
    return {};
  });
}
