import { useState } from 'react'
import { callApi } from './api'
import CharacterChoice from './CharacterChoice'
import { Link, navigate, useLocation } from './router'
import { useLoad, forget, remember } from './useLoad'
import './Community.css'
import './Party.css'

/** datetime-local 칸에 넣는 모양. 이 기기의 시각 기준 */
const localInput = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

function PartyForm({ options, onExpired }) {
  const { raids, capacities, characters } = options
  const top = Math.max(0, ...characters.map((c) => c.combatPower ?? 0))
  const [form, setForm] = useState({
    raidId: raids.findLast((raid) => raid.minPower <= top)?.id ?? raids[0].id,
    characterId: '',
    title: '',
    content: '',
    minItemLevel: '',
    minCombatPower: '',
    capacity: capacities[1],
    startAt: '',
  })
  const [now] = useState(() => localInput(new Date()))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const raid = raids.find((r) => r.id === form.raidId)
  const available = characters.filter((c) => (c.combatPower ?? 0) >= raid.minPower)
  // 레이드를 바꿔서 갈 수 없게 된 캐릭터는 고르지 않은 것으로 본다
  const character = available.find((c) => c.id === form.characterId)
  const ready = character && form.title.trim() && form.content.trim() && form.startAt

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const created = await callApi('parties.create', { ...form, characterId: character.id, startAt: new Date(form.startAt).toISOString() })
      remember('parties.get', { id: created.party.id }, created)
      forget('parties.list')
      navigate(`/parties/${created.party.id}`, { replace: true })
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') onExpired(err.message)
      else setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form className="post-form" onSubmit={submit}>
      <label htmlFor="party-raid">레이드</label>
      <select id="party-raid" name="raidId" value={form.raidId} onChange={change}>
        {raids.map((r) => <option key={r.id} value={r.id}>{r.name} (전투력 {r.minPower.toLocaleString()})</option>)}
      </select>

      {available.length > 0
        ? <CharacterChoice legend={`${raid.name}에 갈 캐릭터`} characters={available} value={character?.id} onChange={(characterId) => setForm({ ...form, characterId })} />
        : <p className="empty">{raid.name}에 갈 수 있는 캐릭터가 없어요. 전투력 {raid.minPower.toLocaleString()}부터 갈 수 있어요.</p>}
      <p className="muted">{character ? `글쓴이는 ${character.name}(으)로 보여요.` : '고른 캐릭터의 이름이 글쓴이로 보여요.'}</p>

      <label htmlFor="party-title">제목</label>
      <input id="party-title" name="title" value={form.title} onChange={change} maxLength={60} autoComplete="off" />
      <label htmlFor="party-content">내용</label>
      <textarea id="party-content" name="content" value={form.content} onChange={change} maxLength={1000} rows={6} />

      <div className="conditions">
        <div>
          <label htmlFor="party-level">최소 아이템 레벨</label>
          <input id="party-level" name="minItemLevel" type="number" min="0" max="1000000" step="0.01" inputMode="decimal" placeholder="조건 없음" value={form.minItemLevel} onChange={change} />
        </div>
        <div>
          <label htmlFor="party-power">최소 전투력</label>
          <input id="party-power" name="minCombatPower" type="number" min={raid.minPower} max="1000000" step="0.01" inputMode="decimal" placeholder={String(raid.minPower)} value={form.minCombatPower} onChange={change} />
        </div>
        <div>
          <label htmlFor="party-capacity">모집 인원(나 포함)</label>
          <select id="party-capacity" name="capacity" value={form.capacity} onChange={change}>
            {capacities.map((n) => <option key={n} value={n}>{n}명</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="party-start">출발 시각</label>
          <input id="party-start" name="startAt" type="datetime-local" min={now} value={form.startAt} onChange={change} />
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="buttons">
        <button disabled={saving || !ready}>{saving ? '올리는 중…' : '모집하기'}</button>
        <button type="button" className="ghost" onClick={() => navigate('/parties', { replace: true })} disabled={saving}>취소</button>
      </div>
    </form>
  )
}

function NewParty({ onExpired }) {
  const { key } = useLocation()
  const { data, error } = useLoad('parties.options', {}, key, onExpired)
  return (
    <main className="community">
      <h1>파티 모집하기</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p role="status">내 캐릭터를 불러오는 중…</p>}
      {data?.characters.length === 0 && <p className="empty">먼저 <Link to="/roster">내 원정대</Link>에서 원정대를 불러와 주세요.</p>}
      {data?.characters.length > 0 && <PartyForm options={data} onExpired={onExpired} />}
    </main>
  )
}

export default NewParty
