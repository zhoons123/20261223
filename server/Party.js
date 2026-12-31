/** 파티 모집 · 참가 신청 (prd.md 3장 P1). 글쓴이와 신청자는 그 파티에 갈 캐릭터 이름으로 보인다 */

const PARTY_CAPACITIES = [4, 8, 16];
const PARTIES_PER_PAGE = 20;
const PARTY_TITLE_MAX = 60;
const PARTY_CONTENT_MAX = 1000;
const PARTY_MESSAGE_MAX = 100;

/** filter: open(모집 중) · mine(내가 모집했거나 신청한 것) · 그 외는 전체 */
function listParties(body, user) {
  const applications = readRows("Applications");
  const joined = {};
  applications.forEach((a) => { if (a.userId === user.id && a.status !== "canceled") joined[a.partyId] = a.status; });

  const parties = readRows("Parties")
    .filter((p) => !p.deletedAt)
    .filter((p) => {
      if (body.filter === "open") return partyState(p, applications) === "open";
      if (body.filter === "mine") return p.userId === user.id || Boolean(joined[p.id]);
      return true;
    })
    .reverse();
  const pageCount = Math.max(1, Math.ceil(parties.length / PARTIES_PER_PAGE));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number(body.page)) || 1));
  return {
    page,
    pageCount,
    parties: parties.slice((page - 1) * PARTIES_PER_PAGE, page * PARTIES_PER_PAGE).map((p) => Object.assign(partyView(p, applications), {
      mine: p.userId === user.id,
      applied: joined[p.id] || "",
      // 신청이 와 있는지 글쓴이에게만 알린다
      pendingCount: p.userId === user.id ? applications.filter((a) => a.partyId === p.id && a.status === "pending").length : 0,
    })),
  };
}

/** 파티로 갈 수 있는 난이도만 모집한다 */
const partyRaids = () => RAID_LEVELS.filter((raid) => raid.modes.indexOf("party") !== -1);

/** 모집 글 작성 창에 필요한 것: 레이드 목록과 내 캐릭터 */
function getPartyOptions(body, user) {
  return {
    raids: partyRaids(),
    capacities: PARTY_CAPACITIES,
    characters: listCharacters(user.id),
  };
}

function getParty(body, user) {
  const party = requireParty(body.id);
  const mine = party.userId === user.id;
  const characters = {};
  readRows("Characters").forEach((c) => { characters[c.id] = c; });
  const applications = readRows("Applications").filter((a) => a.partyId === party.id);
  const member = (characterId, name) => {
    const c = characters[characterId];
    if (!c) return { name: name || "지금은 없는 캐릭터", server: "", className: "", itemLevel: null, combatPower: null, image: "" };
    return {
      name: name || c.name,
      server: c.server,
      className: c.className,
      itemLevel: c.itemLevel,
      combatPower: c.combatPower === "" ? null : c.combatPower,
      image: c.image,
    };
  };
  const applicant = (a) => Object.assign({ id: a.id }, member(a.characterId));
  const application = applications.find((a) => a.userId === user.id && a.status !== "canceled");

  return {
    party: Object.assign(partyView(party, applications), { content: party.content, mine }),
    members: [Object.assign({ id: party.id, leader: true }, member(party.characterId, party.characterName))]
      .concat(applications.filter((a) => a.status === "accepted").map(applicant)),
    // 기다리는 신청과 남긴 말은 글쓴이만 본다
    pending: mine ? applications.filter((a) => a.status === "pending").map((a) => Object.assign(applicant(a), { message: a.message })) : [],
    application: application ? { status: application.status, name: member(application.characterId).name } : null,
    // 내가 신청할 수 있는 캐릭터. 안 되는 캐릭터는 이유를 함께 보낸다
    characters: mine ? [] : listCharacters(user.id).map((c) => Object.assign(c, { reason: cannotJoin(party, c) })),
  };
}

