import { useCallback, useEffect, useState } from 'react'
import { fetchRoster, syncRoster } from './api'
import './Roster.css'

const STALE_MS = 6 * 60 * 60 * 1000

const levelText = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const timeText = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })

function Roster({ onExpired }) {
  const [roster, setRoster] = useState(null)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState('')

  const handleError = useCallback((err) => {
    if (err.code === 'UNAUTHORIZED') onExpired(err.message)
    else setError(err.message)
  }, [onExpired])

  const sync = useCallback(async (mainCharacter) => {
    setSyncing(true)
    setError('')
    try {
      setRoster(await syncRoster(mainCharacter))
      setEditing(false)
    } catch (err) {
      handleError(err)
    } finally {
      setSyncing(false)
    }
  }, [handleError])

  const load = useCallback(async () => {
    setError('')
    try {
      const saved = await fetchRoster()
      setRoster(saved)
      // 저장된 값을 먼저 보여 주고, 오래됐으면 뒤에서 새로 받는다
      const updatedAt = saved.characters[0]?.updatedAt
      if (updatedAt && Date.now() - new Date(updatedAt).getTime() > STALE_MS) sync(saved.mainCharacter)
    } catch (err) {
      handleError(err)
    }
  }, [handleError, sync])

  useEffect(() => {
    load()
  }, [load])

  const alert = error && <p className="error" role="alert">{error}</p>

  if (!roster) {
    return (
      <main className="roster">
        {error ? <>{alert}<button onClick={load}>다시 시도</button></> : <p role="status">원정대를 불러오는 중…</p>}
      </main>
    )
  }

  const { characters, mainCharacter } = roster
  const showForm = editing || characters.length === 0

  const submit = (e) => {
    e.preventDefault()
    if (name.trim()) sync(name.trim())
  }

  const startEdit = () => {
    setName(mainCharacter)
    setError('')
    setEditing(true)
  }

  return (
    <main className="roster">
      <div className="roster-head">
        <div>
          <h1>내 원정대</h1>
          {characters.length > 0 && (
            <p className="muted">
              {characters.length}명 · 최고 레벨 {levelText.format(characters[0].itemLevel)} · {timeText.format(new Date(characters[0].updatedAt))} 갱신
            </p>
          )}
        </div>
        {!showForm && (
          <div className="actions">
            <button className="ghost" onClick={startEdit} disabled={syncing}>대표 캐릭터 변경</button>
            <button onClick={() => sync(mainCharacter)} disabled={syncing}>{syncing ? '불러오는 중…' : '새로고침'}</button>
          </div>
        )}
      </div>

      {showForm && (
        <form className="roster-form" onSubmit={submit}>
          <label htmlFor="main-character">대표 캐릭터 이름</label>
          <div className="field">
            <input id="main-character" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="off" disabled={syncing} />
            <button disabled={syncing || !name.trim()}>{syncing ? '불러오는 중…' : '원정대 불러오기'}</button>
            {editing && <button type="button" className="ghost" onClick={() => setEditing(false)} disabled={syncing}>취소</button>}
          </div>
          <p className="muted">같은 원정대의 캐릭터를 모두 불러와요. 본인 캐릭터만 등록해 주세요.</p>
        </form>
      )}

      {alert}
      {roster.missing > 0 && (
        <p className="notice" role="status">
          요청이 많아 {roster.missing}명의 전투력과 모습은 새로 받지 못했어요. 1분 뒤에 새로고침해 주세요.
        </p>
      )}

      <ul className="characters">
        {characters.map((c) => (
          <li key={c.id}>
            <div className="portrait">
              {c.image ? <img src={c.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span aria-hidden="true">{c.className.slice(0, 1)}</span>}
            </div>
            <div className="info">
              <p className="muted">{c.server} · {c.className}</p>
              <h2>{c.name}</h2>
              <p className="level">{levelText.format(c.itemLevel)}</p>
              {c.combatPower !== null && <p className="muted">전투력 {levelText.format(c.combatPower)}</p>}
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}

export default Roster
