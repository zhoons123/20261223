import { useCallback, useEffect, useState } from 'react'
import { GoogleLogin, googleLogout } from '@react-oauth/google'
import { fetchMe, hasSession, login, logout } from './api'
import Roster from './Roster'
import './App.css'

function App() {
  const [user, setUser] = useState(null)
  // checking: 저장된 로그인 확인 중 · offline: 확인하지 못함 · ready: 확인 끝
  const [status, setStatus] = useState(hasSession() ? 'checking' : 'ready')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const restore = useCallback(async () => {
    try {
      setUser(await fetchMe())
      setStatus('ready')
    } catch (err) {
      setError(err.message)
      // 만료면 로그인 화면으로, 연결 문제면 로그인을 지우지 않고 다시 시도하게 한다
      setStatus(err.code === 'UNAUTHORIZED' ? 'ready' : 'offline')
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
          <strong className="brand">ARKive+</strong>
          {user.picture && <img src={user.picture} alt="" className="avatar" referrerPolicy="no-referrer" />}
          <span className="name">{user.nickname}</span>
          <button className="ghost" onClick={handleLogout} disabled={busy}>
            {busy ? '로그아웃 중…' : '로그아웃'}
          </button>
        </header>
        <Roster onExpired={handleExpired} />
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
