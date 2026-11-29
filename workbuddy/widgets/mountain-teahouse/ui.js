import { DAYS, ITEMS } from './content.js';
import { PLAYER } from './protagonist.js';

const shapes = {
  tea: '<path d="M5 10h13l-1 7c-1 6-10 6-11 0l-1-7Z"/><path d="M18 11c8-4 8 6-1 6M5 11 1 8l2 8h3M7 8h9M10 5h3M11 4v2" fill="none"/><path d="M6 9q6-6 12 0Z"/>',
  shop: '<path d="M3 12v10h19V12h-5v7h-5v-7H3ZM3 3h19l3 7q-2 5-5 0-3 5-6 0-3 5-6 0-3 5-6 0L3 3Z"/>',
  leaf: '<path d="M12 22C9 9 3 11 2 3 12 3 15 10 12 15c-1-7 4-13 12-13-1 10-5 13-11 13Z"/><path d="M12 22v-7" fill="none"/>',
  book: '<path d="M12 5C8 2 3 2 1 4v17c4-2 7-1 11 1 4-2 7-3 11-1V4c-3-2-7-2-11 1Zm0 0v17M5 7l4 1M5 11l4 1M5 15l4 1m7-8 3-1m-3 5 3-1m-3 5 3-1" fill="none"/>',
  person: '<circle cx="12" cy="6" r="5"/><path d="M2 23c0-15 20-15 20 0Z"/>',
  train: '<circle cx="12" cy="4" r="3"/><path d="m9 9-4 7-4 3q5 4 11 1 6 3 11-1l-4-3-4-7-1 6 4 3-6-1-6 1 4-3-1-6Z"/>',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 0v3m0 18v3M0 12h3m18 0h3M3 3l3 3m12 12 3 3M3 21l3-3M18 6l3-3" fill="none"/>',
  moon: '<path d="M18 2C7 2 1 12 7 20c6 7 16 3 18-4C15 22 9 10 18 2Z"/>',
  stone: '<path d="m6 2 12 1 6 10-10 10L1 17Z"/><path d="m6 2 6 11 12 0M1 17l11-4 2 10m-2-10 6-10" fill="none" stroke="#e3f5fa"/>',
  heart: '<path d="M12 23 2 13C-5 4 7-2 12 6c5-8 17-2 10 7Z"/>',
  gear: '<path d="m10 1 1 3h3l1-3 4 2-1 3 2 2 3-1 2 4-3 1v3l3 1-2 4-3-1-2 2 1 3-4 2-1-3h-3l-1 3-4-2 1-3-2-2-3 1-2-4 3-1v-3l-3-1 2-4 3 1 2-2-1-3 4-2Z"/><circle cx="12" cy="13" r="4" fill="#41604f" stroke="none"/>',
  check: '<path d="m4 12 5 5L21 4" fill="none"/>',
  rest: '<path d="M3 22h20M5 22V7l15-4v19M2 7l21-5M8 13h10m-5 0v9" fill="none"/>',
  flower: '<path d="M12 8C3-4-3 9 7 12c-12 9 1 15 5 5 9 12 16-1 5-5 12-9-1-16-5-4Z"/><circle cx="12" cy="12" r="3" fill="#d5b66b" stroke="none"/>'
};
export function artIcon(type, cls = '') {
  return `<svg class="game-icon ${cls}" viewBox="0 0 26 26" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${shapes[type] || shapes.flower}</svg>`;
}
const portrait = () => `<img class="player-portrait" src="${PLAYER.portrait}" alt="${PLAYER.portraitAlt}" width="1199" height="1312">`;
const flower = () => `<span class="ornament-flower" aria-hidden="true">${artIcon('flower')}</span>`;

function hud(s) {
  const weather = s.day === 5 ? '雨' : s.day >= 3 ? '阴' : '晴';
  return `<header class="game-hud"><a href="./" class="game-brand" aria-label="山间一盏 首页">${flower()}<strong>山间一盏</strong><span>五日山居 · 文字经营</span></a>
  <button class="day-plaque paper-frame" data-ui="goals" aria-label="第${s.day}日，${weather}，查看今日目标"><span>${artIcon(s.day === 5 ? 'moon' : 'sun')}<strong>第 ${s.day} 日 · ${weather}</strong></span><span class="day-track" aria-label="五日历程">${DAYS.map((d, i) => `<i class="${i + 1 === s.day ? 'current' : i + 1 < s.day ? 'past' : ''}" title="第${i + 1}日 · ${d.title}"></i>`).join('')}</span></button>
  <section class="hud-resources" aria-label="当前资源">${[['stone', '灵石', s.stones, 'jade'], ['train', '修为', s.cultivation, 'cream'], ['heart', '阿苓', s.affection.aling, 'pink'], ['heart', '沈砚', s.affection.shen, 'blue']].map(([symbol, label, n, cls]) => `<div class="hud-pill" aria-label="${label} ${n}">${artIcon(symbol, cls)}<span class="hud-label">${label}</span><strong>${n}</strong></div>`).join('')}<button class="settings-button" data-ui="settings" aria-label="设置与游玩指南">${artIcon('gear')}</button></section></header>`;
}

