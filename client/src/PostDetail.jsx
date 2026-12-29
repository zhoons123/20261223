import { useState } from 'react'
import { callApi } from './api'
import DeleteButton from './DeleteButton'
import { PostForm } from './PostForm'
import { Link, navigate, useLocation } from './router'
import { dateText } from './text'
import { forget, useLoad } from './useLoad'
import './Community.css'

/** onSave는 성공하면 true */
function CommentForm({ label, onSave, onCancel }) {
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    if (await onSave(content)) setContent('')
    setSaving(false)
  }

  return (
    <form className="comment-form" onSubmit={submit}>
      <textarea aria-label={label} placeholder={label} value={content} onChange={(e) => setContent(e.target.value)} maxLength={500} rows={2} autoFocus={Boolean(onCancel)} />
      <div className="buttons">
        <button disabled={saving || !content.trim()}>{saving ? '올리는 중…' : '올리기'}</button>
        {onCancel && <button type="button" className="ghost" onClick={onCancel} disabled={saving}>취소</button>}
      </div>
    </form>
  )
}

function Comment({ comment: c, onReply, onDelete }) {
  if (c.deleted) return <p className="muted">지워진 댓글이에요.</p>
  return (
    <>
      <p className="comment-head"><strong>{c.author}</strong> <span className="muted">{dateText.format(new Date(c.createdAt))}</span></p>
      <p className="content">{c.content}</p>
      <div className="comment-actions">
        <button type="button" className="text" onClick={onReply}>답글</button>
        {c.mine && <DeleteButton onDelete={() => onDelete(c.id)} />}
      </div>
    </>
  )
}

function PostDetail({ id, onExpired }) {
  const { key } = useLocation()
  const { data, error, setData } = useLoad('posts.get', { id }, key, onExpired)
  const [editing, setEditing] = useState(false)
  const [replyTo, setReplyTo] = useState('')
  const [liking, setLiking] = useState(false)
  const [actionError, setActionError] = useState('')

  /** 성공하면 서버가 준 내용으로 화면을 바꾸고 true */
  const run = async (action, params, apply) => {
    setActionError('')
    try {
      apply(await callApi(action, params))
      return true
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') onExpired(err.message)
      else setActionError(err.message)
      return false
    }
  }

  if (!data) {
    return (
      <main className="community">
        <p><Link to="/posts">← 목록</Link></p>
        {error ? <p className="error" role="alert">{error}</p> : <p role="status">글을 불러오는 중…</p>}
      </main>
    )
  }

  const { post, comments } = data

  if (editing) {
    return (
      <main className="community">
        <h1>글 수정</h1>
        <PostForm
          initial={post}
          saveLabel="저장"
          onSave={async (changes) => {
            const saved = await callApi('posts.update', { id, ...changes })
            setData({ post: saved.post, comments: saved.comments })
            setEditing(false)
          }}
          onCancel={() => setEditing(false)}
          onExpired={onExpired}
        />
      </main>
    )
  }

  // 답을 기다리지 않고 먼저 바꾸고, 실패하면 되돌린다
  const like = async () => {
    const before = { liked: post.liked, likeCount: post.likeCount }
    const liked = !post.liked
    const show = (state) => setData({ post: { ...post, ...state } })
    setLiking(true)
    show({ liked, likeCount: post.likeCount + (liked ? 1 : -1) })
    if (!(await run('likes.set', { postId: id, liked }, (r) => show({ liked: r.liked, likeCount: r.likeCount })))) show(before)
    setLiking(false)
  }

  const showComments = (result) => setData({ comments: result.comments })
  const deletePost = () => run('posts.delete', { id }, () => {
    forget('posts.list')
    navigate('/posts', { replace: true })
  })
  const deleteComment = (commentId) => run('comments.delete', { id: commentId }, showComments)
  const addComment = (parentId) => async (content) => {
    const saved = await run('comments.create', { postId: id, parentId, content }, showComments)
    if (saved && parentId) setReplyTo('')
    return saved
  }
  const count = comments.reduce((sum, c) => sum + (c.deleted ? 0 : 1) + c.replies.length, 0)
  const replyForm = (commentId) => replyTo === commentId && (
    <CommentForm label="답글을 입력하세요" onSave={addComment(commentId)} onCancel={() => setReplyTo('')} />
  )

  return (
    <main className="community">
      <p><Link to="/posts">← 목록</Link></p>
      <article className="post">
        <span className="tag">{post.category}</span>
        <h1>{post.title}</h1>
        <p className="muted">{post.author} · {dateText.format(new Date(post.createdAt))}{post.updatedAt && ' · 수정됨'}</p>
        <p className="content">{post.content}</p>
        <div className="post-actions">
          <button type="button" className={post.liked ? '' : 'ghost'} aria-pressed={post.liked} onClick={like} disabled={liking}>좋아요 {post.likeCount}</button>
          {post.mine && (
            <span className="owner">
              <button type="button" className="text" onClick={() => setEditing(true)}>수정</button>
              <DeleteButton onDelete={deletePost} />
            </span>
          )}
        </div>
      </article>

      {(actionError || error) && <p className="error" role="alert">{actionError || error}</p>}

      <section>
        <h2>댓글 {count}</h2>
        <CommentForm label="댓글을 입력하세요" onSave={addComment('')} />
        <ul className="comments">
          {comments.map((c) => (
            <li key={c.id}>
              <Comment comment={c} onReply={() => setReplyTo(c.id)} onDelete={deleteComment} />
              {replyForm(c.id)}
              {c.replies.length > 0 && (
                <ul>
                  {c.replies.map((r) => (
                    <li key={r.id}>
                      <Comment comment={r} onReply={() => setReplyTo(r.id)} onDelete={deleteComment} />
                      {replyForm(r.id)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

export default PostDetail
