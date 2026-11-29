import { newGame, transition, loadSave, saveGame } from './engine.js';
import { DAYS, ITEMS, ENDINGS } from './content.js';
import { PLAYER } from './protagonist.js';
import { renderGame, inventoryMarkup, gardenMarkup, peopleMarkup, missionMarkup } from './ui.js';

const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const toast = document.querySelector('#toast');
// Even accessing window.localStorage can throw in a restricted browser.
const storage = {
  getItem: key => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value)
};
const loaded = loadSave(storage);
let state = loaded.state || newGame();
let saveProblem = false;
let toastTimer;
let operation = null;
let previousFocus = null;
const numerals = ['一', '二', '三', '四', '五'];
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paths = {
  mountain: '<path d="m2 18 7-12 5 8 3-5 5 9H2Z"/><path d="m7 9 2 3 2-3"/>',
  leaf: '<path d="M20 3C8 2 3 7 5 14s15 7 15-11Z"/><path d="M3 21 15 9m-7 7v-5m4 1h5"/>',
  cup: '<path d="M3 9h14v6a6 6 0 0 1-12 0V9Zm14 1h2a3 3 0 0 1 0 6h-2M3 22h16M7 5V2m6 3V2"/>',
  bag: '<path d="m8 3 2 5h4l2-5H8Zm2 5C3 13 1 22 12 22S21 13 14 8M9 15h6m-3-3v6"/>',
  spark: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Zm7 0v4m-2-2h4"/>',
  book: '<path d="M12 5C7 1 2 3 2 3v16s5-2 10 2c5-4 10-2 10-2V3s-5-2-10 2Zm0 0v16M5 7l4 1M5 11l4 1m7-4 3-1m-3 5 3-1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 17v2M1 12h3m17 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
  cloud: '<path d="M6 18a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 0 1 0 9H6Z"/>',
  rain: '<path d="M5 15a4 4 0 0 1 0-8 6 6 0 0 1 12-1 4.5 4.5 0 0 1 1 9M7 18l-1 3m7-3-1 3m7-3-1 3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  heart: '<path d="M12 21 3 12C-3 4 7-1 12 6c5-7 15-2 9 6l-9 9Z"/>',
  rest: '<path d="M3 19h18M5 19V8l14-4v15M3 8l18-5M8 12h8m-4 0v7"/>',
  stone: '<path d="m8 3 9 1 5 9-9 9L2 15 8 3Zm0 0 3 10 11 0M2 15l9-2 2 9m-2-9 6-9"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 1 1 4 3v3m0 3h.01"/>',
  reset: '<path d="M3 10a9 9 0 1 1 2 8M3 3v7h7"/>'
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.leaf}</svg>`;

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 4500);
}

function persist() { saveProblem = !saveGame(storage, state); }

function commit(command) {
  const result = transition(state, command);
  if (!result.ok) { notify(result.error); return false; }
  state = result.state;
  persist();
  render();
  notify(saveProblem ? '浏览器未允许保存。本次可以继续玩，关闭页面后进度可能丢失。' : state.log.at(-1).text);
  return true;
}

function playerPortrait(className = '') {
  return `<img class="player-portrait ${className}" src="${PLAYER.portrait}" alt="${PLAYER.portraitAlt}" width="1199" height="1312">`;
}

function scenePlayer() {
  return `<button class="scene-player" data-ui="player" aria-label="认识主角 ${PLAYER.name}">${playerPortrait()}<span>${PLAYER.name}<small> · ${PLAYER.role}</small></span></button>`;
}

function playerMood() {
  if (state.phase === 'ending') return state.repaired ? '新瓦落定，安心听雨。' : '明天的茶，照常煮。';
  if (state.phase !== 'day') return '炉火还暖，等一位来客。';
  if (state.day === 5) return '雨要来了，先煮最后一壶茶。';
  return state.cultivation >= 2 ? '灵息微暖，茶香正好。' : '今天也想煮一杯好茶。';
}

function extraStory() {
  if (state.day === 3 && state.phase !== 'day') return `<p class="story-aside">${state.cultivation >= 2 ? '吐纳之间，你第一次感到灵息沿着机身的灵纹缓缓流动。玉色的眼睛轻轻亮起，窗外的风声也有了清晰的来处。' : '你试着静下心听风，暂时只听见水在壶中沸腾。书上说，一杯灵茶能帮助初学者入定。'}</p>`;
  if (state.day === 4) return `<p class="story-aside">${state.affection.aling ? '阿苓带回一片金色的叶子：“路不好走，不过我没怕。这个，送给你。”你把它夹进了手记。' : '阿苓隔着篱笆朝你挥手：“今日采到了好药！靠窗的位置，下回再坐。”'}</p>`;
  if (state.day === 5 && state.affection.shen) return '<p class="story-aside">门下压着沈砚的信：“已启程。故乡的新茶长好时，再来叨扰。”字迹利落，末尾画着一枝梅。</p>';
  return '';
}

function narrative() {
  const d = DAYS[state.day - 1];
  const day = state.phase === 'day';
  const title = day ? (state.day === 1 ? '一间旧铺，等你点起炉火' : '推窗见山，又是新的一天') : state.phase === 'dusk' ? (state.day === 2 ? '来客 · 阿苓' : state.day === 4 ? '来客 · 沈砚' : '日暮 · 山间小记') : '把今日，收进一页手记';
  let body;
  if (day || state.phase === 'dusk') body = (day ? d.morning : d.dusk).map(p => `<p>${p}</p>`).join('') + extraStory();
  else body = `<p>${d.person && state.affection[d.person] ? d.giftResult : d.result}</p>`;
  let footer = '';
  if (state.phase === 'dusk') {
    footer = d.gift ? `<div class="story-choices"><button class="choice primary" data-story="gift" ${state.tea[d.gift] < 1 ? 'disabled' : ''}>${icon('cup')}<span>${d.giftLabel}<small>${state.tea[d.gift] < 1 ? '缺少' : '消耗'}${ITEMS[d.gift].tea} ×1 · 好感 +1</small></span></button><button class="choice" data-story="talk"><span>${d.otherLabel}<small>不消耗资源 · 继续交谈</small></span></button></div>` : '<button class="button primary" data-story="continue">记下此刻</button>';
  }
  if (state.phase === 'night') footer = `<button class="button primary" data-next>${icon(state.day === 5 ? 'rain' : 'moon')}${state.day === 5 ? '听雨 · 查看结局' : '入夜，迎接明天'}</button><span class="next-note">${state.day === 5 ? '修屋需要 16 灵石，结算时自动支付' : '灵植将在次日清晨自动收获'}</span>`;
  return `<section class="narrative" aria-labelledby="reader-heading"><div class="section-label">${icon(day ? 'book' : 'moon')}<span>${day ? `${PLAYER.name} 的山居小记` : '傍晚故事'}</span><span class="phase-tag">${day ? '尚有闲时' : state.phase === 'dusk' ? '请作出选择' : '今日已记下'}</span></div><h2 id="reader-heading" tabindex="-1">${title}</h2><div class="story-text">${body}</div>${footer ? `<div class="story-footer">${footer}</div>` : ''}</section>`;
}

function endPage() {
  const ending = ENDINGS[state.ending];
  return `<main class="ending-page"><div class="ending-art"><img src="./assets/courtyard.png" alt="秋雨前，青岚山中的茶铺与灵田" width="1200" height="600"><div><span class="eyebrow">${PLAYER.name} 的五日山居 · 终章</span><h1>${ending.title}</h1><p>${ending.subtitle}</p></div>${scenePlayer()}</div><section class="ending-content"><span class="seal">${state.repaired ? '安居' : '待续'}</span><p class="ending-story">${ending.text}</p><div class="ending-letters">${state.affection.aling ? '<p><strong>阿苓的金叶</strong> “wb，靠窗的位置，往后也要替我留着呀。”</p>' : ''}${state.affection.shen ? '<p><strong>沈砚的来信</strong> “wb，待故乡新茶长好，再与你对坐一盏。”</p>' : ''}</div><div class="ending-stats"><div><strong>${state.stats.sold}</strong><span>杯茶售出</span></div><div><strong>${state.stats.harvested}</strong><span>份灵植收获</span></div><div><strong>${state.cultivation}</strong><span>点修为</span></div><div><strong>${state.affection.aling + state.affection.shen}</strong><span>份心意相通</span></div></div><div class="ending-checklist"><p>${icon(state.repaired ? 'check' : 'rain')}修补屋檐：${state.repaired ? '已支付 16 灵石' : `还差 ${16 - state.stones} 灵石`}</p><p>${icon(state.cultivation >= 2 ? 'check' : 'spark')}引气入门：${state.cultivation >= 2 ? '已达成' : '修行一次即可达成'}</p><p>${icon(state.stats.gifts ? 'check' : 'heart')}结识知己：${state.stats.gifts ? '有人记住了这一盏茶' : '试试把对应的灵茶赠给来客'}</p></div><div class="ending-buttons"><button class="button primary" data-ui="restart">${icon('reset')}再过一次山中日子</button><button class="button secondary" data-ui="journal">${icon('book')}翻阅五日手记</button></div><p class="ending-caption">此篇暂落。山很长，日子也是。</p></section></main>`;
}

function render() {
  app.innerHTML = renderGame(state, saveProblem, state.phase === 'ending' ? endPage() : '');
}

function showDialog(title, content, size = '') {
  previousFocus = document.activeElement;
  modal.className = size;
  modal.innerHTML = `<div class="modal-heading"><h2 id="modal-title">${title}</h2><button class="icon-button" data-close aria-label="关闭">${icon('close')}</button></div>${content}`;
  if (!modal.open) modal.showModal();
}

function closeDialog() {
  const type = operation?.type;
  modal.close(); operation = null;
  if (previousFocus?.isConnected) previousFocus.focus();
  else if (type && state.phase === 'day') document.querySelector(`[data-action="${type}"]`)?.focus({ preventScroll: true });
  else document.querySelector('#story-heading')?.focus({ preventScroll: true });
}

function openOperation(type) {
  operation = { type, revision: state.revision, quantities: { green: 0, moon: 0 }, seeds: [null, null], kind: state.tea.green ? 'green' : 'moon' };
  const titles = { plant: '打理灵田', craft: '在茶台，煮一盏清茶', sell: '开门营业，以茶会客', train: '静心修行，感受灵息', rest: '倚窗歇息' };
  let body = '';
  if (type === 'plant') {
    body = '<p class="modal-description">每粒种子 1 灵石。次日清晨自动收获 2 份原料，一次行动可种两畦。</p>' + state.plots.map((p, i) => `<fieldset class="seed-field"><legend>第${numerals[i]}畦 ${p ? '· 已种植' : '· 待播种'}</legend>${p ? `<p>${ITEMS[p.kind].herb} · 明晨收获</p>` : `<div class="seed-options">${[[null, '留空'], ['green', '青芽草'], ['moon', '月露花']].map(([value, name]) => `<label><input type="radio" name="plot-${i}" data-plot="${i}" value="${value || ''}" ${value === null ? 'checked' : ''}><span>${name}</span></label>`).join('')}</div>`}</fieldset>`).join('');
  } else if (type === 'craft' || type === 'sell') {
    const bag = type === 'craft' ? state.herbs : state.tea;
    body = `<p class="modal-description">${type === 'craft' ? '每份灵植制成一杯对应的茶。可混合制作，一次最多 2 杯。' : '每杯茶售价 4 灵石。可混合出售，一次最多 2 杯。赠茶与修行也需要留茶。'}</p>` + Object.entries(ITEMS).map(([k, item]) => `<div class="quantity-row"><span class="item-icon ${k}">${icon('cup')}</span><div><strong>${item.tea}</strong><small>${type === 'craft' ? `${item.herb}剩余 ${bag[k]} 份` : `库存 ${bag[k]} 杯 · 每杯 4 灵石`}</small></div><div class="stepper"><button data-step="-1" data-kind="${k}" aria-label="减少${item.tea}数量">−</button><output id="qty-${k}" aria-label="${item.tea}数量">0</output><button data-step="1" data-kind="${k}" aria-label="增加${item.tea}数量">＋</button></div></div>`).join('');
  } else if (type === 'train') {
    body = '<p class="modal-description">消耗 1 杯灵茶，修为 +2。修为达到 2 即可引气入门，两种茶效果相同。</p><fieldset class="training-options"><legend>选择一杯茶</legend>' + Object.entries(ITEMS).map(([k, item]) => `<label class="training-option"><input type="radio" name="training" value="${k}" ${operation.kind === k ? 'checked' : ''} ${state.tea[k] < 1 ? 'disabled' : ''}><span>${item.tea}<small>现有 ${state.tea[k]} 杯</small></span></label>`).join('') + '</fieldset>';
  } else body = '<p class="modal-description">把手头的事放一放，听一会儿山风。消耗 1 次行动，不改变其他资源。</p><blockquote>水沸了又静，云来了又去。<br>有时，无事也是好事。</blockquote>';
  showDialog(titles[type], `${body}<div class="operation-summary" id="operation-summary" role="status"></div><div class="modal-actions"><span>消耗 1 次行动 · 剩余 ${state.actions} 次</span><button class="button primary" id="confirm-action">确认${{ plant: '种植', craft: '制茶', sell: '营业', train: '修行', rest: '歇息' }[type]}</button></div>`);
  updateOperation();
}

function updateOperation() {
  if (!operation) return;
  const { type, quantities: q, seeds } = operation;
  const count = q.green + q.moon;
  let message = '', valid = true;
  if (type === 'plant') {
    const cost = seeds.filter(Boolean).length;
    valid = cost > 0 && cost <= state.stones && state.day < 5;
    message = !cost ? '选择要种下的灵植；也可以只种一畦。' : cost > state.stones ? `灵石不足，还差 ${cost - state.stones} 枚。` : `花费 ${cost} 灵石 · 明晨收获 ${cost * 2} 份灵植`;
  } else if (type === 'craft' || type === 'sell') {
    const bag = type === 'craft' ? state.herbs : state.tea;
    valid = count > 0 && count <= 2 && Object.keys(q).every(k => q[k] <= bag[k]);
    message = bag.green + bag.moon === 0 ? (type === 'craft' ? '没有灵植原料。先种植，次日便可自动收获。' : '没有可售的茶。先到茶台制茶吧。') : !count ? '请选择 1～2 杯茶。' : count > 2 ? '一次最多 2 杯，请减少一些。' : type === 'craft' ? `消耗 ${count} 份原料 · 制成 ${count} 杯茶` : `售出 ${count} 杯茶 · 收入 ${count * 4} 灵石`;
    Object.keys(q).forEach(k => {
      document.querySelector(`#qty-${k}`).textContent = q[k];
      modal.querySelector(`[data-step="-1"][data-kind="${k}"]`).disabled = q[k] === 0;
      modal.querySelector(`[data-step="1"][data-kind="${k}"]`).disabled = q[k] >= Math.min(bag[k], 2) || count >= 2;
    });
  } else if (type === 'train') {
    valid = state.tea[operation.kind] >= 1;
    message = valid ? `饮用${ITEMS[operation.kind].tea} ×1 · 修为 +2${state.cultivation === 0 ? ' · 引气入门' : ''}` : '修行需要 1 杯灵茶，先去茶台制茶吧。';
  } else message = '歇一会儿，也是山居的一部分。';
  document.querySelector('#operation-summary').textContent = message;
  document.querySelector('#confirm-action').disabled = !valid;
}

