import { levelText } from './text'

/** 캐릭터 카드의 위쪽(그림과 정보). children에는 이름을 넣는다 */
function CharacterSummary({ character: c, children }) {
  return (
    <div className="summary">
      <div className="portrait">
        {c.image ? <img src={c.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span aria-hidden="true">{c.className.slice(0, 1)}</span>}
      </div>
      <div className="info">
        <p className="muted">{c.server} · {c.className}</p>
        {children}
        <p className="level">{levelText.format(c.itemLevel)}</p>
        {c.combatPower !== null && <p className="muted">전투력 {levelText.format(c.combatPower)}</p>}
      </div>
    </div>
  )
}

export default CharacterSummary
