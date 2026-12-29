import { useState } from 'react'
import { callApi } from './api'
import { navigate } from './router'
import { POST_CATEGORIES } from './text'
import { forget, remember } from './useLoad'
import './Community.css'

/** onSave가 끝날 때까지 버튼을 잠근다. 실패하면 쓰던 글은 그대로 둔다 */
export function PostForm({ initial, saveLabel, onSave, onCancel, onExpired }) {
  const [post, setPost] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const change = (e) => setPost({ ...post, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave({ category: post.category, title: post.title, content: post.content })
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') onExpired(err.message)
      else setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form className="post-form" onSubmit={submit}>
      <label htmlFor="post-category">분류</label>
      <select id="post-category" name="category" value={post.category} onChange={change}>
        {POST_CATEGORIES.map((name) => <option key={name}>{name}</option>)}
      </select>
      <label htmlFor="post-title">제목</label>
      <input id="post-title" name="title" value={post.title} onChange={change} maxLength={60} autoComplete="off" />
      <label htmlFor="post-content">내용</label>
      <textarea id="post-content" name="content" value={post.content} onChange={change} maxLength={5000} rows={12} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="buttons">
        <button disabled={saving || !post.title.trim() || !post.content.trim()}>{saving ? '저장 중…' : saveLabel}</button>
        <button type="button" className="ghost" onClick={onCancel} disabled={saving}>취소</button>
      </div>
    </form>
  )
}

function NewPost({ onExpired }) {
  const save = async (post) => {
    const { post: saved, comments } = await callApi('posts.create', post)
    const { id } = saved
    remember('posts.get', { id }, { post: saved, comments })
    forget('posts.list')
    navigate(`/posts/${id}`, { replace: true }) // 뒤로 가기로 다시 글쓰기 화면이 나오지 않게 한다
  }
  return (
    <main className="community">
      <h1>글쓰기</h1>
      <PostForm
        initial={{ category: POST_CATEGORIES[0], title: '', content: '' }}
        saveLabel="올리기"
        onSave={save}
        onCancel={() => navigate('/posts', { replace: true })}
        onExpired={onExpired}
      />
      <p className="muted">글쓴이는 대표 캐릭터 이름으로 보여요. 구글 이름과 이메일은 보이지 않아요.</p>
    </main>
  )
}

export default NewPost
