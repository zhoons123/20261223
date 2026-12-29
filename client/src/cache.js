/**
 * 서버가 요청마다 1~2초 걸려서, 지난번에 받은 내용을 먼저 보여 주고 뒤에서 새로 받는다.
 * memory: 창을 닫으면 사라진다(글 목록 등) · 저장소: 다음에 열 때도 쓴다(원정대, 이름)
 */
const PREFIX = 'arkive-plus-saved-'

export const memory = new Map()

export function loadSaved(name) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name))
  } catch {
    return null
  }
}

export function saveLocal(name, value) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value))
  } catch {
    // 저장 공간이 없으면 다음에 열 때 조금 느릴 뿐이다
  }
}

/** 로그아웃하거나 다른 사람이 로그인하면 앞사람의 내용을 남기지 않는다 */
export function clearSaved() {
  memory.clear()
  Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => localStorage.removeItem(key))
}
