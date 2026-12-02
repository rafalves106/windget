(function () {
  const $ = id => document.getElementById(id);
  const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1;
  const CFG_KEY = 'windget.cfg';
  const UI_KEY = 'windget.ui';
  const COLLAPSED = { w: 300, h: 40 };
  const EXPANDED = { w: 320, h: 320 };   // altura real é medida do conteúdo (ver panelHeight)
  const TASK_COLORS = ['#cf3d4a', '#7b6be0', '#2a9d6a', '#e08a2e', '#2a8fd0', '#c24a9e'];
  const EDITOR_W = 420;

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
    chevron: 'M6 9l6 6 6-6'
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
    lunch: { enabled: true, start: '12:00', durMin: 60 }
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
  let ui = Object.assign(clone(DEFAULT_UI), load(UI_KEY, DEFAULT_UI));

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
  const planSig = () => JSON.stringify({ totalMin: cfg.totalMin, tasks: cfg.tasks });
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
    switch (st.phase) {
      case 'idle': case 'paused': case 'waiting': st.phase = 'running'; break;
      case 'running': st.phase = 'paused'; break;
      case 'done': resetTimer(); break;
    }
    render();
  }

  function skip() {
    if (lunchActive) return;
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
    lunch: [784, 659, 523], lunchEnd: [523, 659, 784, 880]
  };
  function announce(kind, title, body) {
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
    lunch:   { icon: 'utensils',  c1: '#1296d8', c2: '#0a4d78', ink: '#fff' }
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
  function renderPlan(curTask) {
    const ids = Object.keys(slots).map(Number);
    fillSegs($('planSegs'), ids); fillSegs($('thinSegs'), ids);
    const d = $('planDur');
    if (d.children.length !== ids.length) d.replaceChildren(...ids.map(() => document.createElement('span')));
    ids.forEach((t, i) => {
      const sp = d.children[i];
      sp.style.flex = `${slots[t]} 1 0`;
      sp.textContent = fmtH(slots[t]);
      sp.title = taskName(t);
      sp.classList.toggle('cur', t === curTask);
    });
  }

  // ---------- Render ----------
  function visualState() {
    if (lunchActive) return 'lunch';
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
    if (editing) { tMain = 'Editar plano'; tTail = ''; }

    $('phase').textContent = phase;
    $('time').textContent = fmt(shown);
    $('sub').textContent = sub;
    $('titleMain').textContent = tMain;
    $('titleTail').textContent = tTail;
    $('pillTime').textContent = pillTime || fmt(shown);
    $('next').textContent = next;
    setMainBtn(btn);
    $('btnSkip').disabled = lunchActive;
    $('pTask').style.width = pct.toFixed(1) + '%';
    // rótulos do progresso da tarefa e resumo do plano
    const total = segs.reduce((s, x) => s + x.dur, 0);
    const remaining = st.phase === 'done' ? 0 : st.left + segs.slice(st.idx + 1).reduce((s, x) => s + x.dur, 0);
    const ntasks = Object.keys(slots).length;
    if (st.phase === 'done') { $('lblEl').textContent = fmtH(total); $('lblTot').textContent = fmtH(total); }
    else if (seg) { $('lblEl').textContent = fmtH(taskProgress(seg.task)); $('lblTot').textContent = fmtH(slots[seg.task]); }
    $('planSum').textContent = lunchActive ? 'Plano pausado'
      : st.phase === 'done' ? `Concluído em ${fmtH(total)}`
      : st.phase === 'idle' ? `${ntasks} ${ntasks > 1 ? 'tarefas' : 'tarefa'} · ${fmtH(total)}`
      : `Restam ${fmtH(remaining)}`;
    renderPlan(st.phase === 'done' ? -1 : (seg ? seg.task : -1));
    updateLunchRow();
    fitPanel();
    saveTimer();

    const tip = `${phase} — ${st.phase === 'done' && !lunchActive ? '' : fmt(shown) + ' · '}${sub}`;
    document.title = tip;
    pushIcon(vis, vs + ':' + st.idx, tip);
  }

  // ---------- Editor ----------
  let editing = false, draft = null;

  // Alturas medidas do conteúdo real: a janela acompanha o que está na tela.
  function measure(el) {
    const prev = el.style.flex; el.style.flex = 'none';
    const h = el.offsetHeight; el.style.flex = prev;
    return h;
  }
  function editorHeight() {
    return Math.min(screen.availHeight - 60, $('pill').offsetHeight + measure($('editor')) + 4);
  }
  function panelHeight() {
    const h = $('pill').offsetHeight + $('view').offsetHeight;
    return h > 60 ? h : EXPANDED.h;
  }
  let lastPanelH = 0;
  function fitPanel() {   // chamado a cada render: o painel cresce/encolhe com o conteúdo (ex.: ajustes do almoço)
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
  function scheduleCollapse(ms) {
    clearTimeout(hoverT);
    hoverT = setTimeout(() => { if (!hovering && !editing) setExpanded(false); }, ms);
  }
  $('card').addEventListener('mouseenter', () => {
    hovering = true; clearTimeout(hoverT);
    hoverT = setTimeout(() => setExpanded(true), 60);
  });
  $('card').addEventListener('mouseleave', () => { hovering = false; clearTimeout(hoverT); if (!editing) setExpanded(false); });
  // Arrastar a pílula move o widget pelo topo da tela (e entre monitores); o main segue o cursor.
  let dragged = false;
  $('pill').addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('#tools')) return;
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
    if (dragged || e.target.closest('#tools')) return;
    if (!expanded && st.phase === 'waiting') mainAction();
  });

  function openEditor() {
    editing = true;
    draft = clone(cfg);
    $('totalMin').value = draft.totalMin;
    $('opacity').value = ui.opacity;
    $('opVal').textContent = ui.opacity + '%';
    $('onTop').checked = ui.onTop;
    $('card').classList.add('editing');
    $('lunchOn').checked = !!draft.lunch.enabled;
    $('lunchStart').value = draft.lunch.start;
    $('lunchDur').value = draft.lunch.durMin;
    renderRows();
    $('view').hidden = true; $('editor').hidden = false;
    render();
    setExpanded(true, true);
  }

  function closeEditor() {
    editing = false; draft = null;
    $('card').classList.remove('editing');
    $('editor').hidden = true; $('view').hidden = false;
    render();
    setExpanded(true, true);
    scheduleCollapse(1500);
  }

  function updateHint() {
    const sum = draft.tasks.reduce((s, t) => s + (Number(t.pct) || 0), 0);
    const total = Number(draft.totalMin) || 0;
    const bar = $('prevBar'); bar.replaceChildren();
    draft.tasks.forEach((t, i) => {
      const pct = Number(t.pct) || 0;
      const m = sum ? Math.round((total * pct) / sum) : 0;
      if (tmEls[i]) tmEls[i].textContent = fmtH(m * 60);
      if (pct > 0) {   // prévia proporcional do dia, com a cor de cada tarefa
        const s = document.createElement('span');
        s.style.flex = `${pct} 1 0`; s.style.background = TASK_COLORS[i % TASK_COLORS.length];
        s.textContent = fmtH(m * 60); s.title = (t.name || '').trim() || `Tarefa ${i + 1}`;
        bar.append(s);
      }
    });
    const n = draft.tasks.length;
    $('prevSum').textContent = `${n} ${n > 1 ? 'tarefas' : 'tarefa'} · ${fmtH(total * 60)}`;
    const el = $('pctHint');
    el.textContent = sum === 100 ? 'Soma das tarefas: 100%' : `Soma das tarefas: ${sum}%. O tempo será redistribuído proporcionalmente.`;
    el.classList.toggle('warn', sum !== 100);
  }

  let tmEls = [];
  function renderRows() {
    const list = $('taskList');
    list.textContent = '';
    tmEls = [];
    draft.tasks.forEach((t, i) => {
      const row = document.createElement('div');
      row.className = 'trow';
      const mk = (type, val, key, attrs) => {
        const inp = document.createElement('input');
        inp.type = type; inp.value = val;
        Object.assign(inp, attrs || {});
        inp.addEventListener('input', () => {
          t[key] = type === 'number' ? (inp.value === '' ? '' : Number(inp.value)) : inp.value;
          updateHint();
        });
        return inp;
      };
      const del = document.createElement('button');
      del.append(svgIcon('x')); del.title = 'Remover tarefa'; del.setAttribute('aria-label', 'Remover tarefa');
      const tm = document.createElement('span'); tm.className = 'tm'; tmEls.push(tm);
      del.addEventListener('click', () => {
        if (draft.tasks.length <= 1) return;
        draft.tasks.splice(i, 1); renderRows(); applySize();
      });
      const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = TASK_COLORS[i % TASK_COLORS.length];
      dot.title = 'Arraste para mudar a ordem';
      row.dataset.i = i;
      dot.addEventListener('pointerdown', e => startDrag(e, row, dot));
      row.append(
        dot,
        mk('text', t.name, 'name', { placeholder: 'Nome', maxLength: 40 }),
        mk('number', t.pct, 'pct', { min: 0, max: 100, title: '% do tempo total' }),
        mk('number', t.workMin, 'workMin', { min: 0, title: 'Minutos de foco antes de cada descanso (0 = sem descanso)' }),
        mk('number', t.breakMin, 'breakMin', { min: 0, title: 'Minutos de descanso' }),
        tm,
        del
      );
      list.append(row);
    });
    updateHint();
  }

  // Arrastar pela bolinha de cor reordena as tarefas (a ordem do plano segue a ordem da lista).
  function startDrag(e, row, dot) {
    if (e.button !== 0) return;
    e.preventDefault();
    const list = $('taskList');
    dot.setPointerCapture(e.pointerId);
    row.classList.add('dragging');
    const move = ev => {
      const rows = [...list.children].filter(r => r !== row);
      const next = rows.find(r => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
      if (next) { if (row.nextSibling !== next) list.insertBefore(row, next); }
      else if (list.lastChild !== row) list.append(row);
    };
    const end = () => {
      dot.removeEventListener('pointermove', move);
      dot.removeEventListener('pointerup', end);
      dot.removeEventListener('pointercancel', end);
      const order = [...list.children].map(r => Number(r.dataset.i));
      if (order.some((v, k) => v !== k)) draft.tasks = order.map(k => draft.tasks[k]);
      renderRows();
    };
    dot.addEventListener('pointermove', move);
    dot.addEventListener('pointerup', end);
    dot.addEventListener('pointercancel', end);
  }

  function saveEditor() {
    const total = Number($('totalMin').value);
    draft.totalMin = total;
    if (!(total >= 1)) { $('pctHint').textContent = 'Informe um tempo total válido (≥ 1 min).'; $('pctHint').classList.add('warn'); return; }
    const clean = draft.tasks.map((t, i) => ({
      id: t.id || newId(),
      name: (t.name || '').trim() || `Tarefa ${i + 1}`,
      pct: Math.max(0, Number(t.pct) || 0),
      workMin: Math.max(0, Number(t.workMin) || 0),
      breakMin: Math.max(0, Number(t.breakMin) || 0)
    }));
    if (!clean.some(t => t.pct > 0)) { $('pctHint').textContent = 'Pelo menos uma tarefa precisa ter % maior que 0.'; $('pctHint').classList.add('warn'); return; }
    const lunch = {
      enabled: $('lunchOn').checked,
      start: /^\d{1,2}:\d{2}$/.test($('lunchStart').value) ? $('lunchStart').value : '12:00',
      durMin: Math.max(0, Number($('lunchDur').value) || 0)
    };
    const planKey = (tt, tot) => JSON.stringify({ totalMin: tot, tasks: tt.slice().sort((a, b) => (a.id < b.id ? -1 : 1)) });
    const planChanged = planKey(cfg.tasks, cfg.totalMin) !== planKey(clean, total);
    const reordered = !planChanged && cfg.tasks.some((t, i) => t.id !== clean[i].id);
    const snap = reordered ? snapshotElapsed() : null;
    const lunchChanged = JSON.stringify(cfg.lunch) !== JSON.stringify(lunch);
    cfg = { totalMin: total, tasks: clean, lunch };
    save(CFG_KEY, cfg);
    if (lunchChanged) { dayOv = {}; save(LUNCH_DAY_KEY, dayOv); }   // novo padrão vale já hoje
    if (planChanged) resetTimer();                                  // só mexer no almoço não zera o timer
    else if (reordered) restoreAfterReorder(snap);                  // só reordenar mantém o progresso de cada tarefa
    checkLunch();
    closeEditor();
    render();
  }

  // ---------- Eventos ----------
  $('btnMain').addEventListener('click', mainAction);
  $('btnSkip').addEventListener('click', skip);
  $('btnReset').addEventListener('click', () => { resetTimer(); render(); });
  $('btnEdit').addEventListener('click', () => (editing ? closeEditor() : openEditor()));
  $('btnAdd').addEventListener('click', () => {
    draft.tasks.push({ id: newId(), name: `Tarefa ${draft.tasks.length + 1}`, pct: 0, workMin: 50, breakMin: 10 });
    renderRows(); applySize();
    $('editor').scrollTop = $('editor').scrollHeight;
  });
  $('lunchRow').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.l) { const [s, d] = b.dataset.l.split(',').map(Number); adjustLunch(s, d); }
    else if (b.id === 'lToggle') { lunchOpen = !lunchOpen; render(); }
    else if (b.id === 'lNow') lunchStartNow();
    else if (b.id === 'lReset') lunchResetToday();
  });
  $('btnCancel').addEventListener('click', closeEditor);
  $('btnSave').addEventListener('click', saveEditor);
  $('totalMin').addEventListener('input', e => { if (draft) { draft.totalMin = Number(e.target.value); updateHint(); } });
  $('opacity').addEventListener('input', e => {
    ui.opacity = Number(e.target.value); $('opVal').textContent = ui.opacity + '%'; save(UI_KEY, ui); window.windget.setOpacity(ui.opacity / 100);
  });
  $('onTop').addEventListener('change', e => { ui.onTop = e.target.checked; save(UI_KEY, ui); window.windget.setOnTop(ui.onTop); });
  window.windget.onOnTop(v => { ui.onTop = v; save(UI_KEY, ui); $('onTop').checked = v; });

  // ---------- Início ----------
  mountIcons();
  resetTimer();
  restoreTimer();
  window.windget.setOpacity(ui.opacity / 100);
  window.windget.setOnTop(ui.onTop);
  applySize(false);
  checkLunch();
  render();

  let last = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = ((now - last) / 1000) * SPEED;
    last = now;
    checkLunch();
    if (st.phase === 'running') { tick(dt); render(); }
    else if (lunchActive) render();
    else updateLunchRow();
  }, 250);

  // Gancho para testes manuais (inspecionar via DevTools)
  window.__windget = {
    get st() { return st; }, get segs() { return segs; },
    set(patch) { Object.assign(st, patch); render(); },   // força um estado para capturas de tela
    expand(v) { hovering = v; setExpanded(v, true); }
  };
})();
