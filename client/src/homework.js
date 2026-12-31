export const resetText = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', timeZone: 'Asia/Seoul' })

export const doneCount = (raids) => raids.filter((raid) => raid.done).length

/** 체크한 레이드로 받는 골드. 파티로 간 레이드만 일부가 유통되고 나머지는 귀속이다 */
export function goldOf(raids) {
  const gold = { bound: 0, tradable: 0, total: 0 }
  for (const raid of raids.filter((r) => r.done && r.levels)) {
    const level = raid.levels.find((l) => l.id === raid.level)
    const tradable = raid.party ? level.tradable : 0
    gold.tradable += tradable
    gold.bound += level.gold - tradable
    gold.total += level.gold
  }
  return gold
}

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
