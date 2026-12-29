import { useState } from 'react'
import { fetchAdvice } from './api'
import CharacterPicker from './CharacterPicker'
import { dateText, splitNames } from './text'
import './Advice.css'

const OPEN_KEY = 'arkive-plus-advice-open'

function HomeworkList({ items, showName }) {
  return (
    <ol>
      {items.map((item) => (
        <li key={`${item.character}|${item.raid}`}>
          <strong>{showName ? `${item.character} · ${item.raid}` : item.raid}</strong>
          <span>{item.reason}</span>
        </li>
      ))}
    </ol>
  )
}

/** 원정대 전체 추천: 순서대로 한 번에 보여 준다 */
function WholeAdvice({ advice }) {
  return (
    <div className="advice-lists">
      {advice.homework.length > 0 && (
        <div>
          <h4>먼저 할 숙제</h4>
          <HomeworkList items={advice.homework} showName />
        </div>
      )}
      {advice.growth.length > 0 && (
        <div>
          <h4>먼저 키울 캐릭터</h4>
          <ol>
            {advice.growth.map((item) => (
              <li key={item.character}>
                <strong>{item.character}</strong>
                <span>{item.reason}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

/** 고른 캐릭터 추천: 캐릭터마다 나눠서 보여 준다 */
function PickedAdvice({ advice }) {
  return (
    <div className="advice-lists">
      {advice.characters.map((name) => {
        const homework = advice.homework.filter((item) => item.character === name)
        const growth = advice.growth.find((item) => item.character === name)
        return (
          <article key={name}>
            <h4>{name}</h4>
            {growth && <p>{growth.reason}</p>}
            {homework.length > 0 && <HomeworkList items={homework} />}
            {!growth && homework.length === 0 && <p className="muted">AI가 이 캐릭터의 추천을 빠뜨렸어요. 다시 받아 보세요.</p>}
          </article>
        )
      })}
    </div>
  )
}

/**
 * target: 추천받을 캐릭터 이름들("이름, 이름"). 비어 있으면 원정대 전체
 * beforeAsk: 저장 중인 숙제 체크가 끝날 때까지 기다린다
 */
function Advice({ advice, onAdvice, characters, target, onTarget, onToggle, beforeAsk, onExpired }) {
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) === '1')
  const [remaining, setRemaining] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const picked = splitNames(target)

  const toggleOpen = () => {
    localStorage.setItem(OPEN_KEY, open ? '0' : '1')
    setOpen(!open)
  }

  const ask = async (e) => {
    e.preventDefault()
    const unknown = picked.filter((name) => !characters.some((c) => c.name === name))
    if (unknown.length > 0) {
      setError(`내 원정대에 없는 캐릭터예요: ${unknown.join(', ')}`)
      return
    }
    setLoading(true)
    setError('')
    try {
      await beforeAsk()
      const result = await fetchAdvice(picked)
      onAdvice(result.advice)
      setRemaining(result.remaining)
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') onExpired(err.message)
      else setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const status = loading ? '추천 만드는 중…' : picked.length > 0 ? `${picked.length}명 선택` : ''

  return (
    <section className="advice" aria-busy={loading}>
      <h2>
        <button type="button" className="advice-toggle" aria-expanded={open} aria-controls="advice-panel" onClick={toggleOpen}>
          AI 도우미
          {!open && status && <span className="muted">{status}</span>}
          <span className="chevron" aria-hidden="true" />
        </button>
      </h2>

      <div className="advice-panel" id="advice-panel" hidden={!open}>
        <form onSubmit={ask}>
          <label htmlFor="advice-target">추천받을 캐릭터</label>
          <div className="field advice-field">
            <CharacterPicker id="advice-target" characters={characters} value={target} onChange={onTarget} onToggle={onToggle} />
            <button disabled={loading}>{loading ? '추천 만드는 중…' : picked.length > 0 ? `${picked.length}명 추천 받기` : '추천 받기'}</button>
          </div>
          <p className="muted">화살표를 눌러 여러 명을 체크하거나, 아래 캐릭터 카드를 누르세요. 직접 입력할 때는 쉼표로 구분해요.</p>
        </form>

        {error && <p className="error" role="alert">{error}</p>}

        {advice && (
          <div className="advice-body" aria-live="polite">
            <h3>{advice.characters.length > 0 ? `선택한 캐릭터 ${advice.characters.length}명` : '원정대 전체'}</h3>
            <p className="advice-summary">{advice.summary}</p>
            {advice.characters.length > 0 ? <PickedAdvice advice={advice} /> : <WholeAdvice advice={advice} />}
          </div>
        )}

        <p className="muted">
          {advice && `${dateText.format(new Date(advice.createdAt))} 추천 · `}
          {remaining !== null && `오늘 ${remaining}번 남음 · `}
          캐릭터 이름, 레벨, 전투력, 숙제 현황을 Google Gemini로 보내요. AI의 추천은 틀릴 수 있어요.
        </p>
      </div>
    </section>
  )
}

export default Advice
