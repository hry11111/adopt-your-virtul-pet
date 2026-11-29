import { STORAGE_KEY, dayKey, normalize, readHistory, drawForDay, saveHistory } from './engine.js';
const $ = id => document.getElementById(id);
let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { records, error: storageError } = readHistory(storage);
let currentDay = dayKey(), busy = false, animationTimer = null, writeError = false;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = $('history-dialog');
function notice() {
  $('storage-warning').hidden = !storageError;
  $('storage-warning').textContent = '当前浏览器无法完整读取或保存签历。本次结果会在当前页面保留；关闭或刷新后可能丢失。请允许网站存储后再试。';
}
function dateLabel(date) { return `${date.slice(0,4)} 年 ${Number(date.slice(5,7))} 月 ${Number(date.slice(8,10))} 日`; }
function todayRecord() { return records.find(r => r.date === currentDay); }
function mergeStored() {
  const latest = readHistory(storage);
  storageError = latest.error || writeError;
  // Persisted records win over memory when another tab completed a draw.
  records = normalize([...records, ...latest.records]);
  notice();
}
function renderResult(record) {
  for (const key of ['grade','title','text','action','color','item']) $(`result-${key}`).textContent = record[key];
  $('color-dot').style.backgroundColor = record.hex;
  $('saved-note').textContent = storageError ? '这份好运已在当前页面收好' : '今日好运已收好，明天再来';
}
function render() {
  $('header-date').textContent = dateLabel(currentDay);
  $('header-date').dateTime = currentDay;
  $('card-date').textContent = `${Number(currentDay.slice(5,7))} 月 ${Number(currentDay.slice(8,10))} 日`;
  const record = todayRecord();
  $('ready-view').hidden = busy || !!record;
  $('drawing-view').hidden = !busy;
  $('result-view').hidden = busy || !record;
  $('draw').disabled = busy;
  $('replay').disabled = busy;
  $('speech').textContent = busy ? '许个愿吧，好运出发！' : record ? '收到啦，今天也要对自己好一点。' : '今天的好运，我替你保管着。';
  if (record) renderResult(record);
  notice();
}
function refreshDay() {
  const date = dayKey();
  if (date !== currentDay) {
    currentDay = date;
    clearTimeout(animationTimer);
    busy = false;
    $('scene').classList.remove('is-drawing');
  }
  mergeStored();
  render();
  if (dialog.open) renderHistory();
}
function animateDraw() {
  busy = true;
  $('scene').classList.remove('is-drawing');
  void $('scene').offsetWidth;
  $('scene').classList.add('is-drawing');
  $('result-view').classList.remove('result-reveal');
  render();
  animationTimer = setTimeout(() => {
    busy = false;
    $('scene').classList.remove('is-drawing');
    currentDay = dayKey();
    mergeStored();
    render();
    $('result-view').classList.add('result-reveal');
  }, reducedMotion.matches ? 100 : 1700);
}
async function draw() {
  if (busy) return;
  busy = true;
  $('draw').disabled = true;
  const commit = () => {
    mergeStored();
    currentDay = dayKey();
    const result = drawForDay(records, currentDay);
    records = result.records;
    if (result.created) {
      writeError = !saveHistory(storage, records);
      storageError = writeError;
    }
    animateDraw();
  };
  try {
    // A same-origin lock makes simultaneous draws in supported browsers atomic.
    if (navigator.locks) await navigator.locks.request(STORAGE_KEY, commit);
    else commit();
  } catch {
    busy = false;
    storageError = true;
    render();
  }
}
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function showDetail(record) {
  const detail = $('history-detail');
  detail.replaceChildren();
  const back = el('button','返回签历','history-back');
  back.onclick = () => { renderHistory(); $('history-list').querySelector('button')?.focus(); };
  detail.append(back, el('p',dateLabel(record.date)), el('span',record.grade,'grade'), el('h3',record.title), el('p',record.text), el('p',`今日宜：${record.action}`), el('p',`幸运色：${record.color} · 幸运物：${record.item}`));
  $('history-list').hidden = true;
  detail.hidden = false;
  back.focus();
}
function renderHistory() {
  const list = $('history-list');
  list.replaceChildren(); list.hidden = false;
  $('history-detail').hidden = true;
  if (!records.length) {
    const empty = el('div',undefined,'empty-history');
    empty.append(el('span','✧'),el('h3','第一份好运，等你来收下'),el('p','抽出的每一份小签，都会收在这里。'));
    list.append(empty); return;
  }
  for (const record of records) {
    const row = el('button',undefined,'history-row');
    const time = el('time',`${record.date.slice(5,7)} / ${record.date.slice(8,10)}`); time.dateTime = record.date;
    row.append(time,el('span',record.title,'history-title'),el('span',record.grade,'grade'));
    row.setAttribute('aria-label',`${dateLabel(record.date)}，${record.grade}，${record.title}`);
    row.onclick = () => showDetail(record);
    list.append(row);
  }
}
$('draw').addEventListener('click',draw);
$('replay').addEventListener('click',() => { refreshDay(); if (todayRecord() && !busy) animateDraw(); });
$('open-history').addEventListener('click',() => { mergeStored(); renderHistory(); dialog.showModal(); });
$('close-history').addEventListener('click',() => dialog.close());
dialog.addEventListener('click',event => { if (event.target === dialog) { const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientY < box.top) dialog.close(); } });
window.addEventListener('focus',refreshDay);
document.addEventListener('visibilitychange',() => { if (!document.hidden) refreshDay(); });
window.addEventListener('storage',event => { if (event.key === STORAGE_KEY || event.key === null) refreshDay(); });
setInterval(() => { if (dayKey() !== currentDay) refreshDay(); },1000);
render();