function navigation() {
  return `<nav class="hanging-nav paper-frame" aria-label="茶铺导航"><span class="nav-ring" aria-hidden="true"></span>${[['shop', 'tea', '茶铺'], ['garden', 'leaf', '灵田'], ['journal', 'book', '手记'], ['people', 'person', '人物']].map(([action, symbol, label]) => `<button data-ui="${action}" aria-label="${label}">${artIcon(symbol)}<span>${label}</span></button>`).join('')}<span class="nav-tassel" aria-hidden="true"></span></nav>`;
}

function goalList(s) {
  const tasks = [[s.actions === 0, `今日完成 2 次行动（${2 - s.actions}/2）`], [s.events.includes(s.day), '傍晚阅读故事并作出回应'], [s.phase === 'ending', s.phase === 'night' ? '故事已记下，可以主动入夜' : '主动入夜，进入下一日']];
  return `<ul class="daily-tasks">${tasks.map(([done, text]) => `<li class="${done ? 'done' : ''}"><span class="task-box" aria-label="${done ? '已完成' : '待完成'}">${done ? artIcon('check') : ''}</span><span>${text}</span></li>`).join('')}</ul>`;
}

function rightPanels(s) {
  return `<aside class="right-panels"><section class="character-card paper-frame" aria-label="主角 wb"><div class="character-overview">${portrait()}<div><h2>wb</h2><p class="role-ribbon">小灵偶 · 店主</p></div></div><p class="character-intro">山居茶铺的主人，<br>一只猫耳小灵偶。<br>静静经营着这间小店，<br>用一盏盏茶，<br>迎来山中短暂的相遇。</p><button class="detail-button" data-ui="player">查看详情</button><div class="card-mountains" aria-hidden="true"></div></section>
  <section class="objective-card paper-frame"><h2>${artIcon('flower')}今日目标</h2>${goalList(s)}<button class="repair-goal" data-ui="shop"><span>雨前修屋 <strong>${s.stones} / 16 灵石</strong></span><span class="progress"><i style="width:${Math.min(100, s.stones / 16 * 100)}%"></i></span></button></section></aside>`;
}

function dialogue(s) {
  const d = DAYS[s.day - 1];
  const isGuest = s.phase === 'dusk' && (s.day === 2 || s.day === 4);
  const speaker = isGuest ? (s.day === 2 ? '阿苓' : '沈砚') : 'wb';
  const greetings = ['唔……新的一天。', '山路上，好像有脚步声。', '茶香正好，风也正好。', '雨前的风，比昨日急了些。', '最后一壶茶，要认真地煮。'];
  let lead = greetings[s.day - 1], text = s.day === 1 ? '先来一杯暖茶，再想想今天要做些什么吧。' : d.verse;
  let link = '读今日小记';
  if (s.phase === 'dusk') { lead = isGuest ? '有些话，想和你说。' : '日头落了，坐一会儿吧。'; text = d.dusk[0]; link = '展开故事 · 作出回应'; }
  if (s.phase === 'night') { lead = '今日的故事，已经记下。'; text = d.person && s.affection[d.person] ? d.giftResult : d.result; link = '重温今日故事'; }
  return `<section class="dialogue-panel paper-frame" aria-label="${speaker} 的对白"><span class="speaker-label">${speaker}<small>✦</small></span>${flower()}<h1 id="story-heading" tabindex="-1">${lead}</h1><p>${text}</p><button class="dialogue-more" data-ui="story">${link}<span aria-hidden="true"> ···</span></button></section>`;
}

function dock(s) {
  const enabled = s.phase === 'day';
  const nightReady = s.phase === 'night';
  return `<footer class="game-dock">${dialogue(s)}<section class="action-dock" aria-label="每日行动"><div class="action-grid">${[['craft', 'tea', '制茶'], ['sell', 'shop', '营业'], ['plant', 'leaf', '灵田'], ['train', 'train', '修行']].map(([action, symbol, label]) => `<button class="action-token" data-action="${action}" aria-label="${{ craft: '茶台制茶', sell: '开门营业', plant: '打理灵田', train: '静心修行' }[action]}" ${!enabled || (action === 'plant' && s.day === 5) ? 'disabled' : ''} title="${action === 'plant' && s.day === 5 ? '今日种下的灵植来不及收获，留待雨后。' : '消耗 1 次行动'}">${artIcon(symbol)}<span>${label}</span></button>`).join('')}</div><div class="action-caption"><span>今日行动 <strong>${s.actions} / 2</strong></span><button class="text-button" data-action="rest" ${enabled ? '' : 'disabled'}>${artIcon('rest')}倚窗歇息</button></div></section>
  <div class="night-control"><button class="night-button" ${nightReady ? 'data-next' : s.phase === 'dusk' ? 'data-ui="story"' : 'disabled'} aria-label="${nightReady ? s.day === 5 ? '听雨 · 查看结局' : '入夜，迎接明天' : s.phase === 'dusk' ? '阅读并回应傍晚故事' : '入夜前需完成今日行动'}">${artIcon('moon')}<span>${nightReady ? (s.day === 5 ? '听雨' : '入夜') : s.phase === 'dusk' ? '听故事' : '入夜'}</span></button><small>${nightReady ? s.day === 5 ? '五日山居 · 收铺听雨' : '灵植将在明晨自动收获' : s.phase === 'dusk' ? '先听完来客的话，再安心入夜' : `尚有 ${s.actions} 次行动，慢慢来`}</small></div></footer>`;
}