function guide() {
  showDialog('一份山居指南', `<p class="modal-description">五日里，不急着成仙。经营自己的小茶铺，在第一场秋雨之前，为它补好屋顶。</p><div class="guide-grid"><div>${icon('sun')}<h3>每日两次行动</h3><p>种植、制茶、营业、修行或歇息。行动结束后读傍晚故事，再点击入夜。</p></div><div>${icon('leaf')}<h3>种下明天的原料</h3><p>两畦灵田，每粒种子 1 灵石。次日自动收获，每畦产出 2 份原料。</p></div><div>${icon('cup')}<h3>一杯茶，三种用处</h3><p>一份原料制一杯茶。卖茶每杯赚 4 灵石；修行消耗一杯，修为 +2；赠茶结交来客。</p></div><div>${icon('rain')}<h3>雨前修一方屋檐</h3><p>第五日结算时自动支付 16 灵石修屋。钱不够也能看完故事，明日再修也不迟。</p></div></div><div class="guide-note"><strong>给初来山中的你</strong><p>第一天可以先制两杯茶，再种两畦灵植。第二天会收获四份原料。阿苓偏爱青芽茶，沈砚偏爱月露茶，记得为喜欢的人留一杯。</p><p>进度在每次行动后自动保存在当前浏览器。无需联网、无需等待现实时间。清除浏览器数据会清除存档。</p></div><button class="button primary" data-close>回到茶铺</button>`, 'wide-dialog');
}

