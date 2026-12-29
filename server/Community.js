/** 커뮤니티: 게시글 · 댓글 · 답글 · 좋아요 (prd.md 3장 P1) */

const POST_CATEGORIES = ["자유", "질문", "공략"];
const POSTS_PER_PAGE = 20;
const TITLE_MAX = 60;
const POST_MAX = 5000;
const COMMENT_MAX = 500;

function listPosts(body, user) {
  const category = POST_CATEGORIES.indexOf(body.category) !== -1 ? body.category : "";
  const posts = readRows("Posts").filter((p) => !p.deletedAt && (!category || p.category === category)).reverse(); // 새 글이 아래에 쌓인다
  const pageCount = Math.max(1, Math.ceil(posts.length / POSTS_PER_PAGE));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number(body.page)) || 1));
  const shown = posts.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE);

  const nameOf = authorNames();
  const likes = readRows("Likes");
  const comments = readRows("Comments").filter((c) => c.targetType === "post" && !c.deletedAt);
  return {
    page,
    pageCount,
    posts: shown.map((p) => ({
      id: p.id,
      category: p.category,
      title: p.title,
      author: nameOf(p.userId),
      createdAt: p.createdAt,
      likeCount: likes.filter((l) => l.postId === p.id).length,
      commentCount: comments.filter((c) => c.targetId === p.id).length,
    })),
  };
}

function getPost(body, user) {
  const post = requirePost(body.id);
  const nameOf = authorNames();
  return {
    post: Object.assign({
      id: post.id,
      category: post.category,
      title: post.title,
      content: post.content,
      author: nameOf(post.userId),
      mine: post.userId === user.id,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    }, likeState(post.id, user.id)),
    comments: commentTree(post.id, user.id, nameOf),
  };
}

function createPost(body, user) {
  const input = postInput(body);
  checkCooldown("post", user.id);
  const id = Utilities.getUuid();
  withLock(() => insertRow("Posts", Object.assign({ id, userId: user.id, createdAt: new Date().toISOString() }, input)));
  startCooldown("post", user.id, 10);
  return getPost({ id }, user);
}

function updatePost(body, user) {
  const input = postInput(body);
  withLock(() => {
    const post = requirePost(body.id);
    requireOwner(post, user);
    updateRow("Posts", post, Object.assign({ updatedAt: new Date().toISOString() }, input));
  });
  return getPost(body, user);
}

function deletePost(body, user) {
  withLock(() => {
    const post = requirePost(body.id);
    requireOwner(post, user);
    updateRow("Posts", post, { deletedAt: new Date().toISOString() });
  });
  return {};
}

function createComment(body, user) {
  const content = requireText(body.content, COMMENT_MAX, "댓글");
  checkCooldown("comment", user.id);
  const postId = withLock(() => {
    const post = requirePost(body.postId);
    let parentId = "";
    let repliedTo = "";
    if (body.parentId) {
      const parent = findRow("Comments", (c) => c.id === body.parentId && c.targetType === "post" && c.targetId === post.id && !c.deletedAt);
      if (!parent) throw new AppError("NOT_FOUND", "답글을 달 댓글이 지워졌어요.");
      parentId = parent.parentId || parent.id; // 답글의 답글도 같은 묶음에 둔다
      repliedTo = parent.userId;
    }
    insertRow("Comments", {
      id: Utilities.getUuid(),
      targetType: "post",
      targetId: post.id,
      parentId,
      userId: user.id,
      content,
      createdAt: new Date().toISOString(),
    });
    if (repliedTo) notify(repliedTo, user, "reply", "post", post.id);
    // 글쓴이의 댓글에 단 답글이면 답글 알림 하나만 보낸다
    if (repliedTo !== post.userId) notify(post.userId, user, "comment", "post", post.id);
    return post.id;
  });
  startCooldown("comment", user.id, 3);
  return { comments: commentTree(postId, user.id, authorNames()) };
}

