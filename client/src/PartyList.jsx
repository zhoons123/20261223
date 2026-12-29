import PartyItems from './PartyItems'
import { Link, useLocation } from './router'
import { useLoad } from './useLoad'
import './Community.css'

const FILTERS = [['open', '모집 중'], ['all', '전체'], ['mine', '내 파티']]
const listUrl = (filter, page) => `/parties?filter=${filter}${page > 1 ? `&page=${page}` : ''}`

function PartyList({ onExpired }) {
  const { query, key } = useLocation()
  const filter = query.get('filter') || 'open'
  const { data, error } = useLoad('parties.list', { filter, page: Number(query.get('page')) || 1 }, key, onExpired)

  return (
    <main className="community">
      <div className="community-head">
        <h1>파티 모집</h1>
        <Link to="/parties/new" className="button">모집하기</Link>
      </div>

      <nav className="tabs" aria-label="모집 글 나누기">
        {FILTERS.map(([id, label]) => (
          <Link key={id} to={listUrl(id, 1)} aria-current={id === filter ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>

      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p role="status">모집 글을 불러오는 중…</p>}
      {data?.parties.length === 0 && <p className="empty">{filter === 'mine' ? '모집하거나 신청한 파티가 없어요.' : '모집 중인 파티가 없어요. 직접 모집해 보세요.'}</p>}
      {data?.parties.length > 0 && <PartyItems parties={data.parties} />}
      {data?.pageCount > 1 && (
        <nav className="pages" aria-label="페이지">
          {data.page > 1 && <Link to={listUrl(filter, data.page - 1)}>이전</Link>}
          <span>{data.page} / {data.pageCount}</span>
          {data.page < data.pageCount && <Link to={listUrl(filter, data.page + 1)}>다음</Link>}
        </nav>
      )}
    </main>
  )
}

export default PartyList
