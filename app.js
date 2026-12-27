'use strict';

/* ───── ثوابت ───── */
const PREGNANCY_DAYS = 150;
const BACKUP_EVERY_DAYS = 7;
const BREEDS = ['عارضي', 'شامي', 'حبسي', 'نجدي', 'حجازي', 'تهامي', 'جبلي', 'نوبي', 'بور', 'سانين', 'بلدي', 'هجين'];
const SOURCES = { born: 'مولود عندي', bought: 'شراء', gift: 'هدية' };
// لون بطاقة الرقم، والأبيض هو الافتراضي. الكلمات بدون همزات (انظر norm)
const BASE_COLORS = ['white', 'blue'];
const COLORS = {
  yellow: ['أصفر', 'اصفر', 'صفراء', 'صفرا'], blue: ['أزرق', 'ازرق', 'زرقاء', 'زرقا'], red: ['أحمر', 'احمر', 'حمراء', 'حمرا'],
  green: ['أخضر', 'اخضر', 'خضراء', 'خضرا'], orange: ['برتقالي', 'برتقالي', 'برتقالية'], white: ['أبيض', 'ابيض', 'بيضاء', 'بيضا'],
  pink: ['وردي', 'وردي', 'وردية', 'زهري'], purple: ['بنفسجي', 'بنفسجي', 'بنفسجية', 'موف'], black: ['أسود', 'اسود', 'سوداء', 'سودا'],
  brown: ['بني', 'بني', 'بنية'], gray: ['رمادي', 'رمادي', 'رمادية', 'رصاصي'], sky: ['سماوي', 'سماوي', 'سماوية'],
};
// f: الحقول الظاهرة لكل نوع. exit: يخرج الرأس من القطيع.
const TYPES = {
  vaccine: { t: 'تحصين', f: ['title', 'cost', 'due'], title: 'اسم التحصين', due: 'موعد الجرعة القادمة', bulk: 1 },
  treat: { t: 'علاج', f: ['title', 'cost', 'due'], title: 'المرض أو الدواء', due: 'موعد المتابعة', bulk: 1 },
  mating: { t: 'تلقيح', f: ['sire', 'due'], due: 'الولادة المتوقعة', female: 1, bulk: 1 },
  preg: { t: 'فحص حمل', f: ['result', 'fetus', 'due'], due: 'الولادة المتوقعة', female: 1, bulk: 1 },
  birth: { t: 'ولادة', f: ['count'], female: 1 },
  abort: { t: 'إجهاض', f: [], female: 1 },
  weight: { t: 'وزن', f: ['value'], value: 'الوزن', unit: 'كجم' },
  milk: { t: 'حليب', f: ['value'], value: 'كمية الحليب', unit: 'لتر', female: 1 },
  note: { t: 'ملاحظة', f: ['title', 'due'], title: 'العنوان', due: 'تذكير بتاريخ', bulk: 1 },
  sale: { t: 'بيع', f: ['price', 'title'], title: 'المشتري', exit: 'مباع' },
  death: { t: 'نفوق', f: ['title'], title: 'السبب', exit: 'نافق' },
  slaughter: { t: 'ذبح', f: ['title'], title: 'المناسبة', exit: 'مذبوح' },
  lost: { t: 'فقدان', f: [], exit: 'مفقود' },
};

