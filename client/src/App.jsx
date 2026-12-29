import { useCallback, useEffect, useState } from 'react'
import { GoogleLogin, googleLogout } from '@react-oauth/google'
import { loadSaved } from './cache'
import { callApi, fetchMe, hasSession, login, logout } from './api'
import Home from './Home'
import NewParty from './NewParty'
import NewPost from './PostForm'
import Notifications from './Notifications'
import PartyDetail from './PartyDetail'
import PartyList from './PartyList'
import PostDetail from './PostDetail'
import PostList from './PostList'
import Roster from './Roster'
import Search from './Search'
import { Link, useLocation } from './router'
import './App.css'

const MENU = [
  { to: '/', label: '홈' },
  { to: '/roster', label: '내 원정대' },
  { to: '/search', label: '캐릭터 검색' },
  { to: '/posts', label: '커뮤니티' },
  { to: '/parties', label: '파티 모집' },
  { to: '/notifications', label: '알림' },
]

const NOTICE_INTERVAL = 60 * 1000 // 새 알림이 있는지 확인하는 간격

/** 안 읽은 알림 수. 화면을 보고 있을 때만 서버에 묻는다 */
function useUnread(enabled, onExpired) {
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let ignore = false
    const check = () => {
      if (document.hidden) return
      callApi('notifications.count')
        .then((data) => { if (!ignore) setUnread(data.unread) })
        .catch((err) => { if (!ignore && err.code === 'UNAUTHORIZED') onExpired(err.message) }) // 그 밖의 실패는 다음에 다시 묻는다
    }
    check()
    const timer = setInterval(check, NOTICE_INTERVAL)
    return () => {
      ignore = true
      clearInterval(timer)
      setUnread(0) // 다음에 로그인한 사람에게 남기지 않는다
    }
  }, [enabled, onExpired])
  return [unread, setUnread]
}

/** 주소의 첫 마디로 메뉴를 정한다. 모르는 주소는 홈 */
const menuOf = (path) => MENU.find(({ to }) => to !== '/' && (path === to || path.startsWith(`${to}/`)))?.to ?? '/'

function Parties({ path, onExpired }) {
  const id = path.split('/')[2]
  if (!id) return <PartyList onExpired={onExpired} />
  if (id === 'new') return <NewParty onExpired={onExpired} />
  return <PartyDetail key={id} id={id} onExpired={onExpired} />
}

function Posts({ path, onExpired }) {
  const id = path.split('/')[2]
  if (!id) return <PostList onExpired={onExpired} />
  if (id === 'new') return <NewPost onExpired={onExpired} />
  return <PostDetail key={id} id={id} onExpired={onExpired} />
}

/** 원정대는 불러오는 데 시간이 걸리고 홈도 함께 써서, 다른 화면에서도 숨겨만 둔다 */
function Pages({ path, unread, onExpired, onUnread }) {
  const menu = menuOf(path)
  const [saved, setSaved] = useState({ roster: null, error: '' })
  return (
    <>
      <div hidden={menu !== '/roster'}><Roster onExpired={onExpired} onChange={setSaved} /></div>
      {menu === '/' && <Home roster={saved.roster} rosterError={saved.error} unread={unread} onExpired={onExpired} />}
      {menu === '/search' && <Search onExpired={onExpired} />}
      {menu === '/parties' && <Parties path={path} onExpired={onExpired} />}
      {menu === '/notifications' && <Notifications onExpired={onExpired} onUnread={onUnread} />}
      {menu === '/posts' && <Posts path={path} onExpired={onExpired} />}
    </>
  )
}

function App() {
  const { path } = useLocation()
  const [user, setUser] = useState(() => (hasSession() ? loadSaved('user') : null)) // 지난번 이름으로 먼저 열고 뒤에서 확인한다
  // checking: 저장된 로그인 확인 중 · offline: 확인하지 못함 · ready: 확인 끝
  const [status, setStatus] = useState(hasSession() && !user ? 'checking' : 'ready')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const restore = useCallback(async () => {
    try {
      setUser(await fetchMe())
      setStatus('ready')
    } catch (err) {
      const expired = err.code === 'UNAUTHORIZED'
      // 이미 화면을 열었으면 연결 문제는 각 화면이 알린다
      if (!expired && loadSaved('user')) return
      setError(err.message)
      // 만료면 로그인 화면으로, 연결 문제면 로그인을 지우지 않고 다시 시도하게 한다
      if (expired) setUser(null)
      setStatus(expired ? 'ready' : 'offline')
    }
  }, [])

  useEffect(() => {
    if (hasSession()) restore()
  }, [restore])

  const retry = () => {
    setError('')
    setStatus('checking')
    restore()
  }

  const handleLogin = async ({ credential }) => {
    setBusy(true)
    setError('')
    try {
      setUser(await login(credential))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // 쓰는 중에 로그인이 만료되면 로그인 화면으로 돌려보낸다
  const handleExpired = useCallback((message) => {
    setUser(null)
    setError(message)
  }, [])

  const [unread, setUnread] = useUnread(status === 'ready' && Boolean(user), handleExpired)

  const handleLogout = async () => {
    setBusy(true)
    await logout()
    googleLogout()
    setUser(null)
    setBusy(false)
  }

  if (status === 'ready' && user) {
    return (
      <>
        <header className="topbar">
          <Link to="/" className="brand">ARKive+</Link>
          <nav aria-label="메뉴">
            {MENU.map(({ to, label }) => (
              <Link key={to} to={to} aria-current={menuOf(path) === to ? 'page' : undefined}>
                {label}
                {to === '/notifications' && unread > 0 && <span className="count" aria-label={`안 읽은 알림 ${unread}개`}>{unread > 99 ? '99+' : unread}</span>}
              </Link>
            ))}
          </nav>
          {user.picture && <img src={user.picture} alt="" className="avatar" referrerPolicy="no-referrer" />}
          <span className="name">{user.nickname}</span>
          <button className="ghost" onClick={handleLogout} disabled={busy}>
            {busy ? '로그아웃 중…' : '로그아웃'}
          </button>
        </header>
        <Pages path={path} unread={unread} onExpired={handleExpired} onUnread={setUnread} />
      </>
    )
  }

  return (
    <main className="container">
      <img src="/pwa-192x192.png" alt="" className="logo" />
      <h1>ARKive+</h1>
      <p className="tagline">로스트아크 모험가 관리 서비스</p>

      <section className="card">
        {status === 'checking' && <p role="status">로그인 확인 중…</p>}

        {status === 'offline' && <button onClick={retry}>다시 시도</button>}

        {status === 'ready' && (
          <>
            <p>구글 계정으로 시작하세요.</p>
            {busy ? (
              <p role="status">로그인 확인 중…</p>
            ) : (
              <GoogleLogin onSuccess={handleLogin} onError={() => setError('구글 로그인에 실패했어요.')} />
            )}
          </>
        )}

        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  )
}

export default App
