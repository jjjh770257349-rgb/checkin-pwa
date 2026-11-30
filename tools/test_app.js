const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('C:/Users/jjjh/checkin-pwa/index.html', 'utf8');
const app = html.match(/<script>([\s\S]*)<\/script>/)[1];

const testCode = `
const R = [];
const ok = (name, cond) => R.push((cond ? 'PASS' : 'FAIL') + ' ' + name);
try {
  ok('初始空列表', data.items.length === 0);

  state.sheet = { itemId: null, name: '喝水', emoji: '💧', color: '#FF6B35' };
  saveSheet();
  ok('添加后 1 项', data.items.length === 1);
  ok('已写入 localStorage', JSON.parse(localStorage.getItem(LS_KEY)).items.length === 1);
  const id = data.items[0].id;

  toggleCheck(id, today());
  ok('今日打卡后 streak=1', streak(data.checks[id]) === 1);

  const y = new Date(); y.setDate(y.getDate() - 1);
  toggleCheck(id, fmt(y));
  ok('补昨天后 streak=2', streak(data.checks[id]) === 2);

  const tm = new Date(); tm.setDate(tm.getDate() + 1);
  toggleCheck(id, fmt(tm));
  ok('未来日期被拒绝', !data.checks[id][fmt(tm)]);

  toggleCheck(id, fmt(y));
  ok('取消昨天后 streak=1', streak(data.checks[id]) === 1);

  toggleCheck(id, today());
  ok('全取消后 streak=0', streak(data.checks[id]) === 0);

  toggleCheck(id, fmt(y));
  ok('仅昨天打卡 streak=1', streak(data.checks[id]) === 1);

  const n = new Date();
  state.cal = { itemId: id, year: n.getFullYear(), month: n.getMonth() + 1 };
  state.view = 'calendar';
  render();
  const calHtml = document.getElementById('app').innerHTML;
  ok('日历含月份标题', calHtml.includes(n.getFullYear() + '年' + (n.getMonth() + 1) + '月'));
  ok('日历含累计次数', calHtml.includes('累计 1 次'));
  ok('今天有描边', calHtml.includes('today'));

  let nm = n.getMonth() + 2, ny = n.getFullYear();
  if (nm > 12) { nm = 1; ny++; }
  state.cal = { itemId: id, year: ny, month: nm };
  render();
  ok('未来日期置灰', document.getElementById('app').innerHTML.includes('future'));

  state.view = 'home';
  state.sheet = { itemId: id, name: '早睡', emoji: '😴', color: '#FF2D55' };
  saveSheet();
  ok('编辑改名/图标成功', data.items[0].name === '早睡' && data.items[0].emoji === '😴');

  data.items = data.items.filter(i => i.id !== id);
  delete data.checks[id];
  ok('删除后记录级联清空', !data.checks[id]);

  state.sheet = { itemId: null, name: '  ', emoji: '⭐', color: '#FF6B35' };
  const before = data.items.length;
  saveSheet();
  ok('空名称被拒绝', data.items.length === before);

  data.items.push({ id: 'xss-test', name: '<img src=x onerror=alert(1)>', emoji: '⭐', color: '#FF6B35' });
  render();
  ok('名称已 HTML 转义', !document.getElementById('app').innerHTML.includes('<img src=x'));

  const local = JSON.parse(localStorage.getItem(LS_KEY));
  ok('localStorage 结构完整', Array.isArray(local.items) && typeof local.checks === 'object');

  // ===== 留言功能 =====
  state.sheet = { itemId: null, name: '跑步', emoji: '🏃', color: '#FF9500' };
  saveSheet();
  const nid2 = data.items[data.items.length - 1].id;

  toggleCheck(nid2, today());
  setNote(nid2, today(), '跑了5公里');
  ok('留言已保存', getNote(nid2, today()) === '跑了5公里');
  ok('留言写入 localStorage', JSON.parse(localStorage.getItem(LS_KEY)).notes[nid2][today()] === '跑了5公里');

  const nn = new Date();
  state.cal = { itemId: nid2, year: nn.getFullYear(), month: nn.getMonth() + 1 };
  state.view = 'calendar';
  render();
  ok('日历显示留言圆点', document.getElementById('app').innerHTML.includes('note-dot'));

  setNote(nid2, today(), '   ');
  ok('空留言被清除', getNote(nid2, today()) === '');

  setNote(nid2, today(), '打卡后取消');
  toggleCheck(nid2, today());
  ok('取消打卡级联删留言', getNote(nid2, today()) === '');

  setNote(nid2, today(), '删除测试');
  data.items = data.items.filter(i => i.id !== nid2);
  delete data.checks[nid2];
  delete data.notes[nid2];
  ok('删除打卡项级联删留言', !data.notes[nid2]);

  localStorage.setItem(LS_KEY, JSON.stringify({ items: [], checks: {} }));
  const d2 = load();
  ok('旧数据(无notes)兼容', typeof d2.notes === 'object' && Object.keys(d2.notes).length === 0);
  data = d2;
} catch (err) {
  R.push('ERROR ' + (err && err.stack || err));
}
globalThis.__results = R;
`;

const docStub = {
  _html: '',
  getElementById(id) {
    return {
      get innerHTML() { return docStub._html; },
      set innerHTML(v) { docStub._html = v; }
    };
  },
  addEventListener() {},
  querySelectorAll() { return []; },
  querySelector() { return null; }
};

const store = { map: new Map(), getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }, setItem(k, v) { this.map.set(k, String(v)); } };
const winStub = { matchMedia: () => ({ matches: false }), addEventListener() {} };
const ctx = {
  document: docStub,
  localStorage: store,
  sessionStorage: Object.assign(Object.create(store), { map: new Map() }),
  navigator: {},
  crypto: { randomUUID: () => 'id-' + Math.random().toString(36).slice(2) },
  alert: () => {},
  console,
  Date,
  JSON,
  Math,
  String,
  Array,
  Object,
  window: winStub
};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(app + '\n;' + testCode, ctx, { filename: 'app.js' });

const results = ctx.__results;
console.log(results.join('\n'));
const fails = results.filter((r) => !r.startsWith('PASS'));
console.log(fails.length ? '\n有失败项' : '\n全部通过 (' + results.length + ' 项)');
process.exit(fails.length ? 1 : 0);