export function renderGame(s, saveProblem, ending = '') {
  return `<main class="game-shell ${s.phase === 'ending' ? 'has-ending' : ''} ${s.phase === 'day' ? '' : 'is-evening'}"><div class="world-plane"><img class="world-background" src="./assets/courtyard.png" alt="" width="1672" height="941">${s.phase !== 'ending' ? `<button class="world-player" data-ui="player" aria-hidden="false" aria-label="认识主角 wb">${portrait()}<span>wb</span></button>` : ''}</div>${hud(s)}${s.phase === 'ending' ? `<div class="ending-overlay">${ending}</div>` : `<div class="world-controls">${navigation()}<div class="world-spacer" aria-hidden="true"></div>${rightPanels(s)}</div>${dock(s)}`}<span class="save-indicator ${saveProblem ? 'save-error' : ''}" role="status">${saveProblem ? '暂未保存 · 本局可继续' : '已自动保存'}</span></main>`;
}

export function inventoryMarkup(s) {
  return `<p class="modal-description">草木化成茶香，茶香换来山中日常。修屋将在第五日收铺时自动结算。</p><div class="shop-balance paper-inset"><span>雨前修屋</span><strong>${s.stones} / 16 灵石</strong><div class="progress"><i style="width:${Math.min(100, s.stones / 16 * 100)}%"></i></div><small>${s.repaired ? '屋檐已修好。' : s.stones >= 16 ? '修屋的钱已备好，请留到第五日。' : `还需 ${16 - s.stones} 灵石。`}</small></div><h3 class="modal-subtitle">随身竹篮</h3><div class="inventory-grid">${Object.entries(ITEMS).map(([k, item]) => `<div class="inventory-item">${artIcon('leaf')}<span>${item.herb}</span><strong>× ${s.herbs[k]}</strong></div><div class="inventory-item">${artIcon('tea')}<span>${item.tea}</span><strong>× ${s.tea[k]}</strong></div>`).join('')}</div><div class="modal-actions"><button class="button secondary" data-ui="goals">今日目标</button><button class="button primary" data-action="sell" ${s.phase !== 'day' ? 'disabled' : ''}>开门营业</button></div>`;
}

export function gardenMarkup(s) {
  return `<p class="modal-description">每粒种子 1 灵石，次日清晨自动收获 2 份原料。播种两畦也只需 1 次行动。</p><div class="garden-grid">${s.plots.map((p, i) => `<article class="garden-bed paper-inset">${artIcon('leaf')}<h3>第${i + 1}畦 · ${p ? ITEMS[p.kind].herb : '待播种'}</h3><p>${p ? '明晨自动收获原料 ×2' : s.day === 5 ? '今日来不及收获，留待雨后。' : '空闲的田地，等一粒种子。'}</p></article>`).join('')}</div><div class="modal-actions"><button class="button secondary" data-close>回到庭院</button><button class="button primary" data-action="plant" ${s.phase !== 'day' || s.day === 5 ? 'disabled' : ''}>去播种</button></div>`;
}

export function peopleMarkup(s) {
  return `<p class="modal-description">一盏茶，记住一段山间缘分。</p><div class="people-list">${[['aling', '阿苓', '采药少女', 2, '青芽茶'], ['shen', '沈砚', '过路剑修', 3, '月露茶']].map(([id, name, desc, day, tea]) => `<article class="person-card paper-inset"><span class="person-seal">${s.day >= day ? name.slice(1) : '？'}</span><div><h3>${s.day >= day ? name : '尚未相逢'}</h3><p>${desc} · 第 ${day} 日相逢</p><p>${s.day >= day ? `偏爱${tea} · 好感 ${s.affection[id]}` : '山路上，总有人循茶香而来。'}</p></div>${artIcon('heart', s.affection[id] ? 'pink' : '')}</article>`).join('')}</div><button class="button primary" data-close>回到庭院</button>`;
}

export function missionMarkup(s) {
  return `<p class="modal-description">第 ${s.day} 日 · ${DAYS[s.day - 1].title}。一天两次行动，傍晚读故事，入夜再迎接明天。</p>${goalList(s)}<div class="paper-inset mission-note"><h3>雨来之前</h3><p>第五日准备 16 灵石修屋。茶可以售卖、修行，也可以赠予来客。</p><p>当前灵石 ${s.stones} · 修为 ${s.cultivation} · 已结交 ${s.affection.aling + s.affection.shen} 位知己</p></div><button class="button primary" data-close>记下了，回到庭院</button>`;
}
