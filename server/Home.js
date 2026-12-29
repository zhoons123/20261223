/** 홈 화면의 최근 글과 모집 중인 파티. 숙제와 안 읽은 알림은 화면이 이미 받아 둔 것을 쓴다 */

const HOME_ITEMS = 5;

function getHome(body, user) {
  return {
    posts: listPosts({}, user).posts.slice(0, HOME_ITEMS),
    parties: listParties({ filter: "open" }, user).parties.slice(0, HOME_ITEMS),
  };
}