function deleteComment(body, user) {
  const postId = withLock(() => {
    const comment = findRow("Comments", (c) => c.id === body.id && c.targetType === "post" && !c.deletedAt);
    if (!comment) throw new AppError("NOT_FOUND", "이미 지워진 댓글이에요.");
    requireOwner(comment, user);
    updateRow("Comments", comment, { deletedAt: new Date().toISOString() });
    return comment.targetId;
  });
  return { comments: commentTree(postId, user.id, authorNames()) };
}

/** 켜고 끄기를 화면이 정해서 보낸다. 같은 요청이 두 번 와도 결과가 같다 */
function setLike(body, user) {
  return withLock(() => {
    const post = requirePost(body.postId);
    const mine = (l) => l.postId === post.id && l.userId === user.id;
    const exists = Boolean(findRow("Likes", mine));
    if (body.liked === true && !exists) {
      insertRow("Likes", { id: Utilities.getUuid(), postId: post.id, userId: user.id, createdAt: new Date().toISOString() });
    } else if (body.liked === false && exists) {
      deleteRows("Likes", mine);
    }
    return likeState(post.id, user.id);
  });
}

function likeState(postId, userId) {
  const likes = readRows("Likes").filter((l) => l.postId === postId);
  return { likeCount: likes.length, liked: likes.some((l) => l.userId === userId) };
}

/** 댓글마다 답글을 묶는다. 지운 댓글은 남은 답글이 있을 때만 자리를 남기고 내용은 보내지 않는다 */
function commentTree(postId, userId, nameOf) {
  const rows = readRows("Comments").filter((c) => c.targetType === "post" && c.targetId === postId);
  const view = (c) => (c.deletedAt
    ? { id: c.id, deleted: true }
    : { id: c.id, author: nameOf(c.userId), content: c.content, createdAt: c.createdAt, mine: c.userId === userId });
  return rows
    .filter((c) => !c.parentId)
    .map((c) => Object.assign(view(c), { replies: rows.filter((r) => r.parentId === c.id && !r.deletedAt).map(view) }))
    .filter((c) => !c.deleted || c.replies.length > 0);
}

/** 글쓴이는 대표 캐릭터 이름으로 보여 준다. 구글 이름은 실명일 수 있어 다른 회원에게 보내지 않는다 */
function authorNames() {
  const names = {};
  readRows("Users").forEach((u) => { names[u.id] = u.mainCharacter; });
  return (userId) => names[userId] || "모험가";
}

function requirePost(id) {
  const post = id && findRow("Posts", (p) => p.id === id && !p.deletedAt);
  if (!post) throw new AppError("NOT_FOUND", "글이 없거나 지워졌어요.");
  return post;
}

function requireOwner(row, user) {
  if (row.userId !== user.id) throw new AppError("FORBIDDEN", "내가 쓴 것만 고치거나 지울 수 있어요.");
}

function postInput(body) {
  if (POST_CATEGORIES.indexOf(body.category) === -1) throw new AppError("BAD_REQUEST", "분류를 골라 주세요.");
  return {
    category: body.category,
    title: requireText(body.title, TITLE_MAX, "제목").replace(/\s+/g, " "),
    content: requireText(body.content, POST_MAX, "내용"),
  };
}

function requireText(value, max, label) {
  const text = (typeof value === "string" ? value : "").replace(/\r\n?/g, "\n").trim();
  if (!text) throw new AppError("BAD_REQUEST", label + "을 입력해 주세요.");
  if (text.length > max) throw new AppError("BAD_REQUEST", label + "은 " + max + "자까지 쓸 수 있어요.");
  return text;
}

/** 같은 글을 연달아 올리지 않게 한다 */
function checkCooldown(kind, userId) {
  if (CacheService.getScriptCache().get(kind + ":" + userId)) {
    throw new AppError("COOLDOWN", "방금 올렸어요. 몇 초 뒤에 다시 시도해 주세요.");
  }
}

function startCooldown(kind, userId, seconds) {
  CacheService.getScriptCache().put(kind + ":" + userId, "1", seconds);
}
