export const levelText = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const dateText = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })

/** 서버의 POST_CATEGORIES와 같아야 한다 */
export const POST_CATEGORIES = ['자유', '질문', '공략']

export const startText = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Seoul' })

export const PARTY_STATE = { open: '모집 중', full: '인원 참', closed: '모집 마감', past: '출발 시각 지남' }
export const APPLICATION_TEXT = { pending: '수락 기다리는 중', accepted: '수락됨', rejected: '거절됨' }

export const conditionText = (party) => [
  party.minItemLevel > 0 && `아이템 레벨 ${levelText.format(party.minItemLevel)} 이상`,
  party.minCombatPower > 0 && `전투력 ${levelText.format(party.minCombatPower)} 이상`,
].filter(Boolean).join(' · ') || '조건 없음'