function createParty(body, user) {
  const raid = partyRaids().find((r) => r.id === body.raidId);
  if (!raid) throw new AppError("BAD_REQUEST", "레이드를 골라 주세요.");
  const capacity = Number(body.capacity);
  if (PARTY_CAPACITIES.indexOf(capacity) === -1) throw new AppError("BAD_REQUEST", "모집 인원을 골라 주세요.");
  const startAt = new Date(typeof body.startAt === "string" ? body.startAt : "");
  if (isNaN(startAt.getTime())) throw new AppError("BAD_REQUEST", "출발 시각을 골라 주세요.");
  if (startAt.getTime() <= Date.now()) throw new AppError("BAD_REQUEST", "출발 시각은 지금보다 뒤여야 해요.");
  const input = {
    raidId: raid.id,
    capacity,
    startAt: startAt.toISOString(),
    title: requireText(body.title, PARTY_TITLE_MAX, "제목").replace(/\s+/g, " "),
    content: requireText(body.content, PARTY_CONTENT_MAX, "내용"),
    minItemLevel: partyNumber(body.minItemLevel, "최소 아이템 레벨"),
    // 레이드에 필요한 전투력보다 낮은 조건은 뜻이 없어 그 전투력으로 맞춘다
    minCombatPower: Math.max(raid.minPower, partyNumber(body.minCombatPower, "최소 전투력")),
  };
  checkCooldown("party", user.id);

  const id = Utilities.getUuid();
  withLock(() => {
    const character = requireMyCharacter(body.characterId, user);
    if ((Number(character.combatPower) || 0) < raid.minPower) throw new AppError("BAD_REQUEST", "이 캐릭터는 " + raid.name + "에 갈 전투력이 부족해요.");
    insertRow("Parties", Object.assign({
      id,
      userId: user.id,
      characterId: character.id,
      characterName: character.name, // 나중에 원정대를 바꿔도 글쓴이 이름이 남게 한다
      status: "open",
      createdAt: new Date().toISOString(),
    }, input));
  });
  startCooldown("party", user.id, 10);
  return getParty({ id }, user);
}

/** 글쓴이가 모집을 마감하거나 다시 연다 */
function setPartyClosed(body, user) {
  withLock(() => {
    const party = requireParty(body.id);
    requireOwner(party, user);
    updateRow("Parties", party, { status: body.closed === true ? "closed" : "open" });
  });
  return getParty(body, user);
}

function deleteParty(body, user) {
  withLock(() => {
    const party = requireParty(body.id);
    requireOwner(party, user);
    updateRow("Parties", party, { deletedAt: new Date().toISOString() });
  });
  return {};
}

function applyToParty(body, user) {
  const message = String(body.message || "").replace(/\s+/g, " ").trim();
  if (message.length > PARTY_MESSAGE_MAX) throw new AppError("BAD_REQUEST", "남길 말은 " + PARTY_MESSAGE_MAX + "자까지 쓸 수 있어요.");
  withLock(() => {
    const party = requireParty(body.id);
    if (party.userId === user.id) throw new AppError("BAD_REQUEST", "내가 모집한 파티예요.");
    if (partyState(party, readRows("Applications")) !== "open") throw new AppError("CLOSED", "모집이 끝난 파티예요.");
    const before = findRow("Applications", (a) => a.partyId === party.id && a.userId === user.id);
    if (before && before.status === "rejected") throw new AppError("BAD_REQUEST", "이미 거절된 신청이에요.");
    if (before && before.status !== "canceled") throw new AppError("BAD_REQUEST", "이미 신청한 파티예요.");
    const character = requireMyCharacter(body.characterId, user);
    const reason = cannotJoin(party, character);
    if (reason) throw new AppError("BAD_REQUEST", reason);

    const now = new Date().toISOString();
    const application = { characterId: character.id, message, status: "pending", updatedAt: now };
    // 한 사람은 한 파티에 한 줄만 쓴다. 취소했다가 다시 신청하면 그 줄을 고친다
    if (before) updateRow("Applications", before, application);
    else insertRow("Applications", Object.assign({ id: Utilities.getUuid(), partyId: party.id, userId: user.id, createdAt: now }, application));
    notify(party.userId, user, "apply", "party", party.id);
  });
  return getParty(body, user);
}

