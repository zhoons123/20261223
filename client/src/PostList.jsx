import PostItems from './PostItems'
import { Link, useLocation } from './router'
import { POST_CATEGORIES } from './text'
import { useLoad } from './useLoad'
import './Community.css'

const listUrl = (category, page) => {
  const query = new URLSearchParams()
  if (category) query.set('category', category)
  if (page > 1) query.set('page', page)
  return `/posts${query.size > 0 ? `?${query}` : ''}`
}

function PostList({ onExpired }) {
  const { query, key } = useLocation()
  const category = query.get('category') || ''
  const { data, error } = useLoad('posts.list', { category, page: Number(query.get('page')) || 1 }, key, onExpired)

  return (
    <main className="community">
      <div className="community-head">
        <h1>커뮤니티</h1>
        <Link to="/posts/new" className="button">글쓰기</Link>
      </div>

      <nav className="tabs" aria-label="글 분류">
        {['', ...POST_CATEGORIES].map((name) => (
          <Link key={name} to={listUrl(name, 1)} aria-current={name === category ? 'page' : undefined}>{name || '전체'}</Link>
        ))}
      </nav>

      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p role="status">글을 불러오는 중…</p>}
      {data?.posts.length === 0 && <p className="empty">아직 글이 없어요. 첫 글을 써 보세요.</p>}
      {data?.posts.length > 0 && <PostItems posts={data.posts} />}
      {data?.pageCount > 1 && (
        <nav className="pages" aria-label="페이지">
          {data.page > 1 && <Link to={listUrl(category, data.page - 1)}>이전</Link>}
          <span>{data.page} / {data.pageCount}</span>
          {data.page < data.pageCount && <Link to={listUrl(category, data.page + 1)}>다음</Link>}
        </nav>
      )}
    </main>
  )
}

export default PostList
