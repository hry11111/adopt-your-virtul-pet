import { PLAYER } from './protagonist.js';

export const VERSION = 1;
export const SAVE_KEY = 'mountain-teahouse.save.v1';
const kinds = ['green', 'moon'];
const clone = value => structuredClone(value);
const integer = (v, max = 10000) => Number.isInteger(v) && v >= 0 && v <= max;

export function newGame() {
  return { version: VERSION, revision: 0, day: 1, phase: 'day', actions: 2, stones: 4, herbs: { green: 1, moon: 1 }, tea: { green: 0, moon: 0 }, plots: [null, null], cultivation: 0, affection: { aling: 0, shen: 0 }, events: [], ending: null, repaired: false, stats: { sold: 0, harvested: 0, crafted: 0, gifts: 0 }, log: [{ day: 1, text: `${PLAYER.name} 带着四枚灵石，推开了旧茶铺的门。` }] };
}

export function validateState(s) {
  if (!s || s.version !== VERSION || !integer(s.revision) || !integer(s.day, 5) || s.day < 1 || !['day', 'dusk', 'night', 'ending'].includes(s.phase)) return false;
  if (!integer(s.actions, 2) || !integer(s.stones) || !integer(s.cultivation, 20) || s.cultivation % 2 !== 0) return false;
  for (const bag of [s.herbs, s.tea]) if (!bag || !kinds.every(k => integer(bag[k], 100))) return false;
  if (!s.affection || !integer(s.affection.aling, 1) || !integer(s.affection.shen, 1)) return false;
  if (!Array.isArray(s.plots) || s.plots.length !== 2 || !s.plots.every(p => p === null || (kinds.includes(p.kind) && integer(p.readyDay, 5) && p.readyDay === s.day + 1))) return false;
  if (!Array.isArray(s.events) || !s.events.every((v, i) => v === i + 1) || s.events.length !== s.day - (['night', 'ending'].includes(s.phase) ? 0 : 1)) return false;
  if ((s.phase === 'day' && s.actions === 0) || (s.phase !== 'day' && s.actions !== 0)) return false;
  if (!s.stats || !['sold', 'harvested', 'crafted', 'gifts'].every(k => integer(s.stats[k], 100))) return false;
  if (!Array.isArray(s.log) || !s.log.length || s.log.length > 100 || !s.log.every(l => integer(l.day, 5) && l.day >= 1 && l.day <= s.day && typeof l.text === 'string' && l.text.length <= 500)) return false;
  if (typeof s.repaired !== 'boolean') return false;
  if (s.phase === 'ending') {
    if (s.day !== 5 || !['home', 'shop', 'slowly'].includes(s.ending)) return false;
    if (s.repaired !== (s.ending !== 'slowly')) return false;
    if (s.ending === 'home' && !(s.cultivation >= 2 && s.affection.aling + s.affection.shen >= 1)) return false;
  } else if (s.ending !== null || s.repaired) return false;
  return true;
}

export function loadSave(storage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (raw === null) return { state: newGame(), error: null };
    const state = JSON.parse(raw);
    if (!validateState(state)) throw new Error('invalid');
    return { state, error: null };
  } catch { return { state: null, error: '存档无法读取或版本不兼容。确认后可开启新局，替换旧存档。' }; }
}

export function saveGame(storage, state) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}

function fail(state, error) { return { ok: false, state, error }; }
function addLog(s, text) { s.log.push({ day: s.day, text }); }
function countValid(q) { return q && kinds.every(k => integer(q[k], 2)) && q.green + q.moon >= 1 && q.green + q.moon <= 2; }

