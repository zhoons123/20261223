/**
 * 주간 레이드 목록과 규칙. 게임 시스템이 바뀌면 이 파일만 고치면 화면까지 바뀐다.
 *
 * id       : 저장된 체크와 모집 글이 id로 연결되므로 한 번 정하면 바꾸지 않는다
 * minPower : 그 난이도에 가는 데 필요한 전투력. 낮은 난이도부터 적는다
 * modes    : 갈 수 있는 방법. solo는 동료, party는 파티
 * gold     : 받는 골드 전체
 * tradable : 그중 파티로 갔을 때 유통되는 골드. 나머지는 귀속이고, 동료로 가면 모두 귀속이다
 */
const RAIDS = [
  {
    id: "cathedral",
    name: "성당",
    levels: [
      { id: "normal", name: "노말", minPower: 1000, modes: ["solo"], gold: 30000, tradable: 0 },
      { id: "hard", name: "하드", minPower: 2350, modes: ["solo", "party"], gold: 40000, tradable: 0 },
      { id: "master", name: "마스터", minPower: 3900, modes: ["solo", "party"], gold: 50000, tradable: 0 },
    ],
  },
  {
    id: "serka",
    name: "세르카",
    levels: [
      { id: "normal", name: "노말", minPower: 1250, modes: ["solo"], gold: 30000, tradable: 0 },
      { id: "hard", name: "하드", minPower: 2650, modes: ["solo", "party"], gold: 42000, tradable: 10500 },
      { id: "master", name: "마스터", minPower: 4400, modes: ["solo", "party"], gold: 50000, tradable: 25000 },
      { id: "nightmare", name: "나이트메어", minPower: 6900, modes: ["party"], gold: 64000, tradable: 48000 },
    ],
  },
  {
    id: "belgardin",
    name: "벨가르딘",
    levels: [
      { id: "normal", name: "노말", minPower: 2000, modes: ["solo"], gold: 40000, tradable: 0 },
      { id: "hard", name: "하드", minPower: 3400, modes: ["solo", "party"], gold: 50000, tradable: 25000 },
      { id: "master", name: "마스터", minPower: 5700, modes: ["solo", "party"], gold: 62000, tradable: 46500 },
      { id: "nightmare", name: "나이트메어", minPower: 8800, modes: ["party"], gold: 75000, tradable: 75000 },
    ],
  },
];

const WEEKLY_CLEARS_PER_CHARACTER = 2; // 캐릭터마다 한 주에 골드를 받을 수 있는 레이드 수. 이만큼만 체크한다

/** 난이도까지 나눈 목록 (전투력이 낮은 순). id는 "serka:hard" 모양이고 모집 글에 저장된다 */
const RAID_LEVELS = RAIDS
  .flatMap((raid) => raid.levels.map((level) => ({ id: raid.id + ":" + level.id, name: raid.name + " " + level.name, minPower: level.minPower, modes: level.modes })))
  .sort((a, b) => a.minPower - b.minPower);

/**
 * 이 전투력의 캐릭터에게 보여 줄 레이드. 레이드마다 갈 수 있는 가장 높은 난이도 하나.
 * 모든 난이도를 갈 수 있는 레이드는 고른 난이도(chosen, "serka:hard" 모양)를 보여 준다.
 * levels는 고를 수 있는 난이도. 고를 수 없으면 지금 난이도 하나만 담는다.
 * party는 파티로 가는지. 난이도의 modes가 하나뿐이면 그 방법으로, 둘이면 고른 대로(chosen에 "serka:party") 간다.
 * 체크는 레이드 id로 저장돼서, 주중에 난이도가 바뀌어도 그 주의 체크가 남는다. 전투력을 모르면 빈 목록
 */
function raidsForPower(combatPower, chosen = []) {
  const power = Number(combatPower) || 0;
  return RAIDS.reduce((list, raid) => {
    const reachable = raid.levels.filter((l) => l.minPower <= power);
    if (reachable.length === 0) return list;
    const highest = reachable[reachable.length - 1];
    const choosable = reachable.length === raid.levels.length;
    const level = (choosable && reachable.find((l) => chosen.indexOf(raid.id + ":" + l.id) !== -1)) || highest;
    return list.concat({
      id: raid.id,
      name: raid.name + " " + level.name,
      raidName: raid.name,
      level: level.id,
      levels: (choosable ? raid.levels : [level]).map((l) => ({ id: l.id, name: l.name, modes: l.modes, gold: l.gold, tradable: l.tradable })),
      party: level.modes.length < 2 ? level.modes[0] === "party" : chosen.indexOf(raid.id + ":party") !== -1,
    });
  }, []);
}

/** 모집 글의 레이드 이름. 난이도를 나누기 전에 올린 글은 레이드 이름만 나온다 */
function raidName(raidId) {
  const raid = RAID_LEVELS.find((r) => r.id === raidId) || RAIDS.find((r) => r.id === raidId);
  return raid ? raid.name : "없어진 레이드";
}
