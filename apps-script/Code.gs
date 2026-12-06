// Mateo SAT Progress: saves sessions from the practice site into this Google Sheet.
// Paste this whole file into Extensions > Apps Script, then Deploy > New deployment > Web app
// (Execute as: Me, Who has access: Anyone). Send the Web app URL to Claude.

const KEY = 'PdkNjA0NaClQcwOXt_JRf6VZ';
const SHEET_ID = '1z8bzvJyJD5vuvPoCYsjBGdbzp7LOH5rOwUw8vMCKw0E';
function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
const SKILLS = [
  ['lin_eq', 'Linear equations', 'Math', '470–540'],
  ['slope', 'Slope & linear functions', 'Math', '470–540'],
  ['systems', 'Systems of equations', 'Math', '470–540'],
  ['percent', 'Percents, rates & ratios', 'Math', '470–540'],
  ['geometry', 'Geometry & trig basics', 'Math', '370–410'],
  ['functions', 'Functions & quadratics', 'Math', '420–460'],
  ['boundaries', 'Sentence boundaries', 'R&W', '490–540'],
  ['agreement', 'Agreement & pronouns', 'R&W', '490–540'],
  ['tense_mod', 'Verb tense & modifiers', 'R&W', '490–540'],
  ['transitions', 'Transitions', 'R&W', '490–540'],
  ['words', 'Words in context', 'R&W', '490–540'],
  ['info', 'Main idea & evidence', 'R&W', '490–540']
];

function doGet(e) {
  if (!e || !e.parameter || e.parameter.key !== KEY) return out_({ error: 'key' });
  return out_(load_());
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out_({ error: 'bad json' }); }
  if (body.key !== KEY) return out_({ error: 'key' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (body.action === 'session') { appendSession_(body.log); saveState_(body.state); refreshDashboard_(); }
    else if (body.action === 'state') { saveState_(body.state); }
    else if (body.action === 'test') { appendTest_(body.test); }
    else return out_({ error: 'unknown action' });
    return out_({ ok: true });
  } finally { lock.releaseLock(); }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function sheet_(name) { return ss_().getSheetByName(name); }
function toDate_(s) { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
function isDate_(d) { return d && typeof d.getTime === 'function'; }
function fmt_(d) { return isDate_(d) ? Utilities.formatDate(d, ss_().getSpreadsheetTimeZone(), 'yyyy-MM-dd') : String(d); }
function lastRow_(sh, col) {
  const vals = sh.getRange(2, col, Math.max(sh.getMaxRows() - 1, 1), 1).getValues();
  for (let i = vals.length - 1; i >= 0; i--) if (vals[i][0] !== '' && vals[i][0] !== null) return i + 2;
  return 1;
}

function appendSession_(log) {
  if (!log || !log.id) return;
  const sh = sheet_('Sessions');
  const last = lastRow_(sh, 15);
  if (last > 1) {
    const ids = sh.getRange(2, 15, last - 1, 1).getValues().map(r => r[0]);
    if (ids.indexOf(log.id) >= 0) return; // already saved (retry)
  }
  const row = last + 1;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 500);
  const miss = { know: 0, careless: 0, misread: 0, time: 0 };
  (log.answers || []).forEach(a => { if (!a.correct && miss[a.reason] !== undefined) miss[a.reason]++; });
  sh.getRange(row, 1, 1, 6).setValues([[toDate_(log.date), log.type, log.label, log.minutes, log.correct, log.total]]);
  sh.getRange(row, 8, 1, 9).setValues([[log.fast || 0, log.extra ? 'Yes' : '', miss.know, miss.careless, miss.misread, miss.time,
    new Date(log.ts || Date.now()), log.id, JSON.stringify(log.answers || [])]]);
}

function saveState_(state) {
  if (!state) return;
  sheet_('State').getRange('A1').setValue(JSON.stringify(state));
}

function appendTest_(t) {
  if (!t || !t.date) return;
  const sh = sheet_('Tests');
  const row = lastRow_(sh, 1) + 1;
  sh.getRange(row, 1, 1, 3).setValues([[toDate_(t.date), Number(t.rw), Number(t.math)]]);
  sh.getRange(row, 5).setValue(t.kind || 'Bluebook practice test');
}

function load_() {
  const ss = sheet_('Sessions'), last = lastRow_(ss, 15), logs = [];
  if (last > 1) {
    const vals = ss.getRange(2, 1, last - 1, 16).getValues();
    vals.forEach(r => {
      if (!r[14]) return;
      let answers = []; try { answers = JSON.parse(r[15] || '[]'); } catch (e) {}
      logs.push({ id: r[14], date: fmt_(r[0]), type: r[1], label: r[2], minutes: Number(r[3]) || 0, correct: Number(r[4]) || 0,
        total: Number(r[5]) || 0, fast: Number(r[7]) || 0, extra: r[8] === 'Yes', ts: isDate_(r[13]) ? r[13].getTime() : 0, answers: answers });
    });
  }
  logs.sort((a, b) => b.ts - a.ts);
  let state = null; try { state = JSON.parse(sheet_('State').getRange('A1').getValue() || 'null'); } catch (e) {}
  const ts = sheet_('Tests'), tl = lastRow_(ts, 1), tests = [];
  if (tl > 1) ts.getRange(2, 1, tl - 1, 5).getValues().forEach(r => {
    if (r[0]) tests.push({ date: fmt_(r[0]), rw: Number(r[1]), math: Number(r[2]), total: Number(r[1]) + Number(r[2]), kind: r[4] });
  });
  return { ok: true, logs: logs.slice(0, 400), state: state, tests: tests };
}

function refreshDashboard_() {
  const data = load_(), logs = data.logs, state = data.state || {};
  const tz = ss_().getSpreadsheetTimeZone();
  const day = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const dates = {}; logs.forEach(l => dates[l.date] = 1);
  let streak = 0; const c = new Date();
  if (!dates[day(c)]) c.setDate(c.getDate() - 1);
  while (dates[day(c)]) { streak++; c.setDate(c.getDate() - 1); }
  const since = new Date(); since.setDate(since.getDate() - 13); const s14 = day(since);
  const ans = logs.filter(l => l.date >= s14).reduce((a, l) => a.concat(l.answers || []), []);
  const rows = SKILLS.map(s => {
    const a = ans.filter(x => x.skill === s[0]);
    const lvl = state.levels && state.levels[s[0]] ? state.levels[s[0]].level : 1;
    return [s[1], s[2], s[3], lvl, a.length ? a.filter(x => x.correct).length / a.length : ''];
  });
  const d = sheet_('Dashboard');
  d.getRange('B10').setValue(streak);
  d.getRange(28, 1, rows.length, 5).setValues(rows);
}