// Pure state transition. A modal submits the revision it opened with, so an old
// confirmation (including a double click) can never spend a second action.
export function transition(state, command) {
  if (!command || command.revision !== state.revision) return fail(state, '这一刻已经记下了，请重新选择。');
  const s = clone(state);
  const { type } = command;
  if (['plant', 'craft', 'sell', 'train', 'rest'].includes(type)) {
    if (s.phase !== 'day' || s.actions < 1) return fail(state, '今日的行动已结束，去听听傍晚的故事吧。');
    if (type === 'plant') {
      if (s.day === 5) return fail(state, '今日种下的灵植来不及在本篇收获，留待雨后吧。');
      const { seeds } = command;
      if (!Array.isArray(seeds) || seeds.length !== 2 || !seeds.every(k => k === null || kinds.includes(k))) return fail(state, '请选择要种下的灵植。');
      const count = seeds.filter(Boolean).length;
      if (!count) return fail(state, '至少选择一粒种子。');
      if (seeds.some((k, i) => k && s.plots[i])) return fail(state, '这块灵田已经种满了。');
      if (s.stones < count) return fail(state, `灵石不足，还差 ${count - s.stones} 枚。`);
      s.stones -= count;
      seeds.forEach((kind, i) => { if (kind) s.plots[i] = { kind, readyDay: s.day + 1 }; });
      addLog(s, `花费 ${count} 灵石，种下 ${count} 畦灵植，明晨可收获。`);
    }
    if (type === 'craft' || type === 'sell') {
      const q = command.quantities;
      if (!countValid(q)) return fail(state, '每次请选择 1～2 杯茶。');
      const bag = type === 'craft' ? s.herbs : s.tea;
      if (kinds.some(k => q[k] > bag[k])) return fail(state, type === 'craft' ? '原料不足，先种植并等待次日收获吧。' : '茶叶不足，先到茶台制茶吧。');
      kinds.forEach(k => { bag[k] -= q[k]; if (type === 'craft') s.tea[k] += q[k]; });
      const count = q.green + q.moon;
      if (type === 'craft') { s.stats.crafted += count; addLog(s, `煮好 ${count} 杯灵茶，茶香盈室。`); }
      else { s.stones += count * 4; s.stats.sold += count; addLog(s, `卖出 ${count} 杯灵茶，收入 ${count * 4} 灵石。`); }
    }
    if (type === 'train') {
      if (!kinds.includes(command.kind) || s.tea[command.kind] < 1) return fail(state, '修行需要一杯灵茶，先到茶台制茶吧。');
      s.tea[command.kind] -= 1;
      s.cultivation += 2;
      addLog(s, s.cultivation === 2 ? '饮茶吐纳，修为 +2。终于引气入门。' : '静坐吐纳，修为 +2，灵息愈发平和。');
    }
    if (type === 'rest') addLog(s, '倚窗歇息，听了一会儿山风。');
    s.actions -= 1;
    if (s.actions === 0) s.phase = 'dusk';
  } else if (type === 'story') {
    if (s.phase !== 'dusk' || s.events.includes(s.day)) return fail(state, '这段故事已经记下了。');
    const person = s.day === 2 ? 'aling' : s.day === 4 ? 'shen' : null;
    const kind = s.day === 2 ? 'green' : 'moon';
    if (person) {
      if (!['gift', 'talk'].includes(command.choice)) return fail(state, '请选择如何回应这位来客。');
      if (command.choice === 'gift') {
        if (s.tea[kind] < 1) return fail(state, `缺少${kind === 'green' ? '青芽茶' : '月露茶'}，也可以选择交谈。`);
        s.tea[kind] -= 1; s.affection[person] += 1; s.stats.gifts += 1;
        addLog(s, `赠给${person === 'aling' ? '阿苓一杯青芽茶' : '沈砚一杯月露茶'}，心意被记住了。`);
      } else addLog(s, `与${person === 'aling' ? '阿苓' : '沈砚'}聊了一会儿，约好下次再见。`);
    } else {
      if (command.choice !== 'continue') return fail(state, '请继续当日的故事。');
      addLog(s, ['旧茶铺的第一盏灯亮了。', '', '把吐纳的旧书放回窗边。', '', '秋雨将至，收好了今日的账本。'][s.day - 1]);
    }
    s.events.push(s.day); s.phase = 'night';
  } else if (type === 'next') {
    if (s.phase !== 'night') return fail(state, '先把今天的故事听完吧。');
    if (s.day === 5) {
      s.repaired = s.stones >= 16;
      if (s.repaired) { s.stones -= 16; addLog(s, '支付 16 灵石，补好了小店的屋顶。'); }
      else addLog(s, `修屋还差 ${16 - s.stones} 灵石，先用木盆接住秋雨。`);
      s.ending = s.repaired ? (s.cultivation >= 2 && s.affection.aling + s.affection.shen >= 1 ? 'home' : 'shop') : 'slowly';
      s.phase = 'ending';
    } else {
      s.day += 1; s.actions = 2; s.phase = 'day';
      let harvested = 0;
      s.plots.forEach((p, i) => {
        if (p && p.readyDay <= s.day) { s.herbs[p.kind] += 2; harvested += 2; s.plots[i] = null; }
      });
      if (harvested) { s.stats.harvested += harvested; addLog(s, `晨露未散，自动收获 ${harvested} 份灵植。`); }
      else addLog(s, '推窗见山，新的一天开始了。');
    }
  } else return fail(state, '未知操作。');
  s.revision += 1;
  return { ok: true, state: s, error: null };
}
