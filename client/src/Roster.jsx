import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchRoster, hasSession, setCheck, setMainCharacter, syncRoster } from './api'
import { loadSaved, saveLocal } from './cache'
import Advice from './Advice'
import CharacterSummary from './CharacterSummary'
import { doneCount, homeworkOf, resetText } from './homework'
import { dateText, levelText, splitNames } from './text'
import './Roster.css'

const STALE_MS = 6 * 60 * 60 * 1000


function CharacterCard({ character: c, clearLimit, isMain, crownDisabled, selected, onMain, onSelect, onCheck }) {
  const full = c.raids && doneCount(c.raids) >= clearLimit
  return (
    <li className={selected ? 'selected' : undefined}>
      <CharacterSummary character={c}>
        <h3>
          <button type="button" className="pick" aria-pressed={selected} title="AI 추천받을 캐릭터로 선택" onClick={() => onSelect(c.name)}>{c.name}</button>
        </h3>
      </CharacterSummary>
      <button
        type="button"
        className="crown"
        aria-pressed={isMain}
        aria-label={`${c.name} 대표 캐릭터로 지정`}
        title={isMain ? '대표 캐릭터' : '대표 캐릭터로 지정'}
        disabled={crownDisabled}
        onClick={() => { if (!isMain) onMain(c) }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l4.8 4.2L12 4l4.2 7.2L21 7l-2 11.5H5z" /></svg>
      </button>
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

/** 지난번에 본 원정대. 그 사이 숙제가 초기화됐으면 쓰지 않는다 */
const savedRoster = () => {
  const saved = loadSaved('roster')
  return saved && new Date(saved.resetAt).getTime() > Date.now() ? saved : null
}

/** onChange: 홈 화면이 같은 원정대를 쓰도록 알린다 */
function Roster({ onExpired, onChange }) {
  const [roster, setRoster] = useState(savedRoster)
  const [refreshing, setRefreshing] = useState(false)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState('')
  const [target, setTarget] = useState('') // AI 추천을 받을 캐릭터 이름들. "이름, 이름"
  const [saving, setSaving] = useState(0)
  const queue = useRef(Promise.resolve())
  const saveFailed = useRef(false)
  const loading = useRef(false)
  const edits = useRef(0) // 화면에서 고친 횟수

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
      setTarget('')
    } catch (err) {
      handleError(err)
    } finally {
      setSyncing(false)
    }
  }, [enqueue, handleError])

  const load = useCallback(async () => {
    if (loading.current) return
    loading.current = true
    setRefreshing(true)
    setError('')
    try {
      // 받는 동안 체크하면 그 전에 읽은 답은 낡은 것이라, 저장이 끝난 뒤에 다시 읽는다
      let saved
      let before
      do {
        before = edits.current
        saved = await enqueue(fetchRoster)
      } while (before !== edits.current)
      setRoster(saved)
      // 저장된 값을 먼저 보여 주고, 오래됐으면 뒤에서 새로 받는다
      const updatedAt = saved.characters[0]?.updatedAt
      if (updatedAt && Date.now() - new Date(updatedAt).getTime() > STALE_MS) sync(saved.mainCharacter)
    } catch (err) {
      handleError(err)
    } finally {
      loading.current = false
      setRefreshing(false)
    }
  }, [enqueue, handleError, sync])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (roster && hasSession()) saveLocal('roster', { ...roster, missing: 0 })
  }, [roster])

  useEffect(() => {
    onChange({ roster, error })
  }, [roster, error, onChange])

  // 저장이 끝나기 전에 창을 닫으면 체크가 사라지므로 한 번 물어본다
  useEffect(() => {
    if (saving === 0) return undefined
    const warn = (e) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saving])

  // 화면을 먼저 바꾼 뒤에 부른다. 하나라도 저장하지 못하면 서버에 저장된 상태로 되돌린다
  const save = async (task) => {
    edits.current += 1
    setSaving((n) => n + 1)
    const run = enqueue(task)
    const last = queue.current
    try {
      await run
    } catch (err) {
      saveFailed.current = true
      handleError(err)
    }
    if (last === queue.current && saveFailed.current) {
      saveFailed.current = false
      try {
        setRoster(await enqueue(fetchRoster))
      } catch (err) {
        handleError(err)
      }
    }
    setSaving((n) => n - 1)
  }

  const makeMain = (character) => {
    setError('')
    setRoster((prev) => ({ ...prev, mainCharacter: character.name }))
    save(() => setMainCharacter(character.id))
  }

  const check = (characterId, raidId, checked) => {
    setError('')
    setRoster((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id !== characterId ? c : {
        ...c,
        raids: c.raids.map((raid) => (raid.id === raidId ? { ...raid, done: checked } : raid)),
      })),
    }))
    const { weekStart } = roster
    save(() => setCheck({ characterId, raidId, checked, weekStart }))
  }

  // 고른 캐릭터를 다시 누르면 뺀다. 입력하다 만 글자는 지운다
  const toggle = (character) => {
    setTarget((prev) => {
      const picked = splitNames(prev).filter((picks) => roster.characters.some((c) => c.name === picks))
      return (picked.includes(character) ? picked.filter((picks) => picks !== character) : [...picked, character]).join(', ')
    })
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
  const { homework, total, done } = homeworkOf(roster)
  const others = characters.filter((c) => !c.raids)
  const picked = splitNames(target)
  const cardProps = (c) => ({
    character: c,
    isMain: c.name === mainCharacter,
    crownDisabled: syncing,
    selected: picked.includes(c.name),
    onMain: makeMain,
    onSelect: toggle,
  })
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
              {characters.length}명 · 최고 레벨 {levelText.format(characters[0].itemLevel)} · {dateText.format(new Date(characters[0].updatedAt))} 갱신{refreshing && ' · 최신 정보 확인 중…'}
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

      {characters.length > 0 && (
        <Advice
          key={characters.map((c) => c.id).sort()[0]} // 다른 원정대로 바꿨을 때만 새로 그린다
          advice={roster.advice}
          onAdvice={(advice) => {
            edits.current += 1
            setRoster((prev) => ({ ...prev, advice }))
          }}
          characters={characters}
          target={target}
          onTarget={setTarget}
          onToggle={toggle}
          beforeAsk={() => queue.current}
          onExpired={onExpired}
        />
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
            {homework.map((c) => <CharacterCard key={c.id} {...cardProps(c)} clearLimit={clearLimit} onCheck={check} />)}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section>
          <div className="section-head">
            <h2>그 외 캐릭터</h2>
          </div>
          <ul className="characters">
            {others.map((c) => <CharacterCard key={c.id} {...cardProps(c)} />)}
          </ul>
        </section>
      )}
    </main>
  )
}

export default Roster
