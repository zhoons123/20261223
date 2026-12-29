import { useState } from 'react'
import { callApi } from './api'
import CharacterChoice from './CharacterChoice'
import DeleteButton from './DeleteButton'
import { Link, navigate, useLocation } from './router'
import { APPLICATION_TEXT, PARTY_STATE, conditionText, levelText, startText } from './text'
import { forget, useLoad } from './useLoad'
import './Community.css'
import './Party.css'

function Member({ member: m, children }) {
  const facts = [m.server, m.className, m.itemLevel !== null && levelText.format(m.itemLevel), m.combatPower !== null && `전투력 ${levelText.format(m.combatPower)}`]
  return (
    <li>
      <div>
        <strong>{m.name}</strong>{m.leader && <span className="tag">파티장</span>}
        <p className="muted">{facts.filter(Boolean).join(' · ')}</p>
        {m.message && <p className="content">{m.message}</p>}
      </div>
      {children}
    </li>
  )
}

function ApplyForm({ characters, busy, onApply }) {
  const [characterId, setCharacterId] = useState('')
  const [message, setMessage] = useState('')

  if (characters.length === 0) return <p className="empty">신청하려면 먼저 <Link to="/roster">내 원정대</Link>에서 원정대를 불러와 주세요.</p>
  const submit = (e) => {
    e.preventDefault()
    onApply({ characterId, message })
  }
  return (
    <form className="post-form" onSubmit={submit}>
      <CharacterChoice legend="신청할 캐릭터" characters={characters} value={characterId} onChange={setCharacterId} />
      {characters.every((c) => c.reason) && <p>조건에 맞는 캐릭터가 없어요. 최근에 성장했다면 <Link to="/roster">내 원정대</Link>에서 새로고침해 주세요.</p>}
      <label htmlFor="party-message">파티장에게 남길 말 (선택)</label>
      <input id="party-message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={100} autoComplete="off" />
      <div className="buttons">
        <button disabled={busy || !characterId}>{busy ? '신청하는 중…' : '참가 신청'}</button>
      </div>
    </form>
  )
}

function PartyDetail({ id, onExpired }) {
  const { key } = useLocation()
  const { data, error, setData } = useLoad('parties.get', { id }, key, onExpired)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  /** 서버가 바뀐 모집 글을 통째로 돌려준다 */
  const run = async (action, params) => {
    setBusy(true)
    setActionError('')
    try {
      const result = await callApi(action, { id, ...params })
      forget('parties.list')
      if (result.party) setData(result)
      return true
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') onExpired(err.message)
      else setActionError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  if (!data) {
    return (
      <main className="community">
        <p><Link to="/parties">← 목록</Link></p>
        {error ? <p className="error" role="alert">{error}</p> : <p role="status">모집 글을 불러오는 중…</p>}
      </main>
    )
  }

  const { party, members, pending, application, characters } = data
  const remove = async () => {
    const done = await run('parties.delete')
    if (done) navigate('/parties', { replace: true })
    return done
  }

  return (
    <main className="community">
      <p><Link to="/parties">← 목록</Link></p>
      <article className="post">
        <span className="tag">{party.raid}</span>
        <h1>{party.title}</h1>
        <p className="muted">{party.author}</p>
        <p className="party-line">
          <b className={`state ${party.state}`}>{PARTY_STATE[party.state]} {party.memberCount}/{party.capacity}</b>
          <span>{startText.format(new Date(party.startAt))} 출발</span>
          <span>{conditionText(party)}</span>
        </p>
        <p className="content">{party.content}</p>
        {party.mine && (
          <div className="post-actions">
            {party.state !== 'past' && (
              <button type="button" className="ghost" onClick={() => run('parties.setClosed', { closed: party.state !== 'closed' })} disabled={busy}>
                {party.state === 'closed' ? '다시 모집하기' : '모집 마감하기'}
              </button>
            )}
            <span className="owner"><DeleteButton onDelete={remove} /></span>
          </div>
        )}
      </article>

      {(actionError || error) && <p className="error" role="alert">{actionError || error}</p>}

      {party.mine && (
        <section>
          <h2>받은 신청 {pending.length}</h2>
          {pending.length === 0 && <p className="muted">기다리는 신청이 없어요.</p>}
          <ul className="members">
            {pending.map((m) => (
              <Member key={m.id} member={m}>
                <div className="buttons">
                  <button type="button" onClick={() => run('applications.decide', { applicationId: m.id, accept: true })} disabled={busy || party.memberCount >= party.capacity}>수락</button>
                  <button type="button" className="ghost" onClick={() => run('applications.decide', { applicationId: m.id, accept: false })} disabled={busy}>거절</button>
                </div>
              </Member>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>파티원 {party.memberCount}/{party.capacity}</h2>
        <ul className="members">{members.map((m) => <Member key={m.id} member={m} />)}</ul>
      </section>

      {!party.mine && (
        <section>
          <h2>참가 신청</h2>
          {application ? (
            <div className="applied">
              <p><strong>{application.name}</strong> · {APPLICATION_TEXT[application.status]}</p>
              {application.status !== 'rejected' && party.state !== 'past' && (
                <button type="button" className="ghost" onClick={() => run('applications.cancel')} disabled={busy}>{busy ? '취소하는 중…' : '신청 취소'}</button>
              )}
            </div>
          ) : party.state === 'open'
            ? <ApplyForm characters={characters} busy={busy} onApply={(params) => run('applications.create', params)} />
            : <p className="muted">모집이 끝난 파티예요.</p>}
        </section>
      )}
    </main>
  )
}

export default PartyDetail
