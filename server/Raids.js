/**
 * 주간 레이드 목록과 규칙. 게임 시스템이 바뀌면 이 파일만 고치면 화면까지 바뀐다.
 *
 * id       : 저장된 체크가 id로 연결되므로 한 번 정하면 바꾸지 않는다
 * minLevel : 입장 아이템 레벨
 * extra    : true면 "상위 N개"에 세지 않고 입장할 수 있으면 늘 덧붙인다 (성당)
 *
 * 입장 레벨이 같으면 뒤에 있는 레이드를 더 상위로 본다.
 */
const RAIDS = [
  { id: "prologue", name: "서막", minLevel: 1620 },
  { id: "act-1", name: "1막", minLevel: 1660 },
  { id: "act-2", name: "2막", minLevel: 1670 },
  { id: "act-3", name: "3막", minLevel: 1680 },
  { id: "act-4", name: "4막", minLevel: 1700 },
  { id: "cathedral", name: "성당", minLevel: 1700, extra: true },
  { id: "final-act", name: "종막", minLevel: 1710 },
  { id: "serka", name: "세르카", minLevel: 1710 },
  { id: "belgardin", name: "벨가르딘", minLevel: 1750 },
];

const MAX_RAIDS_PER_CHARACTER = 3; // 캐릭터마다 보여 줄 레이드 수 (extra 제외)
const WEEKLY_CLEARS_PER_CHARACTER = 3; // 캐릭터마다 한 주에 체크할 수 있는 수
const RAID_CHARACTER_COUNT = 6; // 숙제를 체크하는 캐릭터 수 (아이템 레벨 상위)

/** 이 레벨의 캐릭터에게 보여 줄 레이드 (목록 순서) */
function raidsForLevel(itemLevel) {
  const open = RAIDS.filter((raid) => raid.minLevel <= itemLevel);
  const top = open
    .filter((raid) => !raid.extra)
    .sort((a, b) => b.minLevel - a.minLevel || RAIDS.indexOf(b) - RAIDS.indexOf(a))
    .slice(0, MAX_RAIDS_PER_CHARACTER);
  return open.filter((raid) => raid.extra || top.indexOf(raid) !== -1);
}
