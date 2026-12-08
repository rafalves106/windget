// Monta a linha do tempo (segmentos de foco/descanso) a partir da configuração.
// Funciona no Node (testes) e no navegador (renderer).
(function (root) {
  function build(cfg) {
    const tasks = cfg.tasks || [];
    const sumPct = tasks.reduce((s, t) => s + (Number(t.pct) || 0), 0) || 1;
    const totalSec = Math.round((Number(cfg.totalMin) || 0) * 60);
    const segs = [];

    const slotOf = t => Math.round((totalSec * (Number(t.pct) || 0)) / sumPct);
    let lastIdx = -1;
    tasks.forEach((t, i) => { if (slotOf(t) > 0) lastIdx = i; });

    tasks.forEach((t, i) => {
      const slot = slotOf(t);
      const w = Math.round((Number(t.workMin) || 0) * 60);
      const b = Math.round((Number(t.breakMin) || 0) * 60);
      const first = segs.length;
      if (slot <= 0) return;

      if (w <= 0 || b <= 0) {
        segs.push({ task: i, type: 'work', dur: slot });
      } else {
        // Entre uma tarefa e a próxima há um descanso final (parte do slot, não aumenta o dia).
        const tail = i !== lastIdx && slot > b ? b : 0;
        let left = slot - tail;
        while (left > 0) {
          let work = Math.min(w, left);
          left -= work;
          // Sobra menor que um descanso: absorve no foco em vez de terminar com descanso.
          if (left > 0 && left <= b) { work += left; left = 0; }
          segs.push({ task: i, type: 'work', dur: work });
          if (left > 0) {
            const br = Math.min(b, left);
            left -= br;
            segs.push({ task: i, type: 'break', dur: br });
          }
        }
        if (tail) segs.push({ task: i, type: 'break', dur: tail });
      }
      segs[segs.length - 1].taskEnd = true;
      segs[first].taskStart = true;
    });
    return segs;
  }

  function taskSlots(segs) {
    const out = {};
    segs.forEach(s => { out[s.task] = (out[s.task] || 0) + s.dur; });
    return out;
  }

  const api = { build, taskSlots };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Timeline = api;
})(typeof window !== 'undefined' ? window : globalThis);