function player() {
  showDialog(`认识 ${PLAYER.name}`, `<div class="character-sheet">${playerPortrait()}<div><span class="character-species">${PLAYER.species} · ${PLAYER.role}</span><p>${PLAYER.bio}</p><blockquote>“${PLAYER.motto}”</blockquote><p class="character-current">此刻 · ${playerMood()}</p></div></div><button class="button primary" data-close>和 ${PLAYER.name} 一起回茶铺</button>`, 'wide-dialog');
}

function journal() {
  showDialog(`${PLAYER.name} 的山间手记`, `<p class="modal-description">有些日子很轻，记下来，就有了分量。</p><div class="journal-list">${Array.from({ length: state.day }, (_, i) => `<section><h3>第${numerals[i]}日 · ${DAYS[i].title}</h3>${state.log.filter(l => l.day === i + 1).map(l => `<p>${escape(l.text)}</p>`).join('')}</section>`).join('')}</div><button class="button primary" data-close>收好手记</button>`, 'wide-dialog');
}

function shop() { operation = null; showDialog('茶铺 · 随身竹篮', inventoryMarkup(state), 'wide-dialog'); }
function garden() { operation = null; showDialog('门前灵田', gardenMarkup(state), 'wide-dialog'); }
function people() { operation = null; showDialog('山中来客', peopleMarkup(state), 'wide-dialog'); }
function goals() { operation = null; showDialog('今日目标', missionMarkup(state), 'wide-dialog'); }
function story() { operation = null; showDialog(state.phase === 'day' ? '今日小记' : '傍晚故事', narrative(), 'wide-dialog'); }
function settings() {
  operation = null;
  showDialog('山居设置', `<div class="settings-grid"><button class="button secondary" data-ui="guide">游玩指南</button><button class="button secondary" data-ui="goals">今日目标</button><button class="button secondary" data-ui="journal">山间手记</button><button class="button secondary" data-ui="restart">重新开始</button></div><p class="settings-note">${saveProblem ? '浏览器暂未允许保存，关闭页面可能丢失进度。' : '每次行动后自动保存在当前浏览器。'}<br>无需联网，也不必等待现实时间。清除浏览器数据会清除存档。</p>`);
}

