/**
 * 지운 지 30일이 지난 글 · 댓글 · 모집 글을 시트에서 완전히 지운다. 되살릴 수 없다.
 * 시간 예약은 구글 권한을 더 받아야 해서, 하루에 한 번 누군가 앱을 열 때 정리한다.
 */

const PURGE_AFTER_DAYS = 30;

/** 정리하다 실패해도 앱을 여는 데는 영향이 없게 한다. 다음 날 다시 한다 */
function purgeOncePerDay() {
  try {
    const props = PropertiesService.getScriptProperties();
    const today = new Date().toISOString().slice(0, 10);
    if (props.getProperty("purgedOn") === today) return;
    props.setProperty("purgedOn", today);
    purgeDeleted(new Date());
  } catch (err) {
    console.error(err && err.stack ? err.stack : String(err));
  }
}

function purgeDeleted(now) {
  const limit = now.getTime() - PURGE_AFTER_DAYS * 24 * 60 * 60 * 1000;
  // 날짜를 읽을 수 없으면 NaN이라 지우지 않는다
  const expired = (row) => Boolean(row.deletedAt) && new Date(row.deletedAt).getTime() <= limit;
  if (!["Posts", "Comments", "Parties"].some((name) => readRows(name).some(expired))) return;

  withLock(() => {
    const posts = idSet(readRows("Posts").filter(expired));
    const parties = idSet(readRows("Parties").filter(expired));
    // 딸린 것부터 지운다. 중간에 멈춰도 원래 글이 남아 다음 날 이어서 지울 수 있다
    deleteRows("Comments", (c) => c.targetType === "post" && posts[c.targetId]);
    deleteRows("Likes", (l) => posts[l.postId]);
    deleteRows("Applications", (a) => parties[a.partyId]);
    deleteRows("Notifications", (n) => (n.targetType === "party" ? parties : posts)[n.targetId]);
    deleteRows("Posts", (p) => posts[p.id]);
    deleteRows("Parties", (p) => parties[p.id]);

    // 답글이 남은 댓글은 답글을 묶을 자리가 필요해 내용만 지운다
    deleteRows("Comments", (c) => c.parentId && expired(c));
    const parents = {};
    readRows("Comments").forEach((c) => { if (c.parentId) parents[c.parentId] = true; });
    deleteRows("Comments", (c) => expired(c) && !parents[c.id]);
    updateRows("Comments", readRows("Comments").filter((c) => expired(c) && c.content), { content: "" });
  });
}

function idSet(rows) {
  const ids = {};
  rows.forEach((row) => { ids[row.id] = true; });
  return ids;
}
