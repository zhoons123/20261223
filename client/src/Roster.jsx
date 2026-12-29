import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchRoster, setCheck, syncRoster } from './api'
import './Roster.css'

const STALE_MS = 6 * 60 * 60 * 1000

const levelText = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const timeText = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })

const resetText = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', timeZone: 'Asia/Seoul' })

const doneCount = (raids) => raids.filter((raid) => raid.done).length

function CharacterCard({ character: c, clearLimit, onCheck }) {
  const full = c.raids && doneCount(c.raids) >= clearLimit
  return (
    <li>
      <div className="summary">
        <div className="portrait">
          {c.image ? <img src={c.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span aria-hidden="true">{c.className.slice(0, 1)}</span>}
        </div>
        <div className="info">
          <p className="muted">{c.server} · {c.className}</p>
          <h3>{c.name}</h3>
          <p className="level">{levelText.format(c.itemLevel)}</p>
          {c.combatPower !== null && <p className="muted">전투력 {levelText.format(c.combatPower)}</p>}
        </div>
      </div>
      {c.raids && (
        <fieldset className="raids">
          <legend className="sr-only">{c.name} 주간 레이드</legend>
          {c.raids.length === 0 && <p className="muted">입장할 수 있는 레이드가 없어요.</p>}
          {c.raids.map((raid) => (
            <label key={raid.id}>
              <input type="checkbox" checked={raid.done} disabled={full && !raid.done} onChange={(e) => onCheck(c.id, raid.id, e.target.checked)} />
              {raid.name}
            </label>
          ))}
        </fieldset>
      )}
    </li>
  )
}

function Roster({ onExpired }) {
  const [roster, setRoster] = useState(null)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(0)
  const queue = useRef(Promise.resolve())
  const checkFailed = useRef(false)

  const handleError = useCallback((err) => {
    if (err.code === 'UNAUTHORIZED') onExpired(err.message)
    else setError(err.message)
  }, [onExpired])

  // 체크와 새로고침을 누른 순서대로 하나씩 보낸다. 한꺼번에 보내면 순서가 뒤바뀔 수 있다
  const enqueue = useCallback((task) => {
    const run = queue.current.then(task)
    queue.current = run.catch(() => {})
    return run
  }, [])

  const sync = useCallback(async (mainCharacter) => {
    setSyncing(true)
    setError('')
    try {
      setRoster(await enqueue(() => syncRoster(mainCharacter)))
      setEditing(false)
    } catch (err) {
      handleError(err)
    } finally {
      setSyncing(false)
    }
  }, [enqueue, handleError])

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

  // 저장이 끝나기 전에 창을 닫으면 체크가 사라지므로 한 번 물어본다
  useEffect(() => {
    if (saving === 0) return undefined
    const warn = (e) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saving])

  // 서버가 답하기 전에 화면부터 바꾸고, 하나라도 실패하면 저장된 상태로 되돌린다
  const check = async (characterId, raidId, checked) => {
    setError('')
    setRoster((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id !== characterId ? c : {
        ...c,
        raids: c.raids.map((raid) => (raid.id === raidId ? { ...raid, done: checked } : raid)),
      })),
    }))
    setSaving((n) => n + 1)
    const { weekStart } = roster
    const run = enqueue(() => setCheck({ characterId, raidId, checked, weekStart }))
    const last = queue.current
    try {
      await run
    } catch (err) {
      checkFailed.current = true
      handleError(err)
    }
    if (last === queue.current && checkFailed.current) {
      checkFailed.current = false
      try {
        setRoster(await enqueue(fetchRoster))
      } catch (err) {
        handleError(err)
      }
    }
    setSaving((n) => n - 1)
  }

  const alert = error && <p className="error" role="alert">{error}</p>

  if (!roster) {
    return (
      <main className="roster">
        {error ? <>{alert}<button onClick={load}>다시 시도</button></> : <p role="status">원정대를 불러오는 중…</p>}
      </main>
    )
  }

  const { characters, mainCharacter } = roster
  const { clearLimit, resetAt } = roster
  const homework = characters.filter((c) => c.raids)
  const others = characters.filter((c) => !c.raids)
  const total = homework.reduce((sum, c) => sum + Math.min(clearLimit, c.raids.length), 0)
  const done = homework.reduce((sum, c) => sum + Math.min(clearLimit, doneCount(c.raids)), 0)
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

      {homework.length > 0 && (
        <section>
          <div className="section-head">
            <h2>이번 주 숙제</h2>
            <progress value={done} max={total || 1} aria-label="이번 주 숙제 진행률" />
            <strong>{done} / {total}</strong>
            <span className="muted" role="status">{saving > 0 ? '저장 중…' : `${resetText.format(new Date(resetAt))} 초기화`}</span>
          </div>
          <ul className="characters">
            {homework.map((c) => <CharacterCard key={c.id} character={c} clearLimit={clearLimit} onCheck={check} />)}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section>
          <div className="section-head">
            <h2>그 외 캐릭터</h2>
          </div>
          <ul className="characters">
            {others.map((c) => <CharacterCard key={c.id} character={c} />)}
          </ul>
        </section>
      )}
    </main>
  )
}

export default Roster
