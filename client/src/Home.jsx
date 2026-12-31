import { homeworkOf, resetText } from './homework'
import PartyItems from './PartyItems'
import PostItems from './PostItems'
import { Link, useLocation } from './router'
import { useLoad } from './useLoad'
import './Community.css'
import './Home.css'

function Homework({ roster, error }) {
  if (!roster) return error ? <p className="error" role="alert">{error}</p> : <p role="status">숙제를 불러오는 중…</p>
  if (roster.characters.length === 0) {
    return <p className="empty">대표 캐릭터 이름을 넣으면 숙제를 볼 수 있어요. <Link to="/roster">원정대 불러오기</Link></p>
  }
  const { homework, total, done } = homeworkOf(roster)
  return (
    <div className="home-card">
      <div className="home-progress">
        <progress value={done} max={total || 1} aria-label="이번 주 숙제 진행률" />
        <strong>{done} / {total}</strong>
        <span className="muted">{resetText.format(new Date(roster.resetAt))} 초기화</span>
      </div>
      <ul>
        {homework.map((c) => (
          <li key={c.id} className={c.done >= c.total ? 'finished' : undefined}>
            <strong>{c.name}</strong>
            <b>{c.done}/{c.total}</b>
            <span className="muted">{c.done >= c.total ? '끝' : `${c.total - c.done}개 남음: ${c.raids.filter((raid) => !raid.done).map((raid) => raid.name).join(', ')}`}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Head({ title, to, more }) {
  return (
    <div className="community-head">
      <h2>{title}</h2>
      <Link to={to}>{more}</Link>
    </div>
  )
}

/** roster와 unread는 다른 화면과 함께 쓰는 값이라 바뀌면 여기에도 바로 보인다 */
function Home({ roster, rosterError, unread, onExpired }) {
  const { key } = useLocation()
  const { data, error } = useLoad('home.get', {}, key, onExpired)
  const waiting = !data && !error && <p role="status">불러오는 중…</p>

  return (
    <main className="community home">
      <h1>홈</h1>
      {unread > 0 && <Link to="/notifications" className="home-notice">안 읽은 알림이 {unread}개 있어요.</Link>}

      <section>
        <Head title="이번 주 숙제" to="/roster" more="체크하러 가기" />
        <Homework roster={roster} error={rosterError} />
      </section>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="home-columns">
        <section>
          <Head title="모집 중인 파티" to="/parties" more="더 보기" />
          {waiting}
          {data?.parties.length === 0 && <p className="empty">모집 중인 파티가 없어요.</p>}
          {data?.parties.length > 0 && <PartyItems parties={data.parties} />}
        </section>
        <section>
          <Head title="최근 글" to="/posts" more="더 보기" />
          {waiting}
          {data?.posts.length === 0 && <p className="empty">아직 글이 없어요.</p>}
          {data?.posts.length > 0 && <PostItems posts={data.posts} />}
        </section>
      </div>
    </main>
  )
}

export default Home
