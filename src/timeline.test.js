const assert = require('assert');
const { build, taskSlots } = require('./timeline');

// 120 min, 50/50, descanso de 10 a cada 50
let segs = build({ totalMin: 120, tasks: [
  { pct: 50, workMin: 50, breakMin: 10 },
  { pct: 50, workMin: 50, breakMin: 10 },
]});
const slots = taskSlots(segs);
assert.strictEqual(slots[0], 3600); assert.strictEqual(slots[1], 3600);
assert.strictEqual(segs.reduce((s, x) => s + x.dur, 0), 7200);
assert.deepStrictEqual(segs.filter(s => s.task === 0).map(s => [s.type, s.dur / 60]), [['work', 60]]);
// nunca termina uma tarefa com descanso
// (sobra de 10 min após 50 de foco -> descanso de 10 ainda cabe e termina o slot? não: absorve)
assert.strictEqual(segs.filter(s => s.task === 0).pop().type, 'work');

// pesos que não somam 100 são normalizados; total preservado
segs = build({ totalMin: 100, tasks: [{ pct: 30, workMin: 0, breakMin: 0 }, { pct: 10, workMin: 0, breakMin: 0 }] });
assert.strictEqual(segs.reduce((s, x) => s + x.dur, 0), 6000);
assert.strictEqual(segs[0].dur, 4500);

// tarefa 30% de 8h = 144 min com 10/50
segs = build({ totalMin: 480, tasks: [{ pct: 30, workMin: 50, breakMin: 10 }, { pct: 70, workMin: 50, breakMin: 10 }] });
assert.strictEqual(taskSlots(segs)[0], 144 * 60);
assert.ok(segs.filter(s => s.taskEnd).length === 2);
assert.ok(segs.every(s => s.dur > 0));
assert.ok(segs.filter(s => s.taskEnd).every(s => s.type === 'work'));
segs = build({ totalMin: 100, tasks: [{ pct: 100, workMin: 50, breakMin: 10 }] });
assert.deepStrictEqual(segs.map(s => [s.type, s.dur / 60]), [['work', 50], ['break', 10], ['work', 40]]);
console.log('timeline: ok');
