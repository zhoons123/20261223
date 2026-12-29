export const resetText = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', timeZone: 'Asia/Seoul' })

export const doneCount = (raids) => raids.filter((raid) => raid.done).length

/** 이번 주 숙제가 있는 캐릭터와 진행률 */
export function homeworkOf({ characters, clearLimit }) {
  const homework = characters.filter((c) => c.raids).map((c) => ({
    ...c,
    total: Math.min(clearLimit, c.raids.length),
    done: Math.min(clearLimit, doneCount(c.raids)),
  }))
  const sum = (key) => homework.reduce((n, c) => n + c[key], 0)
  return { homework, total: sum('total'), done: sum('done') }
}
