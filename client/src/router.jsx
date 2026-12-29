import { useSyncExternalStore } from 'react'

/** 주소에 따라 화면을 바꾼다. 화면이 몇 개뿐이라 라이브러리 없이 쓴다 */
let key = 0
const read = () => ({ path: window.location.pathname, query: new URLSearchParams(window.location.search), key: key++ })
let current = read()
const listeners = new Set()

const update = () => {
  current = read()
  listeners.forEach((listener) => listener())
}
window.addEventListener('popstate', update)

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** key는 이동할 때마다 바뀐다. 같은 주소로 다시 가도 새로 불러올 수 있다 */
export const useLocation = () => useSyncExternalStore(subscribe, () => current)

export function navigate(url, { replace = false } = {}) {
  const same = url === window.location.pathname + window.location.search
  window.history[replace || same ? 'replaceState' : 'pushState'](null, '', url)
  window.scrollTo(0, 0)
  update()
}

export function Link({ to, children, ...props }) {
  const onClick = (e) => {
    // 새 탭으로 열기 등은 브라우저에 맡긴다
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to)
  }
  return <a href={to} onClick={onClick} {...props}>{children}</a>
}
