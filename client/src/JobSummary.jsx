import { levelText } from './text'

// 파일 이름이 곧 직업 이름이다. 새 직업은 assets/job-icons에 "직업.svg"(배경이 투명한 그림)를 넣으면 된다. 색은 CSS가 칠한다
const icons = import.meta.glob('./assets/job-icons/*.svg', { eager: true, query: '?url', import: 'default' })

/** 원정대 카드의 위쪽: 왼쪽에 직업 아이콘, 오른쪽에 나머지 정보. 아이콘이 없는 직업은 같은 칸에 직업 이름을 쓴다. children에는 이름, footer에는 맨 아랫줄을 넣는다 */
function JobSummary({ character: c, footer, children }) {
  const icon = icons[`./assets/job-icons/${c.className}.svg`]
  return (
    <div className="summary job-summary">
      <div className="job-icon" aria-hidden="true">
        {icon ? <span className="glyph" style={{ maskImage: `url("${icon}")` }} /> : c.className}
      </div>
      <div className="info">
        <p className="muted">{c.server} · {c.className}</p>
        {children}
        <dl className="stats">
          <div>
            <dt>아이템 레벨</dt>
            <dd className="level">{levelText.format(c.itemLevel)}</dd>
          </div>
          <div>
            <dt>전투력</dt>
            <dd>{c.combatPower === null ? '-' : levelText.format(c.combatPower)}</dd>
          </div>
        </dl>
        {footer}
      </div>
    </div>
  )
}

export default JobSummary
