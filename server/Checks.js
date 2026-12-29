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

/** 레벨 순으로 정렬된 내 캐릭터에 숙제를 붙인다. 상위 캐릭터가 아니면 raids는 null */
function attachRaids(userId, characters, weekStart) {
  const done = {};
  readRows("WeeklyChecks").forEach((row) => {
    if (row.userId === userId && row.weekStart === weekStart) done[row.characterId + "|" + row.raidId] = true;
  });
  return characters.map((c, rank) => {
    if (rank >= RAID_CHARACTER_COUNT) return Object.assign({}, c, { raids: null });
    const isDone = (raid) => Boolean(done[c.id + "|" + raid.id]);
    const visible = raidsForLevel(c.itemLevel);
    // 레벨이 올라 목록에서 밀려난 레이드도 이번 주에 체크했으면 계속 보여 준다
    const raids = RAIDS.filter((raid) => visible.indexOf(raid) !== -1 || isDone(raid))
      .map((raid) => ({ id: raid.id, name: raid.name, done: isDone(raid) }));
    return Object.assign({}, c, { raids });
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
      throw new AppError("LIMIT", "한 캐릭터는 한 주에 " + WEEKLY_CLEARS_PER_CHARACTER + "개까지 체크할 수 있어요.");
    }
    insertRow("WeeklyChecks", {
      id: Utilities.getUuid(),
      userId: user.id,
      characterId: character.id,
      weekStart,
      raidId: raid.id,
      gold: "", // 골드 보상표가 정해지면 체크한 때의 골드를 적는다
      checkedAt: now.toISOString(),
    });
    return {};
  });
}
