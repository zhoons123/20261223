/** 편집기에서 직접 실행하는 함수 */

/** 처음 한 번 실행: 시트 12개와 열 이름을 만든다. 다시 실행해도 저장된 데이터는 지우지 않는다 */
function setupDatabase() {
  const ss = getSpreadsheet();
  ss.setSpreadsheetTimeZone("Asia/Seoul");

  Object.keys(SCHEMA).forEach((name) => {
    const columns = SCHEMA[name];
    const sheet = ss.getSheetByName(name) || ss.insertSheet(name, ss.getSheets().length);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, columns.length).setValues([columns]).setFontWeight("bold");
      sheet.setFrozenRows(1);
      return;
    }
    // 열 순서가 다르면 엉뚱한 칸에 저장되므로 고치지 않고 알린다
    const header = sheet.getRange(1, 1, 1, columns.length).getValues()[0];
    const known = header.filter((column) => column !== "").length;
    // 설계에 열이 늘었으면 뒤에 이름만 더한다
    if (known < columns.length && header.slice(0, known).join("|") === columns.slice(0, known).join("|")) {
      sheet.getRange(1, known + 1, 1, columns.length - known).setValues([columns.slice(known)]).setFontWeight("bold");
      return;
    }
    if (header.join("|") !== columns.join("|")) {
      throw new Error(name + " 시트의 첫 줄이 설계와 달라요. 확인해 주세요: " + columns.join(", "));
    }
  });

  checkTextIsKept();
  const clientId = PropertiesService.getScriptProperties().getProperty("GOOGLE_CLIENT_ID");
  Logger.log("시트 준비 완료. GOOGLE_CLIENT_ID: " + (clientId ? "설정됨" : "없음 — 스크립트 속성에 넣어 주세요"));
}

/** 수식처럼 생긴 글과 긴 번호가 시트에서 바뀌지 않는지 실제로 써 보고 지운다 */
function checkTextIsKept() {
  const samples = { id: "setup-check", googleSub: "123456789012345678901", nickname: "=1+1" };
  withLock(() => {
    insertRow("Users", samples);
    const saved = findRow("Users", (row) => row.id === samples.id);
    deleteRows("Users", (row) => row.id === samples.id);
    if (!saved || saved.googleSub !== samples.googleSub || saved.nickname !== samples.nickname) {
      throw new Error("시트가 글자를 다른 값으로 바꿨어요. toCell()을 확인해 주세요.");
    }
  });
}
