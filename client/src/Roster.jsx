import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchRoster, hasSession, setCheck, setMainCharacter, setRaidLevel, setRaidMode, syncRoster } from './api'
import { loadSaved, saveLocal } from './cache'
import JobSummary from './JobSummary'
import { doneCount, goldOf, homeworkOf } from './homework'
import { dateText } from './text'
import './Roster.css'

const STALE_MS = 6 * 60 * 60 * 1000
const OPEN_COUNT = 6 // 숙제를 늘 펼쳐 두는 캐릭터 수 (아이템 레벨 상위)

/** 동료나 파티로 갈 수 있는 가장 높은 난이도. 없으면 undefined */
const highestLevel = (raid, party) => raid.levels.findLast((level) => level.modes.includes(party ? 'party' : 'solo'))

/** 동료 / 파티 스위치. 반대쪽으로 갈 수 있는 난이도가 없으면 고정된다 */
function ModeSwitch({ raid, label, locked, onChange }) {
  const { party } = raid
  const fixed = !highestLevel(raid, !party)
  return (
    <button type="button" className="mode" role="switch" aria-checked={party} aria-label={`${label} 파티로 가기`} disabled={fixed || locked} title={fixed && !locked ? `이 난이도는 ${party ? '파티' : '동료'}로만 갈 수 있어요` : undefined} onClick={() => onChange(!party)}>
      <span className={party ? undefined : 'on'}>동료</span>
      <span className={party ? 'on' : undefined}>파티</span>
    </button>
  )
}

/** 골드 세 칸: 귀속 · 원정대 · 합계 */
function Gold({ gold, className, label }) {
  return (
    <dl className={className} aria-label={label}>
      <div><dt>귀속</dt><dd>{gold.bound.toLocaleString()}G</dd></div>
      <div><dt>원정대</dt><dd>{gold.tradable.toLocaleString()}G</dd></div>
      <div className="sum"><dt>합계</dt><dd>{gold.total.toLocaleString()}G</dd></div>
    </dl>
  )
}

/** foldable: 카드를 누를 때마다 숙제를 펼치고 접는다 */
function CharacterCard({ character: c, clearLimit, foldable, isMain, crownDisabled, unfolded, onMain, onFold, onCheck, onLevel, onMode }) {
  const full = c.raids && doneCount(c.raids) >= clearLimit
  const folds = foldable && c.raids !== null
  const open = c.raids && (!folds || unfolded)
  const gold = open && goldOf(c.raids)
  return (
    <li>
      <JobSummary character={c} footer={folds && <p className="fold">숙제 {c.done} / {c.total}<span className="chevron" aria-hidden="true" /></p>}>
        <h3>
          {folds ? <button type="button" className="pick" aria-expanded={unfolded} title={unfolded ? '숙제 접기' : '숙제 펼치기'} onClick={() => onFold(c.id)}>{c.name}</button> : c.name}
        </h3>
      </JobSummary>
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
      {open && (
        <fieldset className="raids">
          <legend className="sr-only">{c.name} 주간 레이드</legend>
          {c.raids.map((raid) => {
            const locked = full && !raid.done // 이번 주 골드를 다 받았다
            return (
              <div className={locked ? 'raid locked' : 'raid'} key={raid.id} title={locked ? `이번 주 골드 레이드 ${clearLimit}개를 모두 체크했어요` : undefined}>
                <label>
                  <input type="checkbox" checked={raid.done} disabled={locked} onChange={(e) => onCheck(c.id, raid.id, e.target.checked)} />
                  {raid.levels ? raid.raidName : raid.name}
                </label>
                {raid.levels?.[0].modes && (
                  <ModeSwitch raid={raid} label={`${c.name} ${raid.raidName}`} locked={locked} onChange={(party) => onMode(c.id, raid, party)} />
                )}
                {raid.levels && (
                  <select aria-label={`${c.name} ${raid.raidName} 난이도`} value={raid.level} disabled={locked || raid.levels.length < 2} title={!locked && raid.levels.length < 2 ? '전투력으로 모든 난이도를 갈 수 있으면 고를 수 있어요' : undefined} onChange={(e) => onLevel(c.id, raid, e.target.value)}>
                    {raid.levels.map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
                  </select>
                )}
              </div>
            )
          })}
        </fieldset>
      )}
      {gold?.total > 0 && <Gold className="gold" gold={gold} label={`${c.name} 이번 주 획득 골드`} />}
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
  const [unfolded, setUnfolded] = useState([]) // 숙제를 펼친 캐릭터의 id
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

  const changeRaid = (characterId, raidId, changes) => {
    setError('')
    setRoster((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id !== characterId ? c : {
        ...c,
        raids: c.raids.map((raid) => (raid.id === raidId ? { ...raid, ...changes } : raid)),
      })),
    }))
  }

  const showLevel = (characterId, raid, level, party) =>
    changeRaid(characterId, raid.id, { level: level.id, name: `${raid.raidName} ${level.name}`, party })

  const pickLevel = (characterId, raid, levelId) => {
    const level = raid.levels.find((l) => l.id === levelId)
    showLevel(characterId, raid, level, level.modes.length < 2 ? level.modes[0] === 'party' : raid.party)
    save(() => setRaidLevel({ characterId, raidId: raid.id, level: levelId }))
  }

  const pickMode = (characterId, raid, party) => {
    showLevel(characterId, raid, highestLevel(raid, party), party)
    save(() => setRaidMode({ characterId, raidId: raid.id, party }))
  }

  const check = (characterId, raidId, checked) => {
    changeRaid(characterId, raidId, { done: checked })
    const { weekStart } = roster
    save(() => setCheck({ characterId, raidId, checked, weekStart }))
  }

  const fold = (id) => setUnfolded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const alert = error && <p className="error" role="alert">{error}</p>

  if (!roster) {
    return (
      <main className="roster">
        {error ? <>{alert}<button onClick={load}>다시 시도</button></> : <p role="status">원정대를 불러오는 중…</p>}
      </main>
    )
  }

  const { characters, mainCharacter } = roster
  const { clearLimit } = roster
  const { homework, total, done } = homeworkOf(roster)
  const top = homework.slice(0, OPEN_COUNT)
  const others = [...homework.slice(OPEN_COUNT), ...characters.filter((c) => !c.raids)]
  const cardProps = (c) => ({
    character: c,
    clearLimit,
    onCheck: check,
    onLevel: pickLevel,
    onMode: pickMode,
    isMain: c.name === mainCharacter,
    crownDisabled: syncing,
    unfolded: unfolded.includes(c.id),
    onMain: makeMain,
    onFold: fold,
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
              {characters.length}명 · {dateText.format(new Date(characters[0].updatedAt))} 갱신{refreshing && ' · 최신 정보 확인 중…'}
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
            <Gold className="gold-sum" gold={goldOf(homework.flatMap((c) => c.raids))} label="원정대 전체 이번 주 획득 골드" />
          </div>
          <ul className="characters job-cards">
            {top.map((c) => <CharacterCard key={c.id} {...cardProps(c)} />)}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section>
          <div className="section-head">
            <h2>그 외 캐릭터</h2>
            {homework.length > OPEN_COUNT && <span className="muted">카드를 누르면 숙제가 펼쳐져요.</span>}
          </div>
          <ul className="characters job-cards folding">
            {others.map((c) => <CharacterCard key={c.id} {...cardProps(c)} foldable />)}
          </ul>
        </section>
      )}
    </main>
  )
}

export default Roster
