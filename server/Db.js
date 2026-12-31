/** Google Sheets를 테이블처럼 쓰는 도우미. 시트 하나 = 테이블, 한 줄 = 데이터 한 건 (prd.md 4장) */

const SCHEMA = {
  Users: ["id", "googleSub", "email", "nickname", "picture", "mainCharacter", "bio", "isPublic", "createdAt", "lastLoginAt"],
  Characters: ["id", "userId", "name", "server", "className", "itemLevel", "combatPower", "image", "detailJson", "updatedAt", "raidLevels"],
  Posts: ["id", "userId", "category", "title", "content", "createdAt", "updatedAt", "deletedAt"],
  Comments: ["id", "targetType", "targetId", "parentId", "userId", "content", "createdAt", "deletedAt"],
  Likes: ["id", "postId", "userId", "createdAt"],
  Follows: ["id", "followerId", "followingId", "createdAt"],
  Parties: ["id", "userId", "raidId", "title", "content", "minItemLevel", "capacity", "startAt", "status", "createdAt", "deletedAt", "characterId", "characterName", "minCombatPower"],
  Applications: ["id", "partyId", "userId", "characterId", "message", "status", "createdAt", "updatedAt"],
  Notifications: ["id", "userId", "actorId", "type", "targetType", "targetId", "isRead", "createdAt"],
  Sessions: ["tokenHash", "userId", "expiresAt", "createdAt"],
  WeeklyChecks: ["id", "userId", "characterId", "weekStart", "raidId", "gold", "checkedAt"],
  GrowthLogs: ["id", "characterId", "date", "itemLevel", "combatPower"],
};

// 요청 하나를 처리하는 동안만 쓴다. 같은 시트를 여러 번 읽지 않게 한다
let openedSpreadsheet = null;
let readCache = {};

/** 이 스크립트가 붙어 있는 시트. 따로 만든 스크립트라면 스크립트 속성 SPREADSHEET_ID로 찾는다 */
function getSpreadsheet() {
  if (openedSpreadsheet) return openedSpreadsheet;
  const id = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new AppError("CONFIG", "연결된 스프레드시트가 없어요.");
  openedSpreadsheet = ss;
  return ss;
}

function getTable(name) {
  const sheet = getSpreadsheet().getSheetByName(name);
  if (!sheet) throw new AppError("CONFIG", name + " 시트가 없어요. 편집기에서 setupDatabase를 실행해 주세요.");
  return sheet;
}

/**
 * 글자 앞에 '를 붙여 시트가 값을 바꾸지 못하게 한다.
 * - =로 시작하는 글이 수식으로 실행되는 것을 막고
 * - 21자리 구글 고유번호가 숫자로 바뀌어 뒷자리가 잘리는 것을 막는다
 * 붙인 '는 읽을 때 나오지 않는다. 숫자는 계산할 수 있게 그대로 둔다.
 */
function toCell(value) {
  if (value === undefined || value === null || value === "") return "";
  return typeof value === "number" ? value : "'" + String(value);
}

/** 모든 줄을 객체로. _row는 시트의 줄 번호(고칠 때 씀) */
function readRows(name) {
  if (!readCache[name]) readCache[name] = readSheet(name);
  return readCache[name];
}

function readSheet(name) {
  const sheet = getTable(name);
  const columns = SCHEMA[name];
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  return sheet.getRange(2, 1, count, columns.length).getValues().map((values, i) => {
    const row = { _row: i + 2 };
    columns.forEach((column, c) => { row[column] = values[c]; });
    return row;
  });
}

function findRow(name, test) {
  return readRows(name).find(test) || null;
}

// 아래 함수들은 줄 번호가 어긋나지 않게 withLock 안에서만 부른다

function insertRow(name, data) {
  delete readCache[name];
  getTable(name).appendRow(SCHEMA[name].map((column) => toCell(data[column])));
}

/** 여러 줄을 한 번에 넣는다. 한 줄씩 넣으면 캐릭터가 많을 때 오래 걸린다 */
function insertRows(name, list) {
  if (list.length === 0) return;
  delete readCache[name];
  const sheet = getTable(name);
  const columns = SCHEMA[name];
  const start = sheet.getLastRow() + 1;
  const missing = start + list.length - 1 - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
  sheet.getRange(start, 1, list.length, columns.length)
    .setValues(list.map((data) => columns.map((column) => toCell(data[column]))));
}

function updateRow(name, row, changes) {
  delete readCache[name];
  const next = Object.assign({}, row, changes);
  const columns = SCHEMA[name];
  getTable(name).getRange(row._row, 1, 1, columns.length).setValues([columns.map((column) => toCell(next[column]))]);
}

/** 여러 줄에 같은 변경을 한 번에 쓴다. 사이에 있는 줄은 읽은 값 그대로 다시 쓴다 */
function updateRows(name, rows, changes) {
  if (rows.length === 0) return;
  const columns = SCHEMA[name];
  const targets = {};
  rows.forEach((row) => { targets[row._row] = true; });
  const first = Math.min.apply(null, rows.map((row) => row._row));
  const last = Math.max.apply(null, rows.map((row) => row._row));
  const values = readRows(name)
    .filter((row) => row._row >= first && row._row <= last)
    .map((row) => (targets[row._row] ? Object.assign({}, row, changes) : row))
    .map((row) => columns.map((column) => toCell(row[column])));
  delete readCache[name];
  getTable(name).getRange(first, 1, values.length, columns.length).setValues(values);
}

function deleteRows(name, test) {
  const sheet = getTable(name);
  // 아래에서부터 지워야 위쪽 줄 번호가 밀리지 않는다
  readRows(name).filter(test).reverse().forEach((row) => sheet.deleteRow(row._row));
  delete readCache[name];
}

/** 동시에 온 요청이 같은 줄을 두 번 만들거나 서로 덮어쓰지 않게 잠근다 */
function withLock(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new AppError("BUSY", "요청이 몰리고 있어요. 잠시 후 다시 시도해 주세요.");
  readCache = {}; // 기다리는 동안 다른 요청이 바꿨을 수 있다
  try {
    const result = work();
    SpreadsheetApp.flush(); // 잠금을 풀기 전에 시트에 확실히 쓴다
    return result;
  } finally {
    lock.releaseLock();
  }
}