function cancelApplication(body, user) {
  withLock(() => {
    const party = requireParty(body.id);
    const mine = findRow("Applications", (a) => a.partyId === party.id && a.userId === user.id && (a.status === "pending" || a.status === "accepted"));
    if (!mine) throw new AppError("NOT_FOUND", "취소할 신청이 없어요.");
    updateRow("Applications", mine, { status: "canceled", updatedAt: new Date().toISOString() });
    if (mine.status === "accepted") notify(party.userId, user, "leave", "party", party.id);
    else withdrawNotice(party.userId, user, "apply", party.id);
  });
  return getParty(body, user);
}

function decideApplication(body, user) {
  if (typeof body.accept !== "boolean") throw new AppError("BAD_REQUEST", "수락할지 거절할지 골라 주세요.");
  withLock(() => {
    const party = requireParty(body.id);
    requireOwner(party, user);
    const application = findRow("Applications", (a) => a.id === body.applicationId && a.partyId === party.id && a.status === "pending");
    if (!application) throw new AppError("NOT_FOUND", "취소됐거나 이미 처리한 신청이에요.");
    if (body.accept && memberCount(party, readRows("Applications")) >= party.capacity) throw new AppError("CLOSED", "인원이 모두 찼어요.");
    updateRow("Applications", application, { status: body.accept ? "accepted" : "rejected", updatedAt: new Date().toISOString() });
    notify(application.userId, user, body.accept ? "accepted" : "rejected", "party", party.id);
  });
  return getParty(body, user);
}

function partyView(party, applications) {
  return {
    id: party.id,
    raid: raidName(party.raidId),
    title: party.title,
    author: party.characterName,
    minItemLevel: party.minItemLevel || 0,
    minCombatPower: party.minCombatPower || 0,
    capacity: party.capacity,
    memberCount: memberCount(party, applications),
    startAt: party.startAt,
    createdAt: party.createdAt,
    state: partyState(party, applications),
  };
}

/** 글쓴이를 포함한 인원 */
function memberCount(party, applications) {
  return 1 + applications.filter((a) => a.partyId === party.id && a.status === "accepted").length;
}

/** 정원과 시각은 그때그때 계산한다. 누가 취소하면 저절로 다시 모집 중이 된다 */
function partyState(party, applications) {
  if (new Date(party.startAt).getTime() <= Date.now()) return "past";
  if (party.status === "closed") return "closed";
  return memberCount(party, applications) >= party.capacity ? "full" : "open";
}

/** 신청할 수 없는 이유. 신청할 수 있으면 빈 글자 */
function cannotJoin(party, character) {
  if (character.itemLevel < party.minItemLevel) return "아이템 레벨이 부족해요";
  if (party.minCombatPower > 0) {
    if (character.combatPower === null || character.combatPower === "") return "전투력을 알 수 없어요";
    if (character.combatPower < party.minCombatPower) return "전투력이 부족해요";
  }
  return "";
}

function requireParty(id) {
  const party = id && findRow("Parties", (p) => p.id === id && !p.deletedAt);
  if (!party) throw new AppError("NOT_FOUND", "모집 글이 없거나 지워졌어요.");
  return party;
}

function requireMyCharacter(id, user) {
  const character = id && findRow("Characters", (c) => c.id === id && c.userId === user.id);
  if (!character) throw new AppError("BAD_REQUEST", "내 원정대에서 캐릭터를 골라 주세요.");
  return character;
}

/** 비워 두면 0(조건 없음) */
function partyNumber(value, label) {
  if (value === undefined || value === null || value === "") return 0;
  const n = Number(value);
  if (!isFinite(n) || n < 0 || n > 1000000) throw new AppError("BAD_REQUEST", label + "을 숫자로 입력해 주세요.");
  return Math.round(n * 100) / 100;
}