function restart() {
  showDialog('重新过一次山中日子？', '<p class="modal-description">将从第一日重新开始，替换这一次的存档和手记。</p><div class="modal-actions"><button class="button secondary" data-close>留在此刻</button><button class="button primary" data-reset>开启新局</button></div>');
}

app.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  if (button.dataset.ui) ({ guide, journal, restart, player, shop, garden, people, goals, story, settings }[button.dataset.ui])?.();
  if (button.dataset.action) openOperation(button.dataset.action);
  if (button.dataset.story) {
    if (commit({ type: 'story', choice: button.dataset.story, revision: state.revision })) document.querySelector('#story-heading')?.focus({ preventScroll: true });
  }
  if (button.hasAttribute('data-next')) {
    commit({ type: 'next', revision: state.revision });
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
});

modal.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  if (button.dataset.ui) { ({ guide, journal, restart, player, shop, garden, people, goals, story, settings }[button.dataset.ui])?.(); return; }
  if (button.dataset.action) { openOperation(button.dataset.action); return; }
  if (button.dataset.story) {
    if (commit({ type: 'story', choice: button.dataset.story, revision: state.revision })) closeDialog();
    return;
  }
  if (button.hasAttribute('data-next')) {
    if (commit({ type: 'next', revision: state.revision })) closeDialog();
    return;
  }
  if (button.hasAttribute('data-close')) closeDialog();
  if (button.hasAttribute('data-reset')) {
    state = newGame(); persist(); closeDialog(); render(); notify(saveProblem ? '已开启新局，浏览器未允许保存。' : '新的一日，山风正好。');
  }
  if (button.dataset.step && operation) {
    const k = button.dataset.kind;
    operation.quantities[k] += Number(button.dataset.step); updateOperation();
  }
  if (button.id === 'confirm-action' && operation) {
    const command = structuredClone(operation);
    if (commit(command)) closeDialog();
  }
});

modal.addEventListener('change', event => {
  if (!operation) return;
  if (event.target.dataset.plot !== undefined) operation.seeds[Number(event.target.dataset.plot)] = event.target.value || null;
  if (event.target.name === 'training') operation.kind = event.target.value;
  updateOperation();
});
modal.addEventListener('cancel', event => {
  if (loaded.error && !loaded.state && !state.revision && modal.dataset.recovery === 'true') event.preventDefault();
});
modal.addEventListener('close', () => { operation = null; modal.dataset.recovery = 'false'; });

if (!loaded.error) persist();
render();
if (loaded.error) {
  showDialog('先整理一下旧手记', `<p class="modal-description">${loaded.error}</p><div class="modal-actions"><button class="button primary" data-reset>确认开启新局</button></div>`);
  modal.querySelector('[data-close]').remove();
  modal.dataset.recovery = 'true';
}
