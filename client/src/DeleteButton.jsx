import { useState } from 'react'

/** 한 번 더 물어보고 지운다. onDelete는 실패하면 false */
function DeleteButton({ onDelete }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  const remove = async () => {
    setBusy(true)
    if (!(await onDelete())) {
      setBusy(false)
      setAsking(false)
    }
  }

  if (!asking) return <button type="button" className="text" onClick={() => setAsking(true)}>삭제</button>
  return (
    <span className="confirm">
      지울까요?
      <button type="button" className="text danger" onClick={remove} disabled={busy}>{busy ? '지우는 중…' : '지우기'}</button>
      <button type="button" className="text" onClick={() => setAsking(false)} disabled={busy}>취소</button>
    </span>
  )
}

export default DeleteButton
