import { Link } from './router'
import { APPLICATION_TEXT, PARTY_STATE, conditionText, startText } from './text'
import './Community.css'
import './Party.css'

function PartyItems({ parties }) {
  return (
    <ul className="posts">
      {parties.map((party) => (
        <li key={party.id}>
          <Link to={`/parties/${party.id}`}>
            <span className="tag">{party.raid}</span>
            <strong>{party.title}</strong>
            <span className="party-line">
              <b className={`state ${party.state}`}>{PARTY_STATE[party.state]} {party.memberCount}/{party.capacity}</b>
              <span>{startText.format(new Date(party.startAt))} 출발</span>
              {party.pendingCount > 0 && <b className="badge">신청 {party.pendingCount}</b>}
              {party.applied && <b className="badge">{APPLICATION_TEXT[party.applied]}</b>}
            </span>
            <span className="muted">{party.author} · {conditionText(party)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default PartyItems
