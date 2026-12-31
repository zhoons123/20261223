import { clearSaved, saveLocal } from './cache'

const GAS_URL = import.meta.env.VITE_GAS_URL
const SESSION_KEY = 'arkive-plus-session'

/** code로 종류를 구분한다: UNAUTHORIZED(다시 로그인) · NETWORK · CONFIG … */
export class ApiError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

export const hasSession = () => Boolean(localStorage.getItem(SESSION_KEY))
export const clearSession = () => {
  localStorage.removeItem(SESSION_KEY)
  clearSaved()
}

/** 다음에 열 때 바로 보여 줄 이름과 사진. 이메일은 저장하지 않는다 */
const rememberUser = (user) => {
  if (hasSession()) saveLocal('user', { nickname: user.nickname, picture: user.picture })
  return user
}

/** Apps Script는 CORS 사전 요청에 답하지 못해서 text/plain으로 보낸다 */
export async function callApi(action, data = {}) {
  if (!GAS_URL) throw new ApiError('CONFIG', '서버 주소(VITE_GAS_URL)가 아직 없어요.')

  let result
  try {
    const res = await fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...data, action, session: localStorage.getItem(SESSION_KEY) }),
    })
    result = await res.json()
  } catch {
    throw new ApiError('NETWORK', '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.')
  }

  if (!result.ok) {
    if (result.code === 'UNAUTHORIZED') clearSession()
    throw new ApiError(result.code, result.error || '요청을 처리하지 못했어요.')
  }
  return result
}

/** 구글 ID 토큰은 약 1시간 뒤 만료되므로, 서버가 준 세션을 저장해 로그인을 유지한다 */
export async function login(token) {
  const { user, session } = await callApi('auth.login', { token })
  clearSaved()
  localStorage.setItem(SESSION_KEY, session)
  return rememberUser(user)
}

export async function fetchMe() {
  return rememberUser((await callApi('auth.me')).user)
}

export const fetchRoster = () => callApi('roster.list')
export const setCheck = (check) => callApi('checks.set', check)
export const setRaidLevel = (choice) => callApi('raids.setLevel', choice)
export const setRaidMode = (choice) => callApi('raids.setMode', choice)
export const fetchAdvice = (characters) => callApi('ai.recommend', { characters })
export const searchCharacter = (name) => callApi('characters.search', { name })
export const setMainCharacter = (characterId) => callApi('roster.setMain', { characterId })
export const syncRoster = (mainCharacter) => callApi('roster.sync', { mainCharacter })

/** 서버에 닿지 못해도 이 브라우저에서는 로그아웃한다 */
export async function logout() {
  try {
    await callApi('auth.logout')
  } catch {
    // 서버의 세션은 만료 시각이 지나면 쓸 수 없게 된다
  } finally {
    clearSession()
  }
}
