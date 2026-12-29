import { useEffect, useState } from 'react'
import { searchCharacter } from './api'
import { navigate, useLocation } from './router'
import { levelText } from './text'
import './Search.css'

function SearchForm({ initial, loading }) {
  const [name, setName] = useState(initial)

  const submit = (e) => {
    e.preventDefault()
    if (name.trim()) navigate(`/search?name=${encodeURIComponent(name.trim())}`)
  }

  return (
    <form className="search-form" role="search" onSubmit={submit}>
      <label htmlFor="search-name">캐릭터 이름</label>
      <div className="field">
        <input id="search-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="off" autoFocus={!initial} />
        <button disabled={loading || !name.trim()}>{loading ? '찾는 중…' : '검색'}</button>
      </div>
    </form>
  )
}

function Result({ character: c }) {
  const facts = [
    ['서버', c.server],
    ['직업', c.className],
    ['아이템 레벨', c.itemLevel === null ? '' : levelText.format(c.itemLevel)],
    ['전투력', c.combatPower === null ? '' : levelText.format(c.combatPower)],
    ['전투 레벨', c.characterLevel === null ? '' : `Lv.${c.characterLevel}`],
    ['원정대 레벨', c.expeditionLevel === null ? '' : `Lv.${c.expeditionLevel}`],
    ['길드', c.guild],
    ['영지', c.town],
  ].filter(([, value]) => value)

  return (
    <article className="result">
      <div className="result-image">
        {c.image ? <img src={c.image} alt={`${c.name}의 모습`} referrerPolicy="no-referrer" /> : <span aria-hidden="true">{c.className.slice(0, 1)}</span>}
      </div>
      <div className="result-info">
        {c.title && <p className="muted">{c.title}</p>}
        <h2>{c.name}</h2>
        <dl>
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {c.stats.length > 0 && (
          <>
            <h3>특성</h3>
            <dl>
              {c.stats.map((stat) => <div key={stat.type}><dt>{stat.type}</dt><dd>{stat.value}</dd></div>)}
            </dl>
          </>
        )}
      </div>
    </article>
  )
}

/** 캐릭터 검색 화면. 검색한 이름은 주소에 남아 뒤로 가기와 새로고침이 된다 */
function Search({ onExpired }) {
  const { query, key } = useLocation()
  const name = (query.get('name') || '').trim()
  const [result, setResult] = useState(null)
  const current = result?.key === key ? result : null

  useEffect(() => {
    if (!name) return undefined
    let ignore = false // 늦게 온 이전 검색 결과가 새 결과를 덮지 않게 한다
    searchCharacter(name)
      .then(({ character }) => { if (!ignore) setResult({ key, character }) })
      .catch((err) => {
        if (ignore) return
        if (err.code === 'UNAUTHORIZED') onExpired(err.message)
        else setResult({ key, error: err.message })
      })
    return () => { ignore = true }
  }, [name, key, onExpired])

  return (
    <main className="search">
      <h1>캐릭터 검색</h1>
      <SearchForm key={name} initial={name} loading={Boolean(name) && !current} />
      {name && !current && <p role="status">{name} 정보를 찾는 중…</p>}
      {current?.error && <p className="error" role="alert">{current.error}</p>}
      {current?.character && <Result character={current.character} />}
      {!name && <p className="muted">이름을 정확히 입력하면 그 캐릭터의 정보를 보여 줘요.</p>}
    </main>
  )
}

export default Search
