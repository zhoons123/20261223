import { useEffect, useRef, useState } from 'react'
import CharacterSummary from './CharacterSummary'
import { splitNames } from './text'

/** 이름을 직접 입력하거나 목록창에서 여러 명을 체크하는 입력칸. value는 "이름, 이름" */
function CharacterPicker({ id, characters, value, onChange, onToggle }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const arrow = useRef(null)
  const picked = splitNames(value)

  // 목록창 밖을 누르면 닫는다
  useEffect(() => {
    if (!open) return undefined
    const closeOutside = (e) => { if (!root.current.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  const close = () => {
    setOpen(false)
    arrow.current.focus()
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && open) close()
  }

  const onBlur = (e) => {
    if (e.relatedTarget && !root.current.contains(e.relatedTarget)) setOpen(false)
  }

  return (
    <div className="picker" ref={root} onKeyDown={onKeyDown} onBlur={onBlur}>
      <div className="picker-box">
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder="비워 두면 원정대 전체" autoComplete="off" />
        <button type="button" className="picker-arrow" ref={arrow} aria-label="캐릭터 목록" aria-expanded={open} aria-controls={`${id}-list`} onClick={() => setOpen(!open)}>
          <span className="chevron" aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="picker-list" id={`${id}-list`} role="group" aria-label="추천받을 캐릭터 목록">
          <div className="picker-tools">
            <strong>{picked.length}명 선택</strong>
            <button type="button" className="picker-done" onClick={close}>완료</button>
            <button type="button" className="ghost" onClick={() => onChange(characters.map((c) => c.name).join(', '))}>모두 선택</button>
            <button type="button" className="ghost" onClick={() => onChange('')} disabled={!value}>선택 해제</button>
          </div>
          <ul className="characters">
            {characters.map((c) => (
              <li key={c.id} className={picked.includes(c.name) ? 'selected' : undefined}>
                <CharacterSummary character={c}>
                  <label className="pick">
                    <input type="checkbox" checked={picked.includes(c.name)} onChange={() => onToggle(c.name)} />
                    {c.name}
                  </label>
                </CharacterSummary>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default CharacterPicker
