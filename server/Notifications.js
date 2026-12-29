/** 알림: 댓글 · 답글 · 파티 신청 · 신청 결과 (prd.md 3장 P1) */

const NOTIFICATIONS_SHOWN = 50;

/**
 * withLock 안에서 부른다. 내가 한 일은 나에게 알리지 않고,
 * 같은 사람이 같은 곳에 남긴 안 읽은 알림이 있으면 또 쌓지 않는다.
 * type: comment · reply(글) / apply · leave · accepted · rejected(파티)
 */
function notify(userId, actor, type, targetType, targetId) {
  if (userId === actor.id) return;
  if (findRow("Notifications", (n) => isSameNotice(n, userId, actor.id, type, targetId))) return;
  insertRow("Notifications", {
    id: Utilities.getUuid(),
    userId,
    actorId: actor.id,
    type,
    targetType,
    targetId,
    createdAt: new Date().toISOString(),
  });
}

/** 상대가 읽기 전에 없던 일이 된 알림을 거둔다. withLock 안에서 부른다 */
function withdrawNotice(userId, actor, type, targetId) {
  deleteRows("Notifications", (n) => isSameNotice(n, userId, actor.id, type, targetId));
}

function isSameNotice(n, userId, actorId, type, targetId) {
  return !n.isRead && n.userId === userId && n.actorId === actorId && n.type === type && n.targetId === targetId;
}

function countNotifications(body, user) {
  return { unread: readRows("Notifications").filter((n) => n.userId === user.id && !n.isRead).length };
}

function listNotifications(body, user) {
  const mine = readRows("Notifications").filter((n) => n.userId === user.id).reverse();
  return {
    unread: mine.filter((n) => !n.isRead).length,
    notifications: mine.slice(0, NOTIFICATIONS_SHOWN).map((n) => {
      const target = findRow(n.targetType === "party" ? "Parties" : "Posts", (t) => t.id === n.targetId && !t.deletedAt);
      return {
        id: n.id,
        type: n.type,
        actor: noticeActor(n),
        // 지워진 글이면 null. 화면은 링크 없이 보여 준다
        target: target ? { type: n.targetType, id: target.id, title: target.title } : null,
        isRead: Boolean(n.isRead),
        createdAt: n.createdAt,
      };
    }),
  };
}

/** id 하나를 읽음으로. all이 true면 모두 */
function readNotifications(body, user) {
  withLock(() => {
    const rows = readRows("Notifications").filter((n) => n.userId === user.id && !n.isRead && (body.all === true || n.id === body.id));
    updateRows("Notifications", rows, { isRead: "true" });
  });
  return countNotifications(body, user);
}

/** 파티에서는 대표 캐릭터가 아니라 신청하거나 모집한 캐릭터의 이름만 보인다 */
function noticeActor(n) {
  if (n.targetType !== "party") return authorNames()(n.actorId);
  if (n.type === "accepted" || n.type === "rejected") {
    const party = findRow("Parties", (p) => p.id === n.targetId);
    return party ? party.characterName : "모험가";
  }
  const application = findRow("Applications", (a) => a.partyId === n.targetId && a.userId === n.actorId);
  const character = application && findRow("Characters", (c) => c.id === application.characterId);
  return character ? character.name : "모험가";
}
