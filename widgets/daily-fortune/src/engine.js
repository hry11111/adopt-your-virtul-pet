import { FORTUNES } from './content.js';
export const STORAGE_KEY = 'wb-daily-fortune-v1';
const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });
export function dayKey(now = new Date()) {
  const parts = Object.fromEntries(formatter.formatToParts(now).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function isRecord(r) {
  return r && typeof r === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    ['id','grade','title','text','action','color','hex','item'].every(key => typeof r[key] === 'string' && r[key].length > 0 && r[key].length < 300) &&
    /^#[0-9a-f]{6}$/i.test(r.hex) && ['大吉','吉','小吉','平安'].includes(r.grade);
}
export function normalize(records) {
  if (!Array.isArray(records)) return [];
  return [...new Map(records.filter(isRecord).map(r => [r.date, r])).values()].sort((a,b) => b.date.localeCompare(a.date)).slice(0,30);
}
export function readHistory(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { records: [], error: false };
    const value = JSON.parse(raw);
    if (!Array.isArray(value) || value.some(r => !isRecord(r))) return { records: normalize(value), error: true };
    return { records: normalize(value), error: false };
  } catch { return { records: [], error: true }; }
}
export function randomIndex(length) {
  const limit = Math.floor(0x100000000 / length) * length;
  const value = new Uint32Array(1);
  do { globalThis.crypto.getRandomValues(value); } while (value[0] >= limit);
  return value[0] % length;
}
export function drawForDay(records, date, index = randomIndex) {
  const existing = records.find(r => r.date === date);
  if (existing) return { record: existing, records: normalize(records), created: false };
  const record = { ...FORTUNES[index(FORTUNES.length)], date };
  return { record, records: normalize([record,...records]), created: true };
}
export function saveHistory(storage, records) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(normalize(records))); return true; }
  catch { return false; }
}