/* ───── أدوات ───── */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const greg = new Intl.DateTimeFormat('ar-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
const hijri = new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
const fmt = s => s ? greg.format(toDate(s)) : '';
const fmtBoth = s => s ? `${fmt(s)} · ${hijri.format(toDate(s))}` : '';
const money = n => `${n.toLocaleString('en-US')} ريال`;
// ٠-٩ و ۰-۹ إلى 0-9
const latin = v => String(v ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0);
const norm = v => latin(v).replace(/[أإآ]/g, 'ا').toLowerCase();
const colorOf = g => Object.hasOwn(COLORS, g.tagColor ?? '') ? g.tagColor : 'white';
const tagText = g => g.tag ? `${g.tag} ${COLORS[colorOf(g)][0]}` : '';
// «45 ازرق» ← الرقم 45 واللون blue
function splitTag(text) {
  let color = '';
  const rest = latin(text).trim().split(/\s+/).filter(w => {
    const k = Object.keys(COLORS).find(c => COLORS[c].slice(1).includes(norm(w).replace(/^ال/, '')));
    if (k) color = k;
    return !k && w !== 'لون' && w !== 'اللون';
  });
  return color ? { tag: rest.join(' '), color } : { tag: latin(text).trim(), color };
}
const latinTag = g => g.tag ? { ...g, tag: latin(g.tag) } : g;
// يقبل الأرقام العربية والفاصلة العربية. يعيد null للفارغ و NaN لغير الصالح.
const num = v => {
  const s = latin(v).trim()
    .replace(/[٬\s]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(/[٫,،]/g, '.');
  return s === '' ? null : /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
};
const plural = (n, one, two, few, many) => {
  if (n === 1) return one;
  if (n === 2) return two;
  const r = n % 100;
  return `${n} ${r >= 3 && r <= 10 ? few : many}`;
};
const pDays = n => plural(n, 'يوم', 'يومين', 'أيام', 'يومًا');
const pFetus = n => plural(n, 'جنين واحد', 'جنينان', 'أجنة', 'جنينًا');
const pHeads = n => plural(n, 'رأس واحد', 'رأسان', 'رؤوس', 'رأسًا');
function age(from, to = today()) {
  if (!from || from > to) return '';
  const a = toDate(from), b = toDate(to);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (b.getDate() < a.getDate()) m--;
  if (m < 1) { const d = daysBetween(from, to); return d ? pDays(d) : 'مولود اليوم'; }
  const y = Math.floor(m / 12), r = m % 12;
  return [y && plural(y, 'سنة', 'سنتان', 'سنوات', 'سنة'), r && plural(r, 'شهر', 'شهران', 'أشهر', 'شهرًا')].filter(Boolean).join(' و');
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}

/* ───── التخزين (IndexedDB على الجهاز) ───── */
let db;
const goats = new Map(), events = new Map();
const mem = { goats, events };
const openDB = () => new Promise((ok, no) => {
  const r = indexedDB.open('goatshistory', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('goats', { keyPath: 'id' }); r.result.createObjectStore('events', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const readAll = s => new Promise((ok, no) => {
  const r = db.transaction(s).objectStore(s).getAll();
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
// ops: [المخزن, 'put'|'delete', القيمة أو المعرّف] تنفذ كلها أو لا شيء، ثم تحدّث الذاكرة
function commit(ops) {
  return new Promise((ok, no) => {
    const tx = db.transaction(['goats', 'events'], 'readwrite');
    for (const [s, op, v] of ops) tx.objectStore(s)[op](v);
    tx.oncomplete = () => {
      for (const [s, op, v] of ops) op === 'put' ? mem[s].set(v.id, v) : mem[s].delete(v);
      ok();
    };
    tx.onerror = tx.onabort = () => no(tx.error);
  });
}
const stamp = o => ({ ...o, updatedAt: Date.now() });

/* ───── استعلامات ───── */
const byDateDesc = (a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0);
const eventsOf = id => [...events.values()].filter(e => e.goat === id).sort(byDateDesc);
const exitOf = id => eventsOf(id).find(e => TYPES[e.type].exit);
const kidsOf = id => [...goats.values()].filter(g => g.mother === id || g.father === id)
  .sort((a, b) => (b.birth || '').localeCompare(a.birth || ''));
const active = () => { const out = new Set([...events.values()].filter(e => TYPES[e.type].exit).map(e => e.goat)); return [...goats.values()].filter(g => !out.has(g.id)); };
function label(g, depth = 0) {
  if (!g) return 'غير معروف';
  if (g.name) return g.name;
  if (g.tag) return `رقم ${tagText(g)}`;
  const m = goats.get(g.mother);
  return m && depth < 5 ? `${g.sex === 'f' ? 'بنت' : 'ابن'} ${label(m, depth + 1)}` : 'بدون اسم';
}
const byLabel = (a, b) => label(a).localeCompare(label(b), 'ar', { numeric: true });
function descendants(id, seen = new Set()) {
  for (const k of kidsOf(id)) if (!seen.has(k.id)) { seen.add(k.id); descendants(k.id, seen); }
  return seen;
}
// حالة الحمل للأنثى: تُعد حاملًا بعد التلقيح أو الفحص الإيجابي، حتى ولادة أو إجهاض أو فحص سلبي
function pregnancy(evs) {
  const p = { yes: false, confirmed: false, due: null, fetus: null };
  for (const e of evs) {
    if (e.type === 'birth' || e.type === 'abort' || (e.type === 'preg' && e.result === 'no')) break;
    if (e.type !== 'mating' && e.type !== 'preg') continue;
    p.yes = true;
    if (e.due && !p.due) p.due = e;
    if (e.type === 'mating') break;
    p.confirmed = true;
    p.fetus ??= e.fetus ?? null;
  }
  return p;
}
const isBirthDue = e => e.type === 'mating' || e.type === 'preg';
// yes أو no، أو فارغ للذكور ومن خرج من القطيع
const pregState = g => g.sex !== 'f' || exitOf(g.id) ? '' : pregnancy(eventsOf(g.id)).yes ? 'yes' : 'no';
const PREG = { yes: 'حامل', no: 'غير حامل' };
function dues() {
  const list = [];
  for (const g of active()) {
    const evs = eventsOf(g.id);
    const birthDue = pregnancy(evs).due;
    for (const e of evs) {
      if (!e.due || e.done) continue;
      if (isBirthDue(e) && e !== birthDue) continue;
      list.push({ g, e, left: daysBetween(today(), e.due) });
    }
  }
  return list.sort((a, b) => a.left - b.left);
}

/* ───── أجزاء العرض ───── */
const pic = g => g?.photo ? `<img class="pic" src="${esc(g.photo)}" alt="">` : `<span class="pic" aria-hidden="true">${esc([...label(g).replace(/^رقم /, '')][0])}</span>`;
function goatRow(g) {
  const exit = exitOf(g.id);
  const info = [g.sex === 'f' ? 'أنثى' : 'ذكر', exit ? TYPES[exit.type].exit : age(g.birth), g.breed].filter(Boolean).join(' · ');
  return `<li><a class="goat" href="#/goat/${encodeURIComponent(g.id)}">${pic(g)}<span class="grow"><span class="name">${esc(label(g))}</span><br><span class="soft small">${esc(info)}</span></span>${g.tag ? `<span class="tag c-${colorOf(g)}">${esc(g.tag)}</span>` : ''}</a></li>`;
}
// نقطة الحالة: خضراء حي، حمراء نافق أو مذبوح، رمادية مباع أو مفقود
function stateOf(g) {
  const exit = exitOf(g.id);
  return !exit ? ['alive', 'حي'] : [exit.type === 'death' || exit.type === 'slaughter' ? 'dead' : 'away', TYPES[exit.type].exit];
}
// الرئيسية تعرض الأرقام فقط، ومن لا رقم له يظهر اسمه
const byTag = (a, b) => !a.tag - !b.tag || (a.tag || label(a)).localeCompare(b.tag || label(b), 'ar', { numeric: true });
const numText = g => {
  const [state, word] = stateOf(g), preg = pregState(g);
  const fetus = preg === 'yes' && pregnancy(eventsOf(g.id)).fetus;
  const name = [g.tag && `رقم ${tagText(g)}`, g.name || (!g.tag && label(g)), word, PREG[preg], fetus && pFetus(fetus)].filter(Boolean).join('، ');
  return `class="num ${g.tag ? `c-${colorOf(g)}` : 'noname'} ${state}${preg && ` preg-${preg}`}"${fetus ? ` data-fetus="${Number(fetus)}"` : ''} aria-label="${esc(name)}"`;
};
const numLink = g => `<a ${numText(g)} href="#/goat/${encodeURIComponent(g.id)}">${esc(g.tag || label(g))}</a>`;
const numButton = g => `<button type="button" ${numText(g)} data-act="add-event" data-id="${esc(g.id)}">${esc(g.tag || label(g))}</button>`;
const leftText = n => n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n > 0 ? `بعد ${pDays(n)}` : `متأخر ${pDays(-n)}`;
const dueTitle = e => isBirthDue(e) ? 'ولادة متوقعة' : [TYPES[e.type].t, e.title].filter(Boolean).join(': ');
const link = g => g ? `<a href="#/goat/${encodeURIComponent(g.id)}">${esc(label(g))}</a>` : '';

/* ───── الصفحات ───── */
let query = '', group = '', tint = '';
const GROUPS = { active: 'الموجود', f: 'إناث', m: 'ذكور', preg: 'حامل', young: 'أقل من 6 أشهر', gone: 'خرج من القطيع' };
function groupList(k) {
  const act = active();
  if (k === 'gone') { const s = new Set(act); return [...goats.values()].filter(g => !s.has(g)); }
  if (k === 'young') { const d = new Date(); d.setMonth(d.getMonth() - 6); return act.filter(g => g.birth && g.birth > iso(d)); }
  if (k === 'preg') return act.filter(g => pregState(g) === 'yes');
  return k === 'active' ? act : act.filter(g => g.sex === k);
}
// الألوان المستخدمة: الأبيض والأزرق أولًا ثم الباقي
const usedColors = list => [...new Set([...BASE_COLORS, ...Object.keys(COLORS)])].filter(k => list.some(g => g.tag && colorOf(g) === k));
// مرتبة حسب اللون ثم الرقم، ومن لا رقم له في الآخر
function numGrid(list, item = numLink) {
  if (!list.length) return '<p class="soft">لا توجد نتائج هنا</p>';
  const parts = [...usedColors(list).map(k => list.filter(g => g.tag && colorOf(g) === k)), list.filter(g => !g.tag)].filter(l => l.length);
  return parts.map(l => `<div class="nums">${l.sort(byTag).map(item).join('')}</div>`).join('');
}
function herdRows() {
  const words = norm(query).split(/\s+/).filter(Boolean);
  const digits = words.length === 1 && /^\d+$/.test(words[0]);
  const list = [...goats.values()].filter(g => {
    if (tint && !(g.tag && colorOf(g) === tint)) return false;
    // «4» تعرض 4 و45 ولا تعرض 14
    if (digits) return norm(g.tag).split(/\s+/).some(w => w.startsWith(words[0]));
    const text = norm([label(g), g.tag, g.tag && COLORS[colorOf(g)][0], g.breed, g.color].join(' '));
    return words.every(w => text.includes(w));
  });
  const count = k => list.filter(g => stateOf(g)[0] === k).length;
  const key = [['alive', 'حي'], ['dead', 'ميت'], ['away', 'مباع أو مفقود']].filter(([k]) => k !== 'away' || count(k));
  return `<p class="key"><b>العدد ${list.length}</b>${key.map(([k, t]) => `<span class="${k}">${t} ${count(k)}</span>`).join('')}</p>
  <p class="key preg">${['yes', 'no'].map(k => `<b class="preg-${k}">${PREG[k]} ${list.filter(g => pregState(g) === k).length}</b>`).join('')}</p>${numGrid(list)}`;
}
const lastBackup = () => Number(localStorage.getItem('goatshistory.backup')) || 0;
// يبدأ الأسبوع الأول من تسجيل أول رأس
function backupDue() {
  if (!goats.size) return false;
  const from = lastBackup() || Math.min(...[...goats.values()].map(g => g.createdAt || 0));
  return daysBetween(iso(new Date(from)), today()) >= BACKUP_EVERY_DAYS;
}
function herdPage() {
  if (!goats.size) return `<div class="head"><h1>القطيع</h1></div><div class="empty"><img src="icons/icon.svg" alt=""><p>أضف أول رأس، ثم سجّل ولاداته وتحصيناته وعلاجه.</p><button class="main" data-act="add-goat">إضافة رأس</button><p class="soft small" style="margin:16px 0 0">عندك نسخة محفوظة؟ <a href="#/backup" style="color:var(--main)">استعدها من هنا</a></p></div>`;
  const colors = usedColors([...goats.values()]);
  if (colors.length < 2 || !colors.includes(tint)) tint = '';
  return `<div class="head"><h1>القطيع</h1></div>
  <div class="row" style="margin-bottom:14px">${active().length ? '<button class="main" data-act="pick-event">تسجيل حدث</button>' : ''}<button data-act="add-goat">إضافة رأس</button></div>
  ${backupDue() ? '<div class="note"><p>حان موعد النسخة الأسبوعية.</p><div class="row"><button class="main" data-act="export">إرسال النسخة إلى واتساب</button></div></div>' : ''}
  <div class="find"><input type="search" id="q" inputmode="numeric" placeholder="الرقم" aria-label="بحث بالرقم" autocomplete="off" value="${esc(query)}">
  ${colors.length > 1 ? `<div class="tints" role="group" aria-label="لون الرقم"><button data-act="tint" data-k="" aria-pressed="${!tint}">الكل</button>${colors.map(k => `<button class="c-${k}" data-act="tint" data-k="${k}" aria-pressed="${k === tint}">${COLORS[k][0]}</button>`).join('')}</div>` : ''}</div>
  <div id="rows" style="margin-top:14px">${herdRows()}</div>`;
}

function eventLine(e) {
  const T = TYPES[e.type], bits = [];
  if (e.type === 'preg') bits.push(PREG[e.result === 'no' ? 'no' : 'yes']);
  if (e.fetus) bits.push(pFetus(e.fetus));
  if (e.count) bits.push(plural(e.count, 'مولود واحد', 'توأم', 'مواليد', 'مولودًا'));
  if (e.value != null) bits.push(`${e.value} ${T.unit}`);
  if (e.title) bits.push(e.title);
  if (e.sire) bits.push(`الفحل: ${label(goats.get(e.sire))}`);
  if (e.price != null) bits.push(money(e.price));
  if (e.cost != null) bits.push(`التكلفة ${money(e.cost)}`);
  return `<li class="${T.exit ? 'exit' : ''}"><div class="ev"><div class="grow"><span class="name">${T.t}</span>${bits.length ? ` · ${esc(bits.join(' · '))}` : ''}
    <div class="soft small">${fmtBoth(e.date)}</div>
    ${e.due ? `<div class="small">${T.due}: ${fmt(e.due)}${e.done ? ' (تم)' : ''}</div>` : ''}
    ${e.note ? `<div class="pre">${esc(e.note)}</div>` : ''}</div>
    <button class="text" data-act="edit-event" data-id="${esc(e.id)}" aria-label="تعديل ${T.t}">تعديل</button></div></li>`;
}
function goatPage(id) {
  const g = goats.get(id);
  if (!g) return '<div class="empty"><p>هذا الرأس غير موجود.</p><a href="#/">العودة إلى القطيع</a></div>';
  const evs = eventsOf(id), exit = exitOf(id), kids = kidsOf(id), weight = evs.find(e => e.type === 'weight');
  const preg = pregState(g), { confirmed: sure, fetus } = pregnancy(evs);
  const due = dues().filter(d => d.g === g);
  const facts = [
    ['الحالة', exit ? TYPES[exit.type].exit : 'في القطيع'],
    ['حالة الحمل', preg === 'yes' && !sure ? 'حامل (حسب التلقيح، بدون فحص)' : [PREG[preg], preg === 'yes' && fetus && pFetus(fetus)].filter(Boolean).join(' · ')],
    [exit ? 'العمر عند الخروج' : 'العمر', age(g.birth, exit?.date)],
    ['تاريخ الميلاد', fmtBoth(g.birth)], ['السلالة', g.breed], ['اللون', g.color],
    ['المصدر', [SOURCES[g.source], g.source !== 'born' && fmt(g.acquired)].filter(Boolean).join(' · ')],
    ['سعر الشراء', g.price != null ? money(g.price) : ''], ['آخر وزن', weight ? `${weight.value} كجم` : ''],
  ].filter(f => f[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')
    + [['الأم', goats.get(g.mother)], ['الأب', goats.get(g.father)]].filter(f => f[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${link(b)}</dd></div>`).join('');
  return `<div class="head"><button class="text" data-act="home">‹ القطيع</button><button class="text" data-act="edit-goat" data-id="${esc(id)}">تعديل</button></div>
  <div class="hero">${pic(g)}<div class="grow"><h1>${esc(label(g))}</h1><span class="soft">${g.sex === 'f' ? 'أنثى' : 'ذكر'}</span><br>${g.tag ? `<span class="tag c-${colorOf(g)}">${esc(g.tag)}</span>` : ''}</div></div>
  ${due.map(d => `<div class="note"><b>${esc(dueTitle(d.e))}</b> ${leftText(d.left)}، ${fmt(d.e.due)}</div>`).join('')}
  <div class="row" style="margin-bottom:16px"><button class="main" data-act="add-event" data-id="${esc(id)}">تسجيل حدث</button></div>
  <dl>${facts}</dl>
  ${g.notes ? `<h2>ملاحظات</h2><p class="pre">${esc(g.notes)}</p>` : ''}
  <h2>التاريخ</h2>${evs.length ? `<ol class="time">${evs.map(eventLine).join('')}</ol>` : '<p class="soft">لم تسجّل أي حدث بعد.</p>'}
  ${kids.length ? `<h2>الأبناء (${kids.length})</h2><ul class="list">${kids.map(goatRow).join('')}</ul>` : ''}`;
}

function duePage() {
  const all = dues();
  const block = (t, l) => l.length ? `<h2>${t}</h2><ul class="list">${l.map(({ g, e, left }) => `<li class="due"><a class="grow" href="#/goat/${encodeURIComponent(g.id)}"><span class="name">${esc(label(g))}</span><br>${esc(dueTitle(e))}<br><span class="small ${left < 0 ? 'late' : 'soft'}">${leftText(left)} · ${fmt(e.due)}</span></a><button data-act="${isBirthDue(e) ? 'due-birth' : 'due-done'}" data-id="${esc(e.id)}">${isBirthDue(e) ? 'ولدت' : 'تم'}</button></li>`).join('')}</ul>` : '';
  return `<div class="head"><h1>المواعيد</h1></div>${all.length
    ? block('متأخرة', all.filter(d => d.left < 0)) + block('خلال أسبوع', all.filter(d => d.left >= 0 && d.left <= 7)) + block('لاحقًا', all.filter(d => d.left > 7))
    : '<div class="empty"><p>لا توجد مواعيد قادمة.</p><p class="soft small">سجّل تلقيحًا ليُحسب موعد الولادة، أو تحصينًا مع موعد الجرعة القادمة.</p></div>'}`;
}

let year = new Date().getFullYear();
function summaryPage() {
  const evs = [...events.values()].filter(e => e.date.startsWith(year + '-'));
  const count = t => evs.filter(e => e.type === t).length;
  const sum = (l, k) => l.reduce((s, x) => s + (x[k] || 0), 0);
  const bought = [...goats.values()].filter(g => g.source === 'bought' && g.acquired?.startsWith(year + '-'));
  const years = [...new Set([new Date().getFullYear(), year, ...[...events.values()].map(e => +e.date.slice(0, 4)), ...[...goats.values()].filter(g => g.source === 'bought' && g.acquired).map(g => +g.acquired.slice(0, 4))])].sort((a, b) => b - a);
  const rows = [['الولادات', count('birth')], ['المواليد', sum(evs.filter(e => e.type === 'birth'), 'count')], ['الإجهاض', count('abort')], ['النفوق', count('death')], ['المباع', count('sale')], ['المذبوح', count('slaughter')], ['المفقود', count('lost')]];
  const cash = [['مبيعات', sum(evs, 'price')], ['مشتريات', sum(bought, 'price')], ['تحصين وعلاج', sum(evs, 'cost')]];
  const dl = r => `<dl>${r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  return `<div class="head"><h1>الملخص</h1></div>
  <div class="stats">${Object.entries(GROUPS).map(([k, t]) => `<button data-act="group" data-k="${k}" aria-pressed="${k === group}"><b>${groupList(k).length}</b><span>${t}</span></button>`).join('')}</div>
  ${group ? `<h2>${GROUPS[group]}</h2>${numGrid(groupList(group))}` : ''}
  <div class="head" style="margin:28px 0 10px"><h2 style="margin:0">خلال السنة</h2><select id="year" aria-label="السنة" style="width:110px">${years.map(y => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
  ${dl(rows)}<h2>المبالغ</h2>${dl(cash.map(([a, b]) => [a, money(b)]))}`;
}

function backupPage() {
  const last = lastBackup();
  return `<div class="head"><h1>النسخ الاحتياطي</h1></div>
  <p>بياناتك محفوظة على هذا الجهاز فقط، ولا تُرفع إلى أي مكان. كل أسبوع يذكّرك التطبيق في الشاشة الرئيسية بإرسال نسخة إلى واتساب.</p>
  <p>اضغط الزر، ثم اختر واتساب من القائمة، وأرسل الملف إلى نفسك أو إلى شخص تثق به.</p>
  <p class="soft">${last ? `آخر نسخة: ${fmt(iso(new Date(last)))}` : 'لم تحفظ نسخة بعد.'}</p>
  <div class="row"><button class="main" data-act="export">إرسال نسخة إلى واتساب</button><button data-act="import">استعادة نسخة</button></div>
  <input type="file" id="file" accept=".json,application/json" hidden>
  <h2>كيف تستعيد النسخة؟</h2>
  <p>افتح ملف النسخة في واتساب، ثم زر المشاركة، ثم «حفظ في الملفات». بعدها اضغط «استعادة نسخة» هنا واختر الملف.</p>
  <h2>التثبيت على الآيفون</h2>
  <p>افتح الصفحة في Safari، ثم زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية». ابدأ التسجيل من الأيقونة نفسها، لأن بياناتها منفصلة عن بيانات Safari، وقد يحذف Safari بيانات الصفحة غير المثبتة إذا تركتها أسبوعًا.</p>`;
}

function render() {
  const [, page = '', id] = location.hash.split('/');
  const tab = { due: 'due', summary: 'summary', backup: 'backup' }[page] || 'herd';
  let goatId = '';
  try { goatId = decodeURIComponent(id || ''); } catch { /* رابط تالف */ }
  $('#view').innerHTML = page === 'goat' ? goatPage(goatId) : { herd: herdPage, due: duePage, summary: summaryPage, backup: backupPage }[tab]();
  document.querySelectorAll('.tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const n = dues().filter(d => d.left <= 7).length;
  $('#badge').hidden = !n; $('#badge').textContent = n;
}

/* ───── النماذج ───── */
const sheet = $('#sheet');
let onSubmit = null;
const field = (t, html) => `<label class="f"><span>${t}</span>${html}</label>`;
const options = (list, sel, empty) => `${empty != null ? `<option value="">${empty}</option>` : ''}${list.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('')}`;
const seg = (name, opts, val) => `<div class="seg">${opts.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${v === val ? 'checked' : ''}>${t}</label>`).join('')}</div>`;
function openSheet(title, body, submit) {
  sheet.innerHTML = `<form novalidate><div class="bar"><button type="button" class="text" data-act="close">إلغاء</button><strong>${esc(title)}</strong><button class="text">حفظ</button></div><div class="fields">${body}</div></form>`;
  onSubmit = submit;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
const clearSheet = () => { onSubmit = null; photo = null; sheet.innerHTML = ''; };
const closeSheet = () => { if (sheet.open) sheet.close(); clearSheet(); };
// حدث close يصل متأخرًا، وقد يكون نموذج جديد فُتح قبله
sheet.addEventListener('close', () => { if (!sheet.open) clearSheet(); });
class Invalid extends Error {}
function readNum(d, k, t) {
  const n = num(d.get(k));
  if (Number.isNaN(n)) throw new Invalid(`${t}: اكتب رقمًا صحيحًا`);
  return n;
}
const txt = (d, k) => String(d.get(k) ?? '').trim();

let photo = null;
function goatForm(g, after, title) {
  const isNew = !goats.has(g.id);
  photo = g.photo || null;
  const banned = isNew ? new Set() : descendants(g.id).add(g.id);
  const parents = sex => [...goats.values()].filter(x => x.sex === sex && !banned.has(x.id)).sort(byLabel).map(x => [x.id, label(x) + (x.name && x.tag ? ` (${tagText(x)})` : '')]);
  openSheet(title || (isNew ? 'إضافة رأس' : 'تعديل البيانات'), `
    <div class="photo"><span id="preview">${photo ? pic(g) : '<span class="pic"></span>'}</span><label>اختيار صورة<input type="file" id="photo" accept="image/*"></label><button type="button" class="text bad" data-act="no-photo" ${photo ? '' : 'hidden'}>إزالة</button></div>
    <div class="two">${field('الاسم', `<input name="name" value="${esc(g.name)}" autocomplete="off">`)}${field('رقم الأذن', `<input name="tag" value="${esc(g.tag)}" autocomplete="off">`)}</div>
    <fieldset><legend>لون الرقم</legend><div class="colors" id="colors"></div></fieldset>
    <fieldset><legend>الجنس</legend>${seg('sex', [['f', 'أنثى'], ['m', 'ذكر']], g.sex || 'f')}</fieldset>
    ${field('تاريخ الميلاد (تقريبي إن لم تعرفه)', `<input type="date" name="birth" max="${today()}" value="${esc(g.birth)}">`)}
    <div class="two">${field('السلالة', `<input name="breed" list="breeds" value="${esc(g.breed)}" autocomplete="off">`)}${field('اللون', `<input name="color" value="${esc(g.color)}" autocomplete="off">`)}</div>
    <datalist id="breeds">${BREEDS.map(b => `<option value="${b}">`).join('')}</datalist>
    <fieldset><legend>المصدر</legend>${seg('source', Object.entries(SOURCES), g.source || 'born')}</fieldset>
    <div class="two" id="acq">${field('تاريخ الدخول', `<input type="date" name="acquired" max="${today()}" value="${esc(g.acquired)}">`)}<div id="price">${field('السعر (ريال)', `<input name="price" inputmode="decimal" value="${esc(g.price)}">`)}</div></div>
    ${field('الأم', `<select name="mother">${options(parents('f'), g.mother, 'غير محددة')}</select>`)}
    ${field('الأب', `<select name="father">${options(parents('m'), g.father, 'غير محدد')}</select>`)}
    ${field('ملاحظات', `<textarea name="notes">${esc(g.notes)}</textarea>`)}
    <button class="main">حفظ</button>
    ${isNew ? '' : `<button type="button" class="text bad" data-act="del-goat" data-id="${esc(g.id)}">حذف السجل نهائيًا</button>`}`,
  async d => {
    const source = txt(d, 'source'), { tag, color } = splitTag(txt(d, 'tag'));
    const n = stamp({
      ...g, id: g.id || uid(), createdAt: g.createdAt || Date.now(), photo,
      name: txt(d, 'name'), tag, tagColor: color || txt(d, 'tagColor'), sex: txt(d, 'sex'), birth: txt(d, 'birth'), breed: txt(d, 'breed'), color: txt(d, 'color'), source,
      acquired: source === 'born' ? '' : txt(d, 'acquired'), price: source === 'bought' ? readNum(d, 'price', 'السعر') : null,
      mother: txt(d, 'mother'), father: txt(d, 'father'), notes: txt(d, 'notes'),
    });
    if (!n.name && !n.tag && !n.mother) throw new Invalid('اكتب الاسم أو رقم الأذن');
    if (n.birth > today() || n.acquired > today()) throw new Invalid('التاريخ في المستقبل');
    if (n.sex !== g.sex && !isNew && (kidsOf(g.id).length || eventsOf(g.id).some(e => TYPES[e.type].female))) throw new Invalid('لا يمكن تغيير الجنس لوجود أبناء أو أحداث مرتبطة به');
    // الرقم واللون معًا لا يتكرران، حتى مع من خرج من القطيع. لا يُفحص إن لم يتغيرا حتى يمكن تعديل سجل قديم مكرر
    const key = x => norm(x.tag).replace(/\s/g, '') + colorOf(x);
    const twin = n.tag && (isNew || key(n) !== key(g)) && [...goats.values()].find(x => x.id !== n.id && x.tag && key(x) === key(n));
    if (twin) throw new Invalid(`الرقم ${tagText(n)} مسجل من قبل${twin.name ? ` باسم «${twin.name}»` : ''} (${stateOf(twin)[1]}). غيّر الرقم أو اللون.`);
    await commit([['goats', 'put', n]]);
    closeSheet(); toast('تم الحفظ');
    after ? after(n) : location.hash === `#/goat/${n.id}` ? render() : (location.hash = `#/goat/${n.id}`);
  });
  syncSource();
  drawColors(colorOf(g));
}
// الأبيض والأزرق دائمًا، ومعهما كل لون مستخدم في القطيع، والباقي في قائمة «لون آخر»
function drawColors(picked) {
  const used = new Set([...BASE_COLORS, ...[...goats.values()].filter(g => g.tag).map(colorOf), picked]);
  const rest = Object.keys(COLORS).filter(k => !used.has(k));
  $('#colors').innerHTML = [...used].map(k => `<label class="c-${k}"><input type="radio" name="tagColor" value="${k}" ${k === picked ? 'checked' : ''}>${COLORS[k][0]}</label>`).join('')
    + (rest.length ? `<select id="more" aria-label="إضافة لون آخر">${options(rest.map(k => [k, COLORS[k][0]]), '', '+ لون آخر')}</select>` : '');
}
// لا موعد ولادة ولا أجنة مع نتيجة «غير حامل»
function syncResult() {
  if ($('#fetus')) $('#fetus').hidden = $('[name=result]:checked', sheet)?.value === 'no';
  if ($('#due')) $('#due').hidden = $('[name=result]:checked', sheet)?.value === 'no';
}
function syncSource() {
  const s = $('[name=source]:checked', sheet)?.value;
  if (!s) return;
  $('#acq').hidden = s === 'born'; $('#price').hidden = s !== 'bought';
}

// اختيار الرقم من الرئيسية ثم فتح نموذج الحدث له
function pickGoat() {
  const list = active();
  openSheet('اختر الرقم', `<div>${numGrid(list, numButton)}</div>${list.length > 1 ? '<button type="button" data-act="bulk">تسجيل لعدة رؤوس معًا</button>' : ''}`, null);
  $('.bar button:last-child', sheet).style.visibility = 'hidden';
}
// goat: رأس واحد، أو null للتسجيل الجماعي
function eventForm(goat, e = {}) {
  const isNew = !e.id, bulk = !goat;
  const kinds = Object.entries(TYPES).filter(([, T]) => bulk ? T.bulk : !T.female || goat.sex === 'f');
  const type = e.type || (kinds[0][0]);
  const pickList = () => {
    const t = $('[name=type]', sheet)?.value || type;
    return active().filter(g => !TYPES[t].female || g.sex === 'f').sort(byLabel).map(g => `<label><input type="checkbox" name="pick" value="${esc(g.id)}" ${t === 'mating' || t === 'preg' ? '' : 'checked'}><span>${esc(label(g))}${g.name && g.tag ? ` <span class="soft">${esc(tagText(g))}</span>` : ''}</span></label>`).join('') || '<label>لا توجد إناث</label>';
  };
  openSheet(isNew ? (bulk ? 'حدث لعدة رؤوس' : `حدث: ${label(goat)}`) : 'تعديل الحدث', `
    ${field('نوع الحدث', `<select name="type">${options(kinds.map(([k, T]) => [k, T.t]), type)}</select>`)}
    ${field('التاريخ', `<input type="date" name="date" max="${today()}" value="${esc(e.date || today())}">`)}
    <div id="extra" style="display:grid;gap:16px"></div>
    ${bulk ? `<fieldset><legend>الرؤوس</legend><div class="row" style="margin-bottom:6px"><button type="button" data-act="pick-all">تحديد الكل</button><button type="button" data-act="pick-none">إلغاء التحديد</button></div><div class="picks" id="picks"></div></fieldset>` : ''}
    ${field('ملاحظات', `<textarea name="note">${esc(e.note)}</textarea>`)}
    <button class="main">حفظ</button>
    ${isNew ? '' : `<button type="button" class="text bad" data-act="del-event" data-id="${esc(e.id)}">حذف الحدث</button>`}`,
  async d => {
    const t = txt(d, 'type'), T = TYPES[t], has = k => T.f.includes(k), date = txt(d, 'date');
    if (!date) throw new Invalid('حدد التاريخ');
    if (date > today()) throw new Invalid('تاريخ الحدث في المستقبل. للتذكير استخدم خانة الموعد');
    const x = { type: t, date, note: txt(d, 'note') };
    if (has('title')) x.title = txt(d, 'title');
    if (has('sire')) x.sire = txt(d, 'sire');
    if (has('result')) x.result = txt(d, 'result') === 'no' ? 'no' : 'yes';
    if (has('fetus')) x.fetus = x.result === 'yes' ? Number(d.get('fetus')) || null : null;
    if (has('due') && x.result !== 'no') { x.due = txt(d, 'due'); if (x.due && x.due < date) throw new Invalid('الموعد القادم قبل تاريخ الحدث'); }
    if (has('cost')) x.cost = readNum(d, 'cost', 'التكلفة');
    if (has('price')) x.price = readNum(d, 'price', 'السعر');
    if (has('value')) { x.value = readNum(d, 'value', T.value); if (!x.value) throw new Invalid(`اكتب ${T.value}`); }
    if (has('count')) { x.count = readNum(d, 'count', 'عدد المواليد'); if (!Number.isInteger(x.count) || x.count < 1 || x.count > 8) throw new Invalid('عدد المواليد من 1 إلى 8'); }
    if (t === 'note' && !x.title && !x.note) throw new Invalid('اكتب الملاحظة');
    const targets = bulk ? d.getAll('pick') : [goat.id];
    if (!targets.length) throw new Invalid('حدد رأسًا واحدًا على الأقل');
    if (goat?.birth && date < goat.birth) throw new Invalid('التاريخ قبل ميلاد هذا الرأس');
    const done = !isNew && e.due === x.due && e.done;
    await commit(targets.map(id => ['events', 'put', stamp({ ...x, id: e.id || uid(), goat: id, done: !!done, createdAt: e.createdAt || Date.now() })]));
    closeSheet(); render(); toast(bulk ? `تم التسجيل: ${pHeads(targets.length)}` : 'تم الحفظ');
    if (isNew && t === 'birth') addKids(goat, date, x.count);
  });
  const draw = () => {
    const T = TYPES[$('[name=type]', sheet).value], parts = [], date = $('[name=date]', sheet).value;
    const v = k => esc(e[k]);
    for (const k of T.f) {
      if (k === 'title') parts.push(field(T.title, `<input name="title" value="${v('title')}" autocomplete="off">`));
      if (k === 'value') parts.push(field(`${T.value} (${T.unit})`, `<input name="value" inputmode="decimal" value="${v('value')}">`));
      if (k === 'cost') parts.push(field(bulk ? 'التكلفة لكل رأس (ريال)' : 'التكلفة (ريال)', `<input name="cost" inputmode="decimal" value="${v('cost')}">`));
      if (k === 'price') parts.push(field('سعر البيع (ريال)', `<input name="price" inputmode="decimal" value="${v('price')}">`));
      if (k === 'count') parts.push(field('عدد المواليد', `<input name="count" inputmode="numeric" value="${v('count') || (goat && pregnancy(eventsOf(goat.id)).fetus) || 1}">`));
      if (k === 'result') parts.push(`<fieldset><legend>النتيجة</legend>${seg('result', Object.entries(PREG), e.result || 'yes')}</fieldset>`);
      if (k === 'fetus') parts.push(`<fieldset id="fetus"><legend>عدد الأجنة</legend>${seg('fetus', [['', 'غير معروف'], ...[1, 2, 3, 4, 5].map(n => [String(n), n])], String(e.fetus ?? ''))}</fieldset>`);
      if (k === 'sire') parts.push(field('الفحل', `<select name="sire">${options([...goats.values()].filter(g => g.sex === 'm').sort(byLabel).map(g => [g.id, label(g)]), e.sire, 'غير محدد')}</select>`));
      if (k === 'due') parts.push(`<div id="due">${field(T.due + (T === TYPES.mating ? '' : ' (اختياري)'), `<input type="date" name="due" value="${esc(e.due ?? (T === TYPES.mating && date ? addDays(date, PREGNANCY_DAYS) : ''))}">`)}</div>`);
    }
    $('#extra').innerHTML = parts.join('');
    syncResult();
    if (bulk) $('#picks').innerHTML = pickList();
  };
  draw();
  $('[name=type]', sheet).onchange = draw;
  $('[name=date]', sheet).onchange = ev => {
    const due = $('[name=due]', sheet);
    if ($('[name=type]', sheet).value === 'mating' && due && ev.target.value) due.value = addDays(ev.target.value, PREGNANCY_DAYS);
  };
}
// بعد تسجيل الولادة تُفتح بطاقة لكل مولود، والإلغاء يتخطى الباقي
function addKids(mother, birth, total, i = 1) {
  const mating = eventsOf(mother.id).find(e => e.type === 'mating' && e.date <= birth && daysBetween(e.date, birth) < 200);
  goatForm({ mother: mother.id, father: mating?.sire || '', birth, breed: mother.breed, source: 'born' },
    () => i < total ? addKids(mother, birth, total, i + 1) : render(),
    total > 1 ? `المولود ${i} من ${total}` : 'بيانات المولود');
}

/* ───── الصور والنسخ ───── */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}
async function exportData() {
  const data = JSON.stringify({ app: 'goatshistory', version: 1, savedAt: new Date().toISOString(), goats: [...goats.values()], events: [...events.values()] });
  const file = new File([data], `goats-${today()}.json`, { type: 'application/json' });
  // المشاركة للجوال فقط، وعلى الكمبيوتر تنزيل مباشر
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); }
    catch (err) { if (err.name === 'AbortError') return; download(file); }
  } else download(file);
  localStorage.setItem('goatshistory.backup', Date.now());
  render(); toast('تم تجهيز النسخة');
}
function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(toDate(s)) === s;
// يعيد السجلات السليمة فقط، أو null إن لم يكن الملف نسخة من التطبيق
function readBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { /* يُعالج أدناه */ }
  if (data?.app !== 'goatshistory' || !Array.isArray(data.goats) || !Array.isArray(data.events)) return null;
  const okDate = s => !s || isDate(s), okNum = n => n == null || Number.isFinite(n);
  const gs = data.goats.filter(g => g && typeof g.id === 'string' && g.id && ['f', 'm'].includes(g.sex) && okDate(g.birth) && okDate(g.acquired) && okNum(g.price) && (!g.photo || /^data:image\//.test(g.photo)));
  const ids = new Set([...goats.keys(), ...gs.map(g => g.id)]);
  const es = data.events.filter(e => e && typeof e.id === 'string' && e.id && Object.hasOwn(TYPES, e.type) && isDate(e.date) && okDate(e.due) && ids.has(e.goat) && ['price', 'cost', 'value', 'count', 'fetus'].every(k => okNum(e[k])));
  const bad = data.goats.length + data.events.length - gs.length - es.length;
  return { gs, es, bad };
}
// يضيف الجديد ويحدّث الأقدم، ولا يحذف شيئًا
const mergeOps = ({ gs, es }) => {
  const newer = (m, x) => !m.has(x.id) || (x.updatedAt || 0) > (m.get(x.id).updatedAt || 0);
  return [...gs.filter(g => newer(goats, g)).map(g => ['goats', 'put', latinTag(g)]), ...es.filter(e => newer(events, e)).map(e => ['events', 'put', e])];
};
// shared.json نسخة منشورة مع التطبيق، تُحمّل مرة واحدة لمن ليس عنده بيانات.
// الرابط ?v=2 يحمّلها أيضًا لمن فتح رابطًا سابقًا، بعد موافقته، مرة لكل رقم
async function loadShared() {
  const KEY = 'goatshistory.shared', v = new URLSearchParams(location.search).get('v') || '';
  const seen = localStorage.getItem(KEY);
  if (v ? seen === v : goats.size || seen) return;
  const res = await fetch('shared.json', { cache: 'no-store' });
  const b = res.ok && readBackup(await res.text());
  if (!b || sheet.open || (!v && goats.size)) return;
  const had = goats.size, ops = mergeOps(b);
  if (had && ops.length && !confirm('وصلت معلومات أحدث للقطيع. هل تريد إضافتها إلى ما عندك؟')) return;
  await commit(ops);
  localStorage.setItem(KEY, v || '1');
  if (!had) localStorage.setItem('goatshistory.backup', Date.now());
  render(); toast(had ? 'تم تحديث المعلومات' : `تم تحميل ${pHeads(b.gs.length)}`);
}
async function importData(file) {
  const b = readBackup(await file.text());
  if (!b) return alert('هذا الملف ليس نسخة من سجل الماعز.');
  const { gs, es, bad } = b;
  if (!confirm(`في النسخة ${gs.length} من الرؤوس و${es.length} من الأحداث.${bad ? ` سيتم تجاهل ${bad} من السجلات التالفة.` : ''}\nستُدمج مع بياناتك الحالية، ويبقى الأحدث عند التكرار. متابعة؟`)) return;
  await commit(mergeOps(b));
  render(); toast('تمت الاستعادة');
}

/* ───── إزالة البيانات التجريبية التي أضافتها نسخة سابقة ───── */
// ما تغيّر اسمه أو رقمه يبقى، فقد يكون المستخدم حوّله إلى رأس حقيقي
const OLD_DEMO = { sire: 'شاهين901', reem: 'الريم902', ghazal: 'غزال903', najma: 'نجمة904', warda: 'وردة905', saqr: 'صقر906', lulu: 'لولو907', kid: '', dana: 'دانة908' };
async function removeOldDemo() {
  const ids = new Set(Object.keys(OLD_DEMO).filter(k => { const g = goats.get(`demo-${k}`); return g && (g.name || '') + (g.tag || '') === OLD_DEMO[k]; }).map(k => `demo-${k}`));
  if (ids.size) await commit([...[...ids].map(id => ['goats', 'delete', id]), ...[...events.values()].filter(e => ids.has(e.goat)).map(e => ['events', 'delete', e.id])]);
}

/* ───── التفاعل ───── */
const fail = err => { console.error(err); alert(err?.name === 'QuotaExceededError' ? 'امتلأت مساحة التخزين، فلم يتم الحفظ.' : 'تعذر إتمام العملية، ولم يتم الحفظ. حاول مرة أخرى.'); };
const actions = {
  'add-goat': () => goatForm({}),
  'edit-goat': id => goatForm(goats.get(id)),
  'add-event': id => eventForm(goats.get(id)),
  'edit-event': id => { const e = events.get(id); eventForm(goats.get(e.goat), e); },
  'pick-event': pickGoat,
  bulk: () => eventForm(null),
  home: () => { location.hash = '#/'; },
  close: closeSheet,
  tint: (_, b) => { tint = b.dataset.k; render(); },
  group: (_, b) => { group = group === b.dataset.k ? '' : b.dataset.k; render(); },
  'pick-all': () => sheet.querySelectorAll('[name=pick]').forEach(c => { c.checked = true; }),
  'pick-none': () => sheet.querySelectorAll('[name=pick]').forEach(c => { c.checked = false; }),
  'no-photo': (_, b) => { photo = null; $('#preview').innerHTML = '<span class="pic"></span>'; b.hidden = true; },
  'due-done': async id => { await commit([['events', 'put', stamp({ ...events.get(id), done: true })]]); render(); toast('تم'); },
  'due-birth': id => eventForm(goats.get(events.get(id).goat), { type: 'birth' }),
  'del-event': async id => {
    if (!confirm('حذف هذا الحدث؟')) return;
    await commit([['events', 'delete', id]]); closeSheet(); render(); toast('تم الحذف');
  },
  'del-goat': async id => {
    if (!confirm(`حذف «${label(goats.get(id))}» مع كل تاريخه؟ لا يمكن التراجع.\nإذا بيع أو نفق فسجّل ذلك كحدث ليبقى تاريخه.`)) return;
    await commit([['goats', 'delete', id], ...eventsOf(id).map(e => ['events', 'delete', e.id])]);
    closeSheet(); location.hash = '#/'; toast('تم الحذف');
  },
  export: exportData,
  import: () => $('#file').click(),
};
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-act]');
  if (!b) return;
  try { await actions[b.dataset.act](b.dataset.id, b); } catch (err) { fail(err); }
});
let saving = false;
sheet.addEventListener('submit', async ev => {
  ev.preventDefault();
  if (saving || !onSubmit) return;
  saving = true;
  try { await onSubmit(new FormData(ev.target)); }
  catch (err) { err instanceof Invalid ? alert(err.message) : fail(err); }
  finally { saving = false; }
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if ((t.name === 'tag' || t.id === 'q' || t.inputMode) && !ev.isComposing && latin(t.value) !== t.value) {
    const at = t.selectionStart;
    t.value = latin(t.value); t.setSelectionRange(at, at);
  }
  if (ev.target.id === 'q') { query = ev.target.value; $('#rows').innerHTML = herdRows(); }
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.id === 'more' && t.value) drawColors(t.value);
  if (t.name === 'source') syncSource();
  if (t.name === 'result') syncResult();
  if (t.name === 'tag') {
    const { tag, color } = splitTag(t.value);
    if (color) { t.value = tag; drawColors(color); }
  }
  if (t.id === 'year') { year = +t.value; render(); }
  if (t.id === 'file' && t.files[0]) { const f = t.files[0]; t.value = ''; try { await importData(f); } catch (err) { fail(err); } }
  if (t.id === 'photo' && t.files[0]) {
    try {
      photo = await shrink(t.files[0]);
      $('#preview').innerHTML = `<img class="pic" src="${photo}" alt="">`; $('[data-act=no-photo]', sheet).hidden = false;
    } catch { alert('تعذر فتح الصورة.'); }
    t.value = '';
  }
});
addEventListener('hashchange', () => { closeSheet(); render(); scrollTo(0, 0); });
// تحديث «اليوم» والمواعيد عند العودة إلى التطبيق في يوم آخر
let shownDay = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && shownDay !== today()) { shownDay = today(); if (!sheet.open) render(); } });

(async () => {
  try {
    db = await openDB();
    for (const s of ['goats', 'events']) for (const x of await readAll(s)) mem[s].set(x.id, s === 'goats' ? latinTag(x) : x);
    await removeOldDemo().catch(console.error);
    render();
    loadShared().catch(console.error);
  } catch (err) {
    console.error(err);
    $('#view').innerHTML = '<div class="empty"><p>تعذر فتح التخزين على هذا الجهاز. إن كنت في وضع التصفح الخاص فافتح الصفحة في نافذة عادية.</p></div>';
  }
  navigator.storage?.persist?.().catch(() => {});
  navigator.serviceWorker?.register('sw.js').catch(console.error);
})();
