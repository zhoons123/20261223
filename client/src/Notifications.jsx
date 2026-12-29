import { useEffect } from 'react'
import { callApi } from './api'
import { Link, useLocation } from './router'
import { dateText } from './text'
import { useLoad } from './useLoad'
import './Community.css'
import './Notifications.css'

const TEXT = {
  comment: (name) => `${name}님이 내 글에 댓글을 남겼어요.`,
  reply: (name) => `${name}님이 내 댓글에 답글을 남겼어요.`,
  apply: (name) => `${name}님이 내 파티에 참가를 신청했어요.`,
  leave: (name) => `${name}님이 내 파티 참가를 취소했어요.`,
  accepted: (name) => `${name}님이 참가 신청을 수락했어요.`,
  rejected: (name) => `${name}님이 참가 신청을 거절했어요.`,
}

function Notice({ notice: n }) {
  return (
    <>
      <strong>{TEXT[n.type]?.(n.actor) ?? '새 소식이 있어요.'}</strong>
      <span className="muted">{n.target?.title ?? '지워진 글이에요'} · {dateText.format(new Date(n.createdAt))}</span>
    </>
  )
}

function Notifications({ onExpired, onUnread }) {
  const { key } = useLocation()
  const { data, error, setData } = useLoad('notifications.list', {}, key, onExpired)
  const unread = data?.unread

  useEffect(() => {
    if (unread !== undefined) onUnread(unread)
  }, [unread, onUnread])

  /** 화면을 먼저 바꾼다. 저장하지 못하면 다음에 불러올 때 다시 안 읽음으로 보인다 */
  const read = (target) => {
    const isTarget = (n) => target.all || n.id === target.id
    const left = target.all ? 0 : Math.max(0, unread - 1)
    onUnread(left) // 글로 넘어가면 이 화면이 사라져서 위의 효과가 돌지 않는다
    setData({
      unread: left,
      notifications: data.notifications.map((n) => (isTarget(n) ? { ...n, isRead: true } : n)),
    })
    callApi('notifications.read', target).catch((err) => {
      if (err.code === 'UNAUTHORIZED') onExpired(err.message)
    })
  }

  return (
    <main className="community">
      <div className="community-head">
        <h1>알림</h1>
        {unread > 0 && <button type="button" className="ghost" onClick={() => read({ all: true })}>모두 읽음</button>}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p role="status">알림을 불러오는 중…</p>}
      {data?.notifications.length === 0 && <p className="empty">아직 알림이 없어요. 댓글이나 파티 신청이 오면 여기에 모여요.</p>}
      {data?.notifications.length > 0 && (
        <ul className="notices">
          {data.notifications.map((n) => {
            const open = () => { if (!n.isRead) read({ id: n.id }) }
            return (
              <li key={n.id} className={n.isRead ? undefined : 'unread'}>
                {n.target
                  ? <Link to={`/${n.target.type === 'party' ? 'parties' : 'posts'}/${n.target.id}`} onClickCapture={open}><Notice notice={n} /></Link>
                  : <div><Notice notice={n} />{!n.isRead && <button type="button" className="text" onClick={open}>읽음</button>}</div>}
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}

export default Notifications
