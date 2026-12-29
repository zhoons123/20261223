import { Link } from './router'
import { dateText } from './text'
import './Community.css'

function PostItems({ posts }) {
  return (
    <ul className="posts">
      {posts.map((post) => (
        <li key={post.id}>
          <Link to={`/posts/${post.id}`}>
            <span className="tag">{post.category}</span>
            <strong>{post.title}</strong>
            <span className="muted">
              {post.author} · {dateText.format(new Date(post.createdAt))} · 좋아요 {post.likeCount} · 댓글 {post.commentCount}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default PostItems
