(function () {
  const $ = id => document.getElementById(id);
  const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1;
  const CFG_KEY = 'windget.cfg';
  const UI_KEY = 'windget.ui';
  const COLLAPSED = { w: 300, h: 40 };
  const EXPANDED = { w: 320, h: 320 };   // altura real é medida do conteúdo (ver panelHeight)
  const TASK_COLORS = ['#cf3d4a', '#7b6be0', '#2a9d6a', '#e08a2e', '#2a8fd0', '#c24a9e'];
  const EDITOR_W = 360, EDITOR_H = 560;
  const PAGE = 3;   // itens por página nas listas: nada rola, o resto vai para a próxima página

  // Conjunto único de ícones de traço (viewBox 24, stroke 2), usado na interface e na bandeja.
  const ICONS = {
    target: 'M22 12a10 10 0 1 1-20 0a10 10 0 0 1 20 0z M18 12a6 6 0 1 1-12 0a6 6 0 0 1 12 0z M14 12a2 2 0 1 1-4 0a2 2 0 0 1 4 0z',
    coffee: 'M17 8h1a4 4 0 1 1 0 8h-1 M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z M6 2v2 M10 2v2 M14 2v2',
    bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10.3 21a1.94 1.94 0 0 0 3.4 0',
    check: 'M21.8 10A10 10 0 1 1 17 3.3 M9 11l3 3L22 4',
    pause: 'M6 4h4v16H6z M14 4h4v16h-4z',
    utensils: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2 M7 2v20 M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7',
    hourglass: 'M5 22h14 M5 2h14 M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22 M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2',
    play: 'M7 4l13 8-13 8z',
    skip: 'M5 4l10 8-10 8z M19 5v14',
    reset: 'M3 12a9 9 0 1 0 3-6.7 M3 4v5h5',
    edit: 'M12 20h9 M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
    minus: 'M5 12h14',
    plus: 'M12 5v14 M5 12h14',
    x: 'M18 6L6 18 M6 6l12 12',
    chevron: 'M6 9l6 6 6-6',
    chevR: 'M9 6l6 6-6 6',
    chevL: 'M15 18l-6-6 6-6',
    trash: 'M3 6h18 M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6',
    repeat: 'M17 2l4 4-4 4 M3 11v-1a4 4 0 0 1 4-4h14 M7 22l-4-4 4-4 M21 13v1a4 4 0 0 1-4 4H3',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
    pin: 'M12 17v5 M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.8a2 2 0 0 0-1.1-1.8l-1.8-.9a2 2 0 0 1-1.1-1.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z',
    calendar: 'M8 2v4 M16 2v4 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M3 10h18'
  };
  function svgNode(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', ICONS[name]); s.append(p);
    return s;
  }
  function svgIcon(name) { const i = document.createElement('i'); i.className = 'ic'; i.append(svgNode(name)); return i; }
  function mountIcons() { document.querySelectorAll('.ic[data-ic]').forEach(el => el.replaceChildren(svgNode(el.dataset.ic))); }

  const DEFAULT_CFG = {
    totalMin: 240,
    tasks: [
      { name: 'Tarefa 1', pct: 30, workMin: 50, breakMin: 10 },
      { name: 'Tarefa 2', pct: 70, workMin: 50, breakMin: 10 }
    ],
    lunch: { enabled: true, start: '12:00', durMin: 60 },
    events: []   // agendas recorrentes: { id, name, start: 'HH:MM', durMin, days: [0-6], every: 1|2|3|'m', ref: 'AAAA-MM-DD' }
  };
  const DEFAULT_UI = { opacity: 100, onTop: true };

  const clone = o => JSON.parse(JSON.stringify(o));
  function load(key, def) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      if (v && typeof v === 'object') return v;
    } catch {}
    return clone(def);
  }
  const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };

  let cfg = load(CFG_KEY, DEFAULT_CFG);
  if (!Array.isArray(cfg.tasks) || !cfg.tasks.length) cfg = clone(DEFAULT_CFG);
  const newId = () => Math.random().toString(36).slice(2, 10);
  cfg.tasks.forEach(t => { if (!t.id) t.id = newId(); });
  cfg.lunch = Object.assign({}, DEFAULT_CFG.lunch, cfg.lunch);
  cfg.events = Array.isArray(cfg.events) ? cfg.events : [];
  cfg.events.forEach(e => { if (!e.id) e.id = newId(); if (!e.every) e.every = 1; });
  let ui = Object.assign(clone(DEFAULT_UI), load(UI_KEY, DEFAULT_UI));

  // Dias de funcionamento (quem decide é o processo principal; aqui só espelhamos para a tela de configurações).
  let sched = { days: [1, 2, 3, 4, 5], active: true, scheduled: true, manual: false };

  // ---------- Estado do timer ----------
  let segs, slots, st;
  let parked = {};   // progresso (s) de tarefas "estacionadas" por uma reordenação, por id

  // Segundos já feitos de cada tarefa (por id), antes de uma reordenação.
  function snapshotElapsed() {
    const cur = segs[st.idx] ? segs[st.idx].task : -1, out = {};
    cfg.tasks.forEach((t, i) => {
      const slot = slots[i]; if (!slot) return;
      out[t.id] = st.phase === 'done' || i < cur ? slot : i === cur ? taskProgress(i) : (parked[t.id] || 0);
    });
    return { out, curId: cfg.tasks[cur] && cfg.tasks[cur].id, phase: st.phase };
  }
  // Reconstrói o timer na nova ordem, continuando da primeira tarefa incompleta; as demais mantêm o progresso.
  function restoreAfterReorder(snap) {
    segs = Timeline.build(cfg); slots = Timeline.taskSlots(segs); parked = {};
    const el = i => snap.out[cfg.tasks[i].id] || 0;
    const target = cfg.tasks.findIndex((t, i) => slots[i] && el(i) < slots[i]);
    if (target < 0) { st = { idx: Math.max(0, segs.length - 1), left: 0, phase: 'done' }; return; }
    cfg.tasks.forEach((t, i) => { if (slots[i] && i !== target && el(i) > 0 && el(i) < slots[i]) parked[t.id] = el(i); });
    let e = el(target), idx = segs.findIndex(x => x.task === target), left = 0;
    for (; idx < segs.length && segs[idx].task === target; idx++) {
      if (e < segs[idx].dur) { left = segs[idx].dur - e; break; }
      e -= segs[idx].dur;
    }
    const same = cfg.tasks[target].id === snap.curId;
    const phase = same && snap.phase !== 'waiting' && snap.phase !== 'done' ? snap.phase : (el(target) === 0 && snap.phase === 'idle' ? 'idle' : 'paused');
    st = { idx, left, phase };
  }

  function resetTimer() {
    parked = {};
    segs = Timeline.build(cfg);
    slots = Timeline.taskSlots(segs);
    st = { idx: 0, left: segs.length ? segs[0].dur : 0, phase: segs.length ? 'idle' : 'done' };
  }

  // ---------- Timer persistente (sobrevive a fechar o app, reiniciar o PC e atualizar) ----------
  const TIMER_KEY = 'windget.timer';
  const planSig = () => JSON.stringify({ v: 2, totalMin: cfg.totalMin, tasks: cfg.tasks });
  function saveTimer() {
    save(TIMER_KEY, { sig: planSig(), idx: st.idx, left: st.left, phase: st.phase, parked });
  }
  function restoreTimer() {
    const t = load(TIMER_KEY, {});
    if (t.sig !== planSig() || !(t.idx >= 0 && t.idx < segs.length) || !(t.left >= 0)) return;
    if (t.phase === 'idle' || t.phase === 'paused' || t.phase === 'waiting' || t.phase === 'done') st = { idx: t.idx, left: t.left, phase: t.phase };
    else if (t.phase === 'running') st = { idx: t.idx, left: t.left, phase: 'paused' };   // app fechou rodando: volta pausado
    if (t.parked && typeof t.parked === 'object') parked = t.parked;
  }

  const taskName = i => (cfg.tasks[i] && cfg.tasks[i].name.trim()) || ('Tarefa ' + (i + 1));
  const fmt = s => {
    s = Math.max(0, Math.ceil(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  };
  const fmtMin = s => {
    const m = Math.round(s / 60);
    return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`;
  };

  function taskElapsed() {
    const seg = segs[st.idx];
    if (!seg) return 0;
    let e = 0;
    for (let i = 0; i < st.idx; i++) if (segs[i].task === seg.task) e += segs[i].dur;
    return st.phase === 'waiting' ? 0 : e + (seg.dur - st.left);
  }

  function nextTaskIndexAfter(task) {
    const s = segs.find(x => x.task > task);
    return s ? s.task : -1;
  }

  // Avança para a próxima etapa. `carry` = segundos que já passaram do fim da etapa.
  function advance(carry) {
    for (;;) {
      const seg = segs[st.idx];
      if (st.idx >= segs.length - 1) {
        st.phase = 'done'; st.left = 0;
        announce('done', 'Tudo concluído! 🎉', 'Você terminou todas as tarefas do plano.');
        return;
      }
      st.idx++;
      const nxt = segs[st.idx];
      if (seg.taskEnd) {
        st.left = nxt.dur; st.phase = 'waiting';
        announce('waiting', `${taskName(seg.task)} concluída`, `Hora de iniciar: ${taskName(nxt.task)}`);
        return;
      }
      st.left = nxt.dur - carry;
      if (st.left > 0) {
        if (nxt.type === 'break') announce('break', 'Hora do descanso ☕', `${taskName(nxt.task)} · ${fmtMin(nxt.dur)} de pausa`);
        else announce('focus', 'Volte ao foco 🎯', taskName(nxt.task));
        return;
      }
      carry = -st.left; // etapa inteira já passou (ex.: app ficou suspenso); segue adiante
    }
  }

  function tick(dt) {
    if (st.phase !== 'running') return;
    st.left -= dt;
    if (st.left <= 0) advance(-st.left);
  }

  // ---------- Almoço (horário de relógio; ajustes valem só para hoje) ----------
  const LUNCH_DAY_KEY = 'windget.lunchDay';
  let dayOv = load(LUNCH_DAY_KEY, {});
  let lunchActive = false;
  const pad2 = n => String(n).padStart(2, '0');
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const nowSec = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); };
  const hhmm = sec => { const m = Math.round(sec / 60) % 1440; return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`; };

  function lunchToday() {
    const L = cfg.lunch;
    if (!L || !L.enabled) return null;
    const [h, m] = String(L.start).split(':').map(Number);
    let startMin = (h || 0) * 60 + (m || 0), dur = Math.max(0, Number(L.durMin) || 0), over = false;
    // Ajuste manual só vale se foi feito hoje; amanhã volta ao padrão sozinho.
    if (dayOv && dayOv.date === todayKey()) { startMin = dayOv.startMin; dur = dayOv.durMin; over = true; }
    return { startMin, dur, over, startSec: startMin * 60, endSec: (startMin + dur) * 60 };
  }

  function setLunchToday(startMin, dur) {
    dayOv = { date: todayKey(), startMin: Math.min(1439, Math.max(0, startMin)), durMin: Math.max(0, dur) };
    save(LUNCH_DAY_KEY, dayOv);
    checkLunch(); render();
  }
  function adjustLunch(dStart, dDur) {
    const L = lunchToday(); if (!L) return;
    setLunchToday(L.startMin + dStart, L.dur + dDur);
  }
  function lunchStartNow() {
    const L = lunchToday(); if (!L) return;
    setLunchToday(nowSec() / 60, L.dur > 0 ? L.dur : 60);
  }
  function lunchEndNow() {
    const L = lunchToday(); if (!L) return;
    setLunchToday(L.startMin, (nowSec() - L.startSec) / 60 - 0.01);
  }
  function lunchResetToday() {
    dayOv = {}; save(LUNCH_DAY_KEY, dayOv);
    checkLunch(); render();
  }

  function checkLunch() {
    const L = lunchToday(), n = nowSec();
    const active = !!L && L.dur > 0 && n >= L.startSec && n < L.endSec;
    if (active && !lunchActive) {
      lunchActive = true;
      if (st.phase === 'running') st.phase = 'paused';   // plano pausa durante o almoço
      announce('lunch', 'Hora do almoço 🍽️', `Volta às ${hhmm(L.endSec)}`);
    } else if (!active && lunchActive) {
      lunchActive = false;
      announce('lunchEnd', 'Fim do almoço', 'Pronto para retomar o plano');
    }
  }

  // ---------- Agendas recorrentes (sem foco: pausam o plano no horário, como o almoço) ----------
  const DAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  const DAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const evName = e => (e.name || '').trim() || 'Agenda';
  const evDismissed = {};   // `${id}|${dia}` encerradas manualmente hoje
  let eventActive = null;   // { id, name, endSec }

  const dayNum = (y, m, d) => Math.round(Date.UTC(y, m, d) / 86400000);
  const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  // A agenda cai hoje? Semanal/quinzenal/etc.: nos dias marcados, a cada N semanas contadas da semana de `ref`.
  // Mensal: no mesmo dia do mês de `ref` (em meses curtos, no último dia).
  function occursOn(e, now) {
    const dow = now.getDay();
    const [ry, rm, rd] = String(e.ref || '').split('-').map(Number);
    const hasRef = ry > 0 && rm >= 1 && rd >= 1;
    const today = dayNum(now.getFullYear(), now.getMonth(), now.getDate());
    const ref = hasRef ? dayNum(ry, rm - 1, rd) : today;
    if (today < ref) return false;
    if (e.every === 'm') {
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      return now.getDate() === Math.min(rd || now.getDate(), last);
    }
    if (!Array.isArray(e.days) || !e.days.includes(dow)) return false;
    const n = Number(e.every) || 1;
    if (n === 1) return true;
    const monday = x => x - ((new Date(x * 86400000).getUTCDay() + 6) % 7);
    return Math.round((monday(today) - monday(ref)) / 7) % n === 0;
  }

  function eventsToday() {
    const out = [];
    cfg.events.forEach(e => {
      const dur = Math.max(0, Number(e.durMin) || 0);
      if (e.enabled === false || !dur || !occursOn(e, new Date())) return;
      const [h, m] = String(e.start).split(':').map(Number);
      const startSec = ((h || 0) * 60 + (m || 0)) * 60;
      out.push({ id: e.id, name: evName(e), startSec, endSec: startSec + dur * 60 });
    });
    return out.sort((a, b) => a.startSec - b.startSec);
  }
  const evKey = id => `${id}|${todayKey()}`;

  function checkEvents() {
    const n = nowSec();
    const cur = eventsToday().find(e => n >= e.startSec && n < e.endSec && !evDismissed[evKey(e.id)]) || null;
    if (cur && (!eventActive || eventActive.id !== cur.id)) {
      eventActive = cur;
      if (st.phase === 'running') st.phase = 'paused';
      announce('event', `${cur.name} 📅`, `Até às ${hhmm(cur.endSec)}`);
    } else if (!cur && eventActive) {
      const name = eventActive.name;
      eventActive = null;
      announce('eventEnd', `Fim: ${name}`, 'Pronto para retomar o plano');
    }
  }
  function endEventNow() {
    if (!eventActive) return;
    evDismissed[evKey(eventActive.id)] = true;
    checkEvents(); render();
  }
  const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const fmtDur = min => (min >= 60 ? fmtH(min * 60) : `${Math.round(min)} min`);
  function daysLabel(days) {
    const d = [...new Set(days)].sort();
    if (d.length === 7) return 'Todo dia';
    if (d.join() === '1,2,3,4,5') return 'Seg–Sex';
    return d.length ? d.map(i => WD[i]).join(', ') : 'nenhum dia';
  }
  const refDay = e => Number(String(e.ref || '').split('-')[2]) || new Date().getDate();
  function evFreq(e) {
    if (e.every === 'm') return `Todo dia ${refDay(e)}`;
    const days = daysLabel(e.days || []);
    return Number(e.every) > 1 ? `A cada ${e.every} sem. · ${days}` : days;
  }
  const evSummary = e => `${evFreq(e)} · ${e.start} · ${fmtDur(Number(e.durMin) || 0)}`;
  function nextDates(e, n) {
    const out = [], d = new Date();
    d.setHours(12, 0, 0, 0);
    for (let k = 0; k < 800 && out.length < n; k++) { if (occursOn(e, d)) out.push(new Date(d)); d.setDate(d.getDate() + 1); }
    return out;
  }

  // O que vem hoje: "agora" (tarefa, almoço ou agenda) e os próximos compromissos de relógio.
  function dayItems() {
    const n = nowSec(), L = lunchToday();
    let now;
    if (lunchActive && L) now = { time: 'agora', name: 'Almoço', sub: `Volta às ${hhmm(L.endSec)}`, tint: 'lunch', ic: 'utensils', chip: fmtDur(L.dur) };
    else if (eventActive) now = { time: 'agora', name: eventActive.name, sub: `Até às ${hhmm(eventActive.endSec)}`, tint: 'event', ic: 'calendar', chip: fmtDur((eventActive.endSec - eventActive.startSec) / 60) };
    else if (st.phase === 'done') now = { time: 'agora', name: 'Plano concluído', sub: `${cfg.tasks.length} ${cfg.tasks.length > 1 ? 'tarefas' : 'tarefa'}`, tint: 'focus', ic: 'check', chip: fmtH(segs.reduce((x, y) => x + y.dur, 0)) };
    else {
      const seg = segs[st.idx], lab = seg.type === 'break' ? 'Descanso' : 'Foco';
      const sub = st.phase === 'idle' ? `Pronto · ${seg.task + 1} de ${cfg.tasks.length}`
        : st.phase === 'waiting' ? 'Aguardando você iniciar'
        : `${lab}${st.phase === 'paused' ? ' · pausado' : ''} · ${fmtMin(st.left)}`;
      now = { time: 'agora', name: taskName(seg.task), sub, tint: 'focus', ic: 'target', chip: fmtH(slots[seg.task]) };
    }
    const later = [];
    if (L && L.dur > 0 && !lunchActive && L.endSec > n) later.push({ t: L.startSec, time: hhmm(L.startSec), name: 'Almoço', sub: L.over ? 'Ajustado para hoje' : 'Todos os dias', tint: 'lunch', ic: 'utensils', chip: fmtDur(L.dur) });
    eventsToday().forEach(e => {
      if (e.endSec <= n || evDismissed[evKey(e.id)] || (eventActive && eventActive.id === e.id)) return;
      const src = cfg.events.find(x => x.id === e.id);
      later.push({ t: e.startSec, time: hhmm(e.startSec), name: e.name, sub: src ? evFreq(src) : '', tint: 'event', ic: 'calendar', chip: fmtDur((e.endSec - e.startSec) / 60) });
    });
    later.sort((x, y) => x.t - y.t);
    return { now, later };
  }

  // Home: uma linha com o próximo compromisso; tocar abre o dia.
  function updateNextRow() {
    const { later } = dayItems(), row = $('nextRow'), next = later[0];
    row.hidden = !next;
    if (!next) return;
    const k = JSON.stringify([next.name, next.time, later.length]);
    if (row.dataset.k === k) return;
    row.dataset.k = k;
    const more = later.length - 1, kids = [svgIcon(next.ic), el('b', null, next.name), el('span', 'when', next.time), el('span', 'sp')];
    if (more > 0) kids.push(el('span', 'chip', `+${more} hoje`));
    kids.push(svgIcon('chevR'));
    row.replaceChildren(...kids);
  }

  function dayItem(it, isNow) {
    const r = el('div', 'ditem' + (isNow ? ' now' : ''));
    const card = el('div', 'dcard'), ico = el('span', 'dico t-' + it.tint), tx = el('div', 'dtxt');
    ico.append(svgIcon(it.ic)); tx.append(el('b', null, it.name), el('small', null, it.sub));
    card.append(ico, tx, el('span', 'chip', it.chip));
    r.append(el('time', null, it.time), card);
    return r;
  }
  function renderDay() {
    const { now, later } = dayItems();
    const pages = Math.max(1, Math.ceil(later.length / PAGE));
    pg.day = Math.min(pg.day, pages - 1);
    const key = JSON.stringify([now, later, pg.day]);
    if ($('day').dataset.k === key) return;
    $('day').dataset.k = key;
    const ds = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    $('dayDate').textContent = ds.charAt(0).toUpperCase() + ds.slice(1);
    $('dayNow').replaceChildren(dayItem(now, true));
    const slice = later.slice(pg.day * PAGE, pg.day * PAGE + PAGE);
    $('dayLater').replaceChildren(...(slice.length ? slice.map(it => dayItem(it, false)) : [el('div', 'empty', 'Nada mais agendado hoje.')]));
    const P = $('dayPips');
    P.hidden = pages <= 1;
    P.replaceChildren(...Array.from({ length: pages }, (_, i) => { const b = el('button', i === pg.day ? 'on' : ''); b.type = 'button'; b.title = `Página ${i + 1}`; b.addEventListener('click', () => { pg.day = i; renderDay(); fitPanel(); }); return b; }));
  }

  let lunchOpen = false;   // controles de ajuste abertos manualmente (durante o almoço abrem sozinhos)
  function updateLunchRow() {
    const L = lunchToday(), row = $('lunchRow');
    row.hidden = !L;
    if (!L) return;
    const n = nowSec(), started = n >= L.startSec, finished = n >= L.endSec;
    const open = lunchOpen || lunchActive;
    const lt = `${hhmm(L.startSec)}–${hhmm(L.endSec)}|${L.over}`;
    if ($('lunchTxt').dataset.k !== lt) {
      $('lunchTxt').dataset.k = lt;
      $('lunchTxt').replaceChildren(svgIcon('utensils'), document.createTextNode(`Almoço ${hhmm(L.startSec)}–${hhmm(L.endSec)}`));
      if (L.over) { const s = document.createElement('small'); s.textContent = '· hoje'; $('lunchTxt').append(s); }
    }
    $('lunchCtl').hidden = !open;
    $('lToggle').hidden = lunchActive;
    $('lToggle').classList.toggle('open', lunchOpen);
    $('lToggle').setAttribute('aria-expanded', String(lunchOpen));
    row.querySelectorAll('[data-l]').forEach(b => {
      const shiftsStart = Number(b.dataset.l.split(',')[0]) !== 0;
      b.disabled = shiftsStart ? started : finished;
    });
    $('lNow').hidden = started;
    $('lReset').hidden = !L.over;
  }

  function mainAction() {
    if (lunchActive) { lunchEndNow(); return; }
    if (eventActive) { endEventNow(); return; }
    switch (st.phase) {
      case 'idle': case 'paused': case 'waiting': st.phase = 'running'; break;
      case 'running': st.phase = 'paused'; break;
      case 'done': resetTimer(); break;
    }
    render();
  }

  function skip() {
    if (lunchActive || eventActive) return;
    if (st.phase === 'waiting') { st.phase = 'running'; render(); return; }
    if (st.phase === 'done') return;
    const was = st.phase;
    advance(0);
    if (was === 'paused' && st.phase === 'running') st.phase = 'paused';
    render();
  }

  // ---------- Avisos ----------
  let audioCtx;
  function beep(freqs) {
    try {
      audioCtx = audioCtx || new AudioContext();
      let t = audioCtx.currentTime;
      freqs.forEach(f => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        o.connect(g).connect(audioCtx.destination);
        o.start(t); o.stop(t + 0.3);
        t += 0.32;
      });
    } catch {}
  }
  const SOUNDS = {
    break: [660, 880], focus: [880], waiting: [660, 880, 1100, 880, 1100], done: [523, 659, 784, 1047],
    lunch: [784, 659, 523], lunchEnd: [523, 659, 784, 880],
    event: [698, 880, 698], eventEnd: [523, 659, 784]
  };
  function announce(kind, title, body) {
    if (!sched.active) return;   // dia desligado: sem som nem notificação
    beep(SOUNDS[kind]);
    try { new Notification(title, { body, silent: true }); } catch {}
    window.windget.attention();
  }

  // ---------- Ícone dinâmico (barra de tarefas / bandeja) ----------
  const STATE_VIS = {
    idle:    { icon: 'hourglass', c1: '#4a505c', c2: '#1c1f26', ink: '#fff' },
    focus:   { icon: 'target',    c1: '#cf3d4a', c2: '#7d1a28', ink: '#fff' },
    paused:  { icon: 'pause',     c1: '#7a8190', c2: '#30343e', ink: '#fff' },
    break:   { icon: 'coffee',    c1: '#2a9d6a', c2: '#115238', ink: '#fff' },
    waiting: { icon: 'bell',      c1: '#f6b73c', c2: '#d9890b', ink: '#1f1300' },
    done:    { icon: 'check',     c1: '#6d5bd0', c2: '#2b2268', ink: '#fff' },
    lunch:   { icon: 'utensils',  c1: '#1296d8', c2: '#0a4d78', ink: '#fff' },
    event:   { icon: 'calendar',  c1: '#13a89e', c2: '#0a5c56', ink: '#fff' }
  };
  const BTN_ICON = { '▶': 'play', '⏸': 'pause', '↺': 'reset', '⏩': 'skip' };
  function setMainBtn(str) {
    const b = $('btnMain');
    if (b.dataset.k === str) return;
    b.dataset.k = str;
    const m = str.match(/^(\S+)\s+(.*)$/);
    const ic = m && BTN_ICON[[...m[1]][0]];
    const sp = document.createElement('span'); sp.textContent = m ? m[2] : str;
    b.replaceChildren(...(ic ? [svgIcon(ic), sp] : [sp]));
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  let lastIconKey = '';
  function pushIcon(vis, key, tip) {
    if (key !== lastIconKey) {
      lastIconKey = key;
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, 64, 64);
      const grad = g.createLinearGradient(0, 0, 64, 64);
      grad.addColorStop(0, vis.c1); grad.addColorStop(1, vis.c2);
      g.fillStyle = grad;
      g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
      // glifo de traço desenhado a partir do mesmo conjunto de ícones da interface
      const s = 1.8;
      g.save();
      g.translate(32 - 12 * s, 32 - 12 * s); g.scale(s, s);
      g.strokeStyle = vis.ink; g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round';
      g.stroke(new Path2D(ICONS[vis.icon]));
      g.restore();
      window.windget.setIcon(canvas.toDataURL('image/png'), tip);
    }
  }

  // ---------- Plano em segmentos ----------
  const fmtH = s => {
    const m = Math.round(s / 60);
    return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
  };
  // segundos já feitos na tarefa t (etapas anteriores + parte da etapa atual)
  function taskProgress(t) {
    let e = 0;
    for (let i = 0; i < st.idx; i++) if (segs[i].task === t) e += segs[i].dur;
    const cur = segs[st.idx];
    if (cur && cur.task === t && st.phase !== 'waiting') e += cur.dur - st.left;
    return e;
  }
  function fillSegs(box, ids) {
    if (box.children.length !== ids.length) {
      box.replaceChildren(...ids.map(() => { const s = document.createElement('div'); s.className = 'seg'; s.append(document.createElement('i')); return s; }));
    }
    ids.forEach((t, i) => {
      const s = box.children[i];
      s.style.flex = `${slots[t]} 1 0`;
      s.firstChild.style.width = Math.min(100, (taskProgress(t) / slots[t]) * 100).toFixed(1) + '%';
    });
  }
  function renderPlan() {
    const ids = Object.keys(slots).map(Number);
    fillSegs($('planSegs'), ids); fillSegs($('thinSegs'), ids);
  }

  // ---------- Render ----------
  function visualState() {
    if (lunchActive) return 'lunch';
    if (eventActive) return 'event';
    if (st.phase === 'running') return segs[st.idx].type === 'break' ? 'break' : 'focus';
    return st.phase;
  }

  function render() {
    const vs = visualState();
    const vis = STATE_VIS[vs];
    if ($('card').dataset.state !== vs) {   // "pop" no ícone a cada troca de estado
      const b = $('badge');
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    }
    $('card').dataset.state = vs;
    if ($('badge').dataset.ic !== vis.icon) { $('badge').dataset.ic = vis.icon; $('badge').replaceChildren(svgNode(vis.icon)); }

    const seg = segs[st.idx];
    const name = seg ? taskName(seg.task) : '';
    let phase, sub, next = '', btn;

    if (st.phase === 'done') {
      phase = 'Plano finalizado'; sub = 'Plano finalizado'; btn = '↺ Recomeçar';
      next = `${cfg.tasks.length} tarefa(s) · ${fmtMin(segs.reduce((s, x) => s + x.dur, 0))}`;
    } else if (st.phase === 'waiting') {
      const prev = segs[st.idx - 1];
      phase = `${taskName(prev.task)} concluída`;
      sub = `Iniciar: ${name}`;
      next = `${name} · ${fmtMin(slots[seg.task])} no total`;
      btn = `▶ Iniciar tarefa ${seg.task + 1}`;
    } else {
      const label = seg.type === 'break' ? 'Descanso' : 'Foco';
      const pos = cfg.tasks.length > 1 ? ` · ${seg.task + 1} de ${cfg.tasks.length}` : '';
      phase = st.phase === 'idle' ? 'Pronto' + pos : st.phase === 'paused' ? `${label} · pausado` : label + pos;
      sub = name;
      const after = segs[st.idx + 1];
      if (!after) next = 'Última etapa do plano';
      else if (after.task !== seg.task) next = `Depois: ${taskName(after.task)}`;
      else next = after.type === 'break' ? `Depois: descanso de ${fmtMin(after.dur)}` : 'Depois: volta ao foco';
      btn = st.phase === 'running' ? '⏸ Pausar' : st.phase === 'idle' ? '▶ Iniciar' : '▶ Continuar';
    }

    const lbl = seg && seg.type === 'break' ? 'Descanso' : 'Foco';
    let shown = st.left;
    let tMain = st.phase === 'done' ? 'Tudo concluído' : st.phase === 'waiting' ? sub : name;
    let tTail = st.phase === 'running' || st.phase === 'paused' ? ` · ${lbl}` : '';
    let pillTime = st.phase === 'done' ? '✓' : null;
    let pct = 0;
    if (st.phase === 'done') pct = 100;
    else if (seg && slots[seg.task]) pct = (taskElapsed() / slots[seg.task]) * 100;

    const L = lunchToday();
    if (lunchActive && L) {   // o almoço sobrepõe a exibição do plano
      const n = nowSec();
      phase = `Almoço · volta às ${hhmm(L.endSec)}`;
      sub = `Volta às ${hhmm(L.endSec)}`;
      next = st.phase === 'done' ? 'Plano concluído' : `Plano pausado em: ${name}`;
      btn = '⏩ Encerrar almoço';
      shown = Math.max(0, L.endSec - n);
      tMain = 'Almoço'; tTail = ` · volta ${hhmm(L.endSec)}`;
      pillTime = null;
    }
    else if (eventActive) {   // agenda recorrente sobrepõe a exibição do plano
      phase = `${eventActive.name} · até ${hhmm(eventActive.endSec)}`;
      sub = `Até às ${hhmm(eventActive.endSec)}`;
      next = st.phase === 'done' ? 'Plano concluído' : `Plano pausado em: ${name}`;
      btn = '⏩ Encerrar agenda';
      shown = Math.max(0, eventActive.endSec - nowSec());
      tMain = eventActive.name; tTail = ` · até ${hhmm(eventActive.endSec)}`;
      pillTime = null;
    }
    if (editing) { tMain = detailTitle(); tTail = ''; }
    else if (dayOpen) { tMain = 'Hoje'; tTail = ''; }

    $('phase').textContent = phase;
    $('time').textContent = fmt(shown);
    $('titleMain').textContent = tMain;
    $('titleTail').textContent = tTail;
    $('pillTime').textContent = pillTime || fmt(shown);
    const noteTxt = lunchActive || eventActive ? next : '';
    $('note').textContent = noteTxt; $('note').hidden = !noteTxt;
    setMainBtn(btn);
    $('btnSkip').hidden = $('btnReset').hidden = !!(lunchActive || eventActive);   // durante almoço/agenda só o botão principal

    // navegação: Home, Hoje ou Editor (o título da pílula vira o cabeçalho)
    $('view').hidden = editing || dayOpen; $('day').hidden = editing || !dayOpen; $('editor').hidden = !editing;
    $('btnBack').hidden = !(editing && edDetail); $('badge').hidden = !!(editing && edDetail);
    const hic = editing || dayOpen ? 'x' : 'edit';
    if ($('btnEdit').dataset.i !== hic) {
      $('btnEdit').dataset.i = hic; $('btnEdit').replaceChildren(svgIcon(hic));
      $('btnEdit').title = $('btnEdit').ariaLabel = hic === 'x' ? 'Fechar' : 'Tarefas e configurações';
    }
    renderPlan();
    updateLunchRow();
    updateNextRow();
    if (dayOpen && !editing) renderDay();
    fitPanel();
    saveTimer();

    const tip = `${phase} — ${st.phase === 'done' && !lunchActive && !eventActive ? '' : fmt(shown) + ' · '}${sub}`;
    document.title = tip;
    pushIcon(vis, vs + ':' + st.idx, tip);
  }

  // ---------- Navegação: Home, Hoje e Editor ----------
  let editing = false, draft = null, dayOpen = false;
  let edTab = 'tasks', edDetail = null;   // edDetail: { kind: 'task' | 'agenda' | 'lunch', id }
  const pg = { tasks: 0, agendas: 0, day: 0 };

  // Alturas medidas do conteúdo real: a janela acompanha o que está na tela.
  function editorHeight() { return Math.min(screen.availHeight - 60, EDITOR_H); }
  function panelHeight() {
    const h = $('pill').offsetHeight + ($('day').hidden ? $('view') : $('day')).offsetHeight;
    return h > 60 ? h : EXPANDED.h;
  }
  let lastPanelH = 0;
  function fitPanel() {   // chamado a cada render: o painel cresce/encolhe com o conteúdo
    if (!expanded || editing) return;
    const h = panelHeight();
    if (h !== lastPanelH) { lastPanelH = h; window.windget.resize(EXPANDED.w, h); }
  }

  // ---------- Notch: recolhido (fino) / expandido ----------
  let expanded = false, hovering = false, hoverT;
  const ANIM_MS = 220;
  let classT;
  function applySize(animate) {
    if (!expanded) return window.windget.resize(COLLAPSED.w, COLLAPSED.h, animate);
    const h = editing ? editorHeight() : panelHeight();
    if (!editing) lastPanelH = h;
    window.windget.resize(editing ? EDITOR_W : EXPANDED.w, h, animate);
  }
  function setExpanded(v, force) {
    if (!force && expanded === v) return;
    clearTimeout(classT);
    expanded = v;
    if (v) {
      $('card').classList.add('expanded'); $('card').classList.remove('collapsed');
    } else {
      // ao recolher, mantém o conteúdo (recortado pela janela que encolhe) até a animação acabar
      classT = setTimeout(() => {
        if (expanded) return;
        $('card').classList.remove('expanded'); $('card').classList.add('collapsed');
      }, ANIM_MS);
    }
    applySize();
  }
  const pinned = () => editing || dayOpen;   // editor e Hoje não recolhem sozinhos
  function scheduleCollapse(ms) {
    clearTimeout(hoverT);
    hoverT = setTimeout(() => { if (!hovering && !pinned()) setExpanded(false); }, ms);
  }
  $('card').addEventListener('mouseenter', () => {
    hovering = true; clearTimeout(hoverT);
    hoverT = setTimeout(() => setExpanded(true), 60);
  });
  $('card').addEventListener('mouseleave', () => { hovering = false; clearTimeout(hoverT); if (!pinned()) setExpanded(false); });
  // Arrastar a pílula move o widget pelo topo da tela (e entre monitores); o main segue o cursor.
  let dragged = false;
  $('pill').addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('#tools, #btnBack')) return;
    const pill = $('pill'), x0 = e.screenX, y0 = e.screenY;
    let active = false;
    pill.setPointerCapture(e.pointerId);
    const move = ev => {
      if (!active && Math.hypot(ev.screenX - x0, ev.screenY - y0) > 5) {
        active = true; dragged = true;
        $('card').classList.add('moving');
        window.windget.dragStart();
      }
    };
    const end = () => {
      pill.removeEventListener('pointermove', move);
      pill.removeEventListener('pointerup', end);
      pill.removeEventListener('pointercancel', end);
      if (active) { window.windget.dragEnd(); $('card').classList.remove('moving'); setTimeout(() => { dragged = false; }, 0); }
    };
    pill.addEventListener('pointermove', move);
    pill.addEventListener('pointerup', end);
    pill.addEventListener('pointercancel', end);
  });
  // Clicar na pílula recolhida quando está aguardando já inicia a próxima tarefa
  $('pill').addEventListener('click', e => {
    if (dragged || e.target.closest('#tools, #btnBack')) return;
    if (!expanded && st.phase === 'waiting') mainAction();
  });

  function openDay() {
    if (editing) return;
    dayOpen = true; pg.day = 0; $('day').dataset.k = '';
    $('card').classList.add('dayview');
    render();
    setExpanded(true, true);
  }
  function closeDay() {
    dayOpen = false;
    $('card').classList.remove('dayview');
    render();
    setExpanded(true, true);
    scheduleCollapse(1500);
  }

  // ---------- Editor (abas Tarefas, Agendas, Janela; detalhe em subtela; nada rola) ----------
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (cls, text, onClick) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', onClick); return b; };
  const withIcon = (b, name) => { b.prepend(svgIcon(name)); return b; };
  function toggle(on, onChange) {
    const b = el('button', 'tg' + (on ? ' on' : ''));
    b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!on)); b.append(el('i'));
    b.addEventListener('click', e => { e.stopPropagation(); on = !on; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); onChange(on); });
    return b;
  }
  function pips(total, cur, onPick) {
    const p = el('div', 'pips'); p.hidden = total <= 1;
    for (let i = 0; i < total; i++) { const b = el('button', i === cur ? 'on' : ''); b.type = 'button'; b.title = `Página ${i + 1}`; b.addEventListener('click', () => onPick(i)); p.append(b); }
    return p;
  }
  const numInput = (val, attrs, onInput) => {
    const i = el('input'); i.type = 'number'; Object.assign(i, attrs || {}); i.value = val;
    i.addEventListener('input', () => onInput(i.value === '' ? '' : Number(i.value)));
    return i;
  };
  const textInput = (val, attrs, onInput) => {
    const i = el('input'); i.type = 'text'; Object.assign(i, attrs || {}); i.value = val;
    i.addEventListener('input', () => onInput(i.value));
    return i;
  };
  const stack = (label, ...kids) => { const s = el('div', 'stack'); s.append(el('span', 'lbl', label), ...kids); return s; };
  const info = (icon, text) => { const d = el('div', 'info'); if (icon) d.append(svgIcon(icon)); d.append(el('span', null, text)); return d; };
  function setMsg(t, warn) { const m = $('edMsg'); m.textContent = t || ''; m.classList.toggle('warn', !!warn); }
  const pagesOf = (n, key) => { const pages = Math.max(1, Math.ceil(n / PAGE)); pg[key] = Math.min(pg[key], pages - 1); return pages; };

  function detailTitle() {
    if (!edDetail || !draft) return 'Editar plano';
    if (edDetail.kind === 'lunch') return 'Almoço';
    if (edDetail.kind === 'task') {
      const i = draft.tasks.findIndex(t => t.id === edDetail.id), t = draft.tasks[i];
      return (t && (t.name || '').trim()) || `Tarefa ${i + 1}`;
    }
    const e = draft.events.find(x => x.id === edDetail.id);
    return e ? evName(e) : 'Agenda';
  }

  function openEditor() {
    editing = true; dayOpen = false; $('card').classList.remove('dayview');
    draft = clone(cfg); edTab = 'tasks'; edDetail = null; pg.tasks = 0; pg.agendas = 0;
    $('card').classList.add('editing');
    renderEditor();
    setExpanded(true, true);
  }
  function closeEditor() {
    editing = false; draft = null; edDetail = null;
    $('card').classList.remove('editing');
    render();
    setExpanded(true, true);
    scheduleCollapse(1500);
  }
  function renderEditor() {
    const body = $('edBody');
    body.replaceChildren(); setMsg('');
    $('edTabs').hidden = !!edDetail;
    $('edTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === edTab));
    if (edDetail) ({ task: renderTaskDetail, agenda: renderAgendaDetail, lunch: renderLunchDetail })[edDetail.kind](body);
    else ({ tasks: renderTasksTab, agendas: renderAgendasTab, window: renderWindowTab })[edTab](body);
    render();   // atualiza o cabeçalho (voltar + nome)
  }
  const openDetail = (kind, id) => { edDetail = { kind, id }; renderEditor(); };

  // ---- Tarefas
  let tmEls = {};
  function refreshTasks() {
    const sum = draft.tasks.reduce((s, t) => s + (Number(t.pct) || 0), 0), total = Number(draft.totalMin) || 0;
    const bar = $('prevBar');
    if (bar) bar.replaceChildren();
    draft.tasks.forEach((t, i) => {
      const pct = Number(t.pct) || 0, m = sum ? Math.round((total * pct) / sum) : 0;
      if (tmEls[i]) tmEls[i].textContent = fmtH(m * 60);
      if (bar && pct > 0) {   // prévia proporcional do dia, com a cor de cada tarefa
        const s = el('span', null, fmtH(m * 60));
        s.style.flex = `${pct} 1 0`; s.style.background = TASK_COLORS[i % TASK_COLORS.length];
        s.title = (t.name || '').trim() || `Tarefa ${i + 1}`;
        bar.append(s);
      }
    });
    setMsg(sum === 100 ? '' : `Soma das tarefas: ${sum}%. O tempo será redistribuído proporcionalmente.`, sum !== 100);
  }
  function renderTasksTab(body) {
    tmEls = {};
    const top = el('div', 'inline'), num = el('span', 'num');
    num.append(numInput(draft.totalMin, { min: 1, step: 5 }, v => { draft.totalMin = v; refreshTasks(); }), el('small', null, 'min'));
    top.append(el('span', null, 'Tempo total do dia'), num);
    const bar = el('div'); bar.id = 'prevBar';
    const rows = el('div'); rows.id = 'taskRows';
    const pages = pagesOf(draft.tasks.length, 'tasks');
    draft.tasks.slice(pg.tasks * PAGE, pg.tasks * PAGE + PAGE).forEach((t, k) => {
      const i = pg.tasks * PAGE + k;
      const row = el('div', 'lrow'); row.dataset.i = i; row.title = 'Editar tarefa';
      const grip = el('span', 'grip'); for (let j = 0; j < 6; j++) grip.append(el('i'));
      grip.title = 'Arraste para mudar a ordem';
      grip.addEventListener('pointerdown', e => startDrag(e, row, grip));
      grip.addEventListener('click', e => e.stopPropagation());
      const dot = el('span', 'dot'); dot.style.background = TASK_COLORS[i % TASK_COLORS.length];
      const chip = el('span', 'chip'); tmEls[i] = chip;
      row.append(grip, dot, el('span', 'nm', (t.name || '').trim() || `Tarefa ${i + 1}`), chip, svgIcon('chevR'));
      row.addEventListener('click', () => openDetail('task', t.id));
      rows.append(row);
    });
    const add = withIcon(btn('ghost', 'Nova tarefa', () => {
      const t = { id: newId(), name: `Tarefa ${draft.tasks.length + 1}`, pct: 0, workMin: 50, breakMin: 10 };
      draft.tasks.push(t); pg.tasks = Math.floor((draft.tasks.length - 1) / PAGE); openDetail('task', t.id);
    }), 'plus');
    body.append(top, bar, rows, add, pips(pages, pg.tasks, i => { pg.tasks = i; renderEditor(); }));
    refreshTasks();
  }
  // Arrastar pela alça reordena as tarefas da página (a ordem do plano segue a ordem da lista).
  let dragMoved = false;
  function startDrag(e, row, grip) {
    if (e.button !== 0) return;
    e.preventDefault();
    const list = $('taskRows');
    grip.setPointerCapture(e.pointerId);
    row.classList.add('dragging'); dragMoved = false;
    const move = ev => {
      const rows = [...list.children].filter(r => r !== row);
      const next = rows.find(r => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
      if (next) { if (row.nextSibling !== next) { list.insertBefore(row, next); dragMoved = true; } }
      else if (list.lastChild !== row) { list.append(row); dragMoved = true; }
    };
    const end = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
      const order = [...list.children].map(r => Number(r.dataset.i));
      const sorted = order.slice().sort((a, b) => a - b);
      if (order.some((v, k) => v !== sorted[k])) { const moved = order.map(i => draft.tasks[i]); draft.tasks.splice(pg.tasks * PAGE, moved.length, ...moved); }
      renderEditor();
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  }
  function renderTaskDetail(body) {
    const t = draft.tasks.find(x => x.id === edDetail.id);
    if (!t) { edDetail = null; return renderTasksTab(body); }
    const sum = el('div', 'info');
    const refreshSum = () => {
      const all = draft.tasks.reduce((s, x) => s + (Number(x.pct) || 0), 0), total = Number(draft.totalMin) || 0;
      const m = all ? Math.round((total * (Number(t.pct) || 0)) / all) : 0, w = Number(t.workMin) || 0, b = Number(t.breakMin) || 0;
      const cycles = w > 0 && b > 0 ? Math.ceil(m / (w + b)) : 0;
      sum.textContent = `${fmtH(m * 60)} no dia` + (cycles ? ` · ${cycles} ${cycles > 1 ? 'ciclos' : 'ciclo'} de foco + descanso` : ' · sem descansos');
    };
    const tiles = el('div', 'tiles');
    [['% do dia', 'pct', '%'], ['Foco', 'workMin', 'min'], ['Descanso', 'breakMin', 'min']].forEach(([label, key, unit]) => {
      const tile = el('div', 'tile'), v = el('div', 'v');
      v.append(numInput(t[key], { min: 0 }, val => { t[key] = val; refreshSum(); }), el('small', null, unit));
      tile.append(el('span', 'lbl', label), v); tiles.append(tile);
    });
    const del = withIcon(btn('danger', 'Remover tarefa', () => { draft.tasks.splice(draft.tasks.indexOf(t), 1); edDetail = null; renderEditor(); }), 'trash');
    del.disabled = draft.tasks.length <= 1;
    body.append(stack('Nome', textInput(t.name, { placeholder: 'Nome', maxLength: 40 }, v => { t.name = v; $('titleMain').textContent = detailTitle(); })), tiles, sum, del);
    refreshSum();
  }

  // ---- Agendas (o almoço é a primeira)
  const agItems = () => [{ kind: 'lunch' }, ...draft.events.map(e => ({ kind: 'agenda', e }))];
  function renderAgendasTab(body) {
    const items = agItems(), pages = pagesOf(items.length, 'agendas');
    const rows = el('div'); rows.id = 'agRows';
    items.slice(pg.agendas * PAGE, pg.agendas * PAGE + PAGE).forEach(it => {
      const lunch = it.kind === 'lunch', e = it.e;
      const on = lunch ? !!draft.lunch.enabled : e.enabled !== false;
      const row = el('div', 'lrow two' + (on ? '' : ' off')), ico = el('span', 'dico ' + (lunch ? 't-lunch' : 't-event')), tx = el('div', 'tx');
      ico.append(svgIcon(lunch ? 'utensils' : 'calendar'));
      tx.append(el('b', null, lunch ? 'Almoço' : evName(e)), el('small', null, lunch ? `${draft.lunch.start} · ${fmtDur(Number(draft.lunch.durMin) || 0)} · todo dia` : evSummary(e)));
      row.append(ico, tx, toggle(on, v => { if (lunch) draft.lunch.enabled = v; else e.enabled = v; row.classList.toggle('off', !v); }), svgIcon('chevR'));
      row.addEventListener('click', () => openDetail(lunch ? 'lunch' : 'agenda', lunch ? 'lunch' : e.id));
      rows.append(row);
    });
    const add = withIcon(btn('ghost', 'Nova agenda', () => {
      const e = { id: newId(), name: 'Daily', start: '09:00', durMin: 15, days: [1, 2, 3, 4, 5], every: 1, ref: isoToday(), enabled: true };
      draft.events.push(e); pg.agendas = Math.floor(draft.events.length / PAGE); openDetail('agenda', e.id);
    }), 'plus');
    body.append(rows, add, pips(pages, pg.agendas, i => { pg.agendas = i; renderEditor(); }));
  }
  function renderAgendaDetail(body) {
    const e = draft.events.find(x => x.id === edDetail.id);
    if (!e) { edDetail = null; return renderAgendasTab(body); }
    const fields = el('div', 'fields'), nm = textInput(e.name, { placeholder: 'Nome (ex.: Daily)', maxLength: 40 }, v => { e.name = v; $('titleMain').textContent = detailTitle(); });
    nm.parentNode; const nmWrap = el('div', 'grow'); nmWrap.append(nm);
    const time = el('input'); Object.assign(time, { type: 'time', value: e.start, title: 'Horário de início' });
    time.addEventListener('input', () => { if (time.value) e.start = time.value; refreshNext(); });
    const dur = el('span', 'num');
    dur.append(numInput(e.durMin, { min: 1, title: 'Duração em minutos' }, v => { e.durMin = v; }), el('small', null, 'min'));
    fields.append(nmWrap, time, dur);

    const freq = el('div', 'freq');
    [[1, 'Semanal'], [2, '2 sem.'], [3, '3 sem.'], ['m', 'Mensal']].forEach(([v, label]) => {
      const b = btn(v === e.every ? 'on' : '', label, () => { e.every = v; renderEditor(); });
      freq.append(b);
    });
    const dd = el('div', 'dd');
    DAYS.forEach((d, k) => {
      const b = btn(e.days.includes(k) ? 'on' : '', d, () => {
        e.days = e.days.includes(k) ? e.days.filter(x => x !== k) : [...e.days, k];
        b.classList.toggle('on', e.days.includes(k)); refreshNext();
      });
      b.title = DAY_NAMES[k]; dd.append(b);
    });
    const ref = el('input'); Object.assign(ref, { type: 'date', value: e.ref });
    ref.style.width = '150px';
    ref.addEventListener('input', () => { if (ref.value) { e.ref = ref.value; refreshNext(); } });
    const first = el('div', 'inline');
    first.append(el('span', null, e.every === 'm' ? 'Primeiro dia' : 'Primeira ocorrência'), ref);
    const next = info('calendar', '');
    function refreshNext() {
      const ds = e.days.length || e.every === 'm' ? nextDates(e, 3) : [];
      next.lastChild.textContent = ds.length ? 'Próximas: ' + ds.map(d => `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`).join(' · ') : 'Escolha ao menos um dia da semana.';
    }
    const del = withIcon(btn('danger', 'Remover agenda', () => { draft.events.splice(draft.events.indexOf(e), 1); edDetail = null; renderEditor(); }), 'trash');
    body.append(fields, stack('Repetir', freq));
    if (e.every !== 'm') body.append(stack('Dias da semana', dd));
    if (e.every !== 1) body.append(first);
    body.append(next, del);
    refreshNext();
  }
  function renderLunchDetail(body) {
    const L = draft.lunch;
    const time = el('input'); Object.assign(time, { type: 'time', value: L.start });
    time.addEventListener('input', () => { if (time.value) L.start = time.value; });
    const fields = el('div', 'fields'), a = el('div', 'grow'), b = el('div', 'grow');
    a.append(stack('Início', time)); time.style.width = '100%';
    b.append(stack('Duração (min)', numInput(L.durMin, { min: 0, step: 5 }, v => { L.durMin = v; })));
    fields.append(a, b);
    body.append(fields, info('utensils', 'Todos os dias. Para mexer só no dia de hoje, use "Ajustar almoço" na tela Hoje.'));
  }

  // ---- Janela
  function renderWindowTab(body) {
    const op = el('div', 'card2'), head = el('div', 'head'), val = el('span', 'val', ui.opacity + '%');
    head.append(svgIcon('sun'), el('span', null, 'Opacidade'), val);
    const range = el('input'); Object.assign(range, { type: 'range', min: 40, max: 100, step: 5, value: ui.opacity });
    range.addEventListener('input', () => { ui.opacity = Number(range.value); val.textContent = ui.opacity + '%'; save(UI_KEY, ui); window.windget.setOpacity(ui.opacity / 100); });
    op.append(head, range);
    const top = el('div', 'card2 row'), tx = el('div'); tx.style.flex = '1';
    tx.append(el('b', null, 'Manter sempre no topo'), el('small', null, 'Fica acima das outras janelas'));
    top.append(svgIcon('pin'), tx, toggle(ui.onTop, v => { ui.onTop = v; save(UI_KEY, ui); window.windget.setOnTop(v); }));
    top.firstChild.style.fontSize = '18px';
    body.append(op, top, scheduleCard());
  }
  function scheduleCard() {
    const card = el('div', 'card2'), head = el('div', 'head');
    head.append(svgIcon('calendar'), el('span', null, 'Dias de funcionamento'));
    const dd = el('div', 'dd');
    DAYS.forEach((d, k) => {
      const b = btn(sched.days.includes(k) ? 'on' : '', d, () => {
        window.windget.setScheduleDays(sched.days.includes(k) ? sched.days.filter(x => x !== k) : [...sched.days, k]);
      });
      b.title = DAY_NAMES[k]; dd.append(b);
    });
    const hint = el('small', null, 'O widget só abre e avisa nesses dias.');
    const now = el('div', 'row2');
    const tx = el('div'); tx.style.flex = '1';
    tx.append(el('b', null, 'Ativo hoje'), el('small', null, sched.manual ? (sched.active ? 'Ligado manualmente, só hoje' : 'Desligado manualmente, só hoje') : sched.scheduled ? 'Dia agendado' : 'Fora dos dias agendados'));
    now.append(tx, toggle(sched.active, v => window.windget.setActiveToday(v)));
    card.append(head, dd, hint, now);
    return card;
  }

  function goTasks(msg) { edTab = 'tasks'; edDetail = null; renderEditor(); setMsg(msg, true); }
  function saveEditor() {
    const total = Number(draft.totalMin);
    if (!(total >= 1)) return goTasks('Informe um tempo total válido (≥ 1 min).');
    const clean = draft.tasks.map((t, i) => ({
      id: t.id || newId(),
      name: (t.name || '').trim() || `Tarefa ${i + 1}`,
      pct: Math.max(0, Number(t.pct) || 0),
      workMin: Math.max(0, Number(t.workMin) || 0),
      breakMin: Math.max(0, Number(t.breakMin) || 0)
    }));
    if (!clean.some(t => t.pct > 0)) return goTasks('Pelo menos uma tarefa precisa ter % maior que 0.');
    const lunch = {
      enabled: !!draft.lunch.enabled,
      start: /^\d{1,2}:\d{2}$/.test(draft.lunch.start) ? draft.lunch.start : '12:00',
      durMin: Math.max(0, Number(draft.lunch.durMin) || 0)
    };
    const events = draft.events.map(e => ({
      id: e.id || newId(),
      name: (e.name || '').trim() || 'Agenda',
      start: /^\d{1,2}:\d{2}$/.test(e.start) ? e.start : '09:00',
      durMin: Math.max(1, Number(e.durMin) || 15),
      days: [...new Set(e.days)].filter(d => d >= 0 && d <= 6).sort(),
      every: e.every === 'm' ? 'm' : [1, 2, 3].includes(Number(e.every)) ? Number(e.every) : 1,
      ref: /^\d{4}-\d{2}-\d{2}$/.test(e.ref) ? e.ref : isoToday(),
      enabled: e.enabled !== false
    }));
    const planKey = (tt, tot) => JSON.stringify({ totalMin: tot, tasks: tt.slice().sort((a, b) => (a.id < b.id ? -1 : 1)) });
    const planChanged = planKey(cfg.tasks, cfg.totalMin) !== planKey(clean, total);
    const reordered = !planChanged && cfg.tasks.some((t, i) => t.id !== clean[i].id);
    const snap = reordered ? snapshotElapsed() : null;
    const lunchChanged = JSON.stringify(cfg.lunch) !== JSON.stringify(lunch);
    cfg = { totalMin: total, tasks: clean, lunch, events };
    save(CFG_KEY, cfg);
    if (lunchChanged) { dayOv = {}; save(LUNCH_DAY_KEY, dayOv); }   // novo padrão vale já hoje
    if (planChanged) resetTimer();                                  // só mexer no almoço/agendas não zera o timer
    else if (reordered) restoreAfterReorder(snap);                  // só reordenar mantém o progresso de cada tarefa
    checkLunch(); checkEvents();
    closeEditor();
  }

  // ---------- Eventos ----------
  $('btnMain').addEventListener('click', mainAction);
  $('btnSkip').addEventListener('click', skip);
  $('btnReset').addEventListener('click', () => { resetTimer(); render(); });
  $('btnEdit').addEventListener('click', () => (editing ? closeEditor() : dayOpen ? closeDay() : openEditor()));
  $('btnBack').addEventListener('click', () => { edDetail = null; renderEditor(); });
  $('nextRow').addEventListener('click', openDay);
  $('edTabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) { edTab = b.dataset.tab; renderEditor(); } });
  $('lunchRow').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.l) { const [s, d] = b.dataset.l.split(',').map(Number); adjustLunch(s, d); }
    else if (b.id === 'lToggle') { lunchOpen = !lunchOpen; render(); }
    else if (b.id === 'lNow') lunchStartNow();
    else if (b.id === 'lReset') lunchResetToday();
  });
  $('btnCancel').addEventListener('click', closeEditor);
  $('btnSave').addEventListener('click', saveEditor);
  window.windget.onSchedule(v => { sched = v; if (editing && edTab === 'window' && !edDetail) renderEditor(); });
  window.windget.onOnTop(v => { ui.onTop = v; save(UI_KEY, ui); if (editing && edTab === 'window' && !edDetail) renderEditor(); });

  // ---------- Início ----------
  mountIcons();
  resetTimer();
  restoreTimer();
  window.windget.setOpacity(ui.opacity / 100);
  window.windget.setOnTop(ui.onTop);
  window.windget.getSchedule().then(v => { sched = v; });
  applySize(false);
  checkLunch(); checkEvents();
  render();

  let last = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = ((now - last) / 1000) * SPEED;
    last = now;
    checkLunch(); checkEvents();
    if (st.phase === 'running') { tick(dt); render(); }
    else if (lunchActive || eventActive) render();
    else { updateLunchRow(); updateNextRow(); if (dayOpen) renderDay(); }
  }, 250);

  // Gancho para testes manuais (inspecionar via DevTools)
  window.__windget = {
    get st() { return st; }, get segs() { return segs; },
    set(patch) { Object.assign(st, patch); render(); },   // força um estado para capturas de tela
    expand(v) { hovering = v; setExpanded(v, true); },
    openDay, openEditor, closeDay, get draft() { return draft; },
    nav(tab, detail) { edTab = tab || edTab; edDetail = detail || null; if (editing) renderEditor(); }
  };
})();
