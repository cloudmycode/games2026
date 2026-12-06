const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('typescript');

// Run the exact rules the Cocos component imports, without loading the engine.
require.extensions['.ts'] = (module, filename) => {
    const source = fs.readFileSync(filename, 'utf8');
    const result = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    });
    module._compile(result.outputText, filename);
};

const source = path.join(__dirname, '../assets/scripts');
const { shifts, tideTrial, tutorialShift } = require(path.join(source, 'Shifts.ts'));
const { begin, cargoCount, copy, send, nextTransfer, load, outcome, recallCars, shuffleWaiting, toolCost } =
    require(path.join(source, 'DockRules.ts'));

function settle(shift, state) {
    let transfer;
    while ((transfer = nextTransfer(shift, state))) load(shift, state, transfer);
}

function check(shift) {
    const cargo = shift.lanes.flat();
    const orders = shift.orders.flat();
    assert.ok(orders.every(([, count]) => Number.isInteger(count) && count >= 1 && count <= 3),
        `${shift.name} has a ship outside the supported parking capacity`);
    assert.deepEqual(cargo.sort(), orders.flatMap(([kind, count]) => Array(count).fill(kind)).sort(),
        `${shift.name} must supply exactly the colors requested by its ships`);
    for (const windows of shift.tideWindows ?? []) {
        if (!windows) continue;
        assert.ok(windows.length && windows.every((round, index) =>
            Number.isInteger(round) && round > (windows[index - 1] ?? 0) && round <= cargoCount(shift)),
        `${shift.name} has an invalid tide schedule`);
    }
    const frontier = [{ state: begin(shift), moves: [] }];
    const seen = new Set();
    let answer;
    let blocked = 0;
    for (let cursor = 0; cursor < frontier.length; cursor++) {
        const { state, moves } = frontier[cursor];
        for (let lane = 0; lane < shift.lanes.length; lane++) {
            const next = copy(state);
            if (!send(shift, next, lane)) continue;
            settle(shift, next);
            const key = JSON.stringify([next.waiting, next.ring.map(crate => crate.kind), next.berths]);
            if (seen.has(key)) continue;
            seen.add(key);
            const trail = [...moves, lane + 1];
            const result = outcome(shift, next);
            if (result === 'cleared') answer ??= trail;
            else if (result === 'blocked') blocked++;
            else frontier.push({ state: next, moves: trail });
        }
    }
    if (!answer) throw new Error(`${shift.name} has no solution`);
    console.log(`${shift.name}  ${answer.join(' ')}  (${blocked} blocked states)`);
    return blocked;
}

const allShifts = [...shifts, tideTrial, tutorialShift];
assert.equal(new Set(allShifts.map(shift => shift.name)).size, allShifts.length, 'Chinese names must be unique');
assert.equal(new Set(allShifts.map(shift => shift.nameEn)).size, allShifts.length, 'English names must be unique');
shifts.forEach(check);
check(tutorialShift);
assert.ok(check(tideTrial) > 0, 'The tide trial should reward planning ahead');

const trial = begin(tideTrial);
const waiting = send(tideTrial, trial, 0);
assert.equal(nextTransfer(tideTrial, trial), undefined, 'A matching crate must wait during a closed round');
send(tideTrial, trial, 1);
settle(tideTrial, trial);
assert.equal(trial.shipped, 1, 'The other berth stays open during a closed round');
assert.deepEqual(trial.ring, [waiting]);
const beforeOpening = copy(trial);
send(tideTrial, trial, 2);
assert.deepEqual(nextTransfer(tideTrial, trial), { crate: waiting, berth: 1 });
settle(tideTrial, trial);
assert.equal(trial.shipped, 3, 'Opening the window loads both the waiting and newly sent crates');
assert.equal(trial.ring.length, 0);
assert.equal(beforeOpening.dispatched, 2);
assert.deepEqual(beforeOpening.ring, [waiting], 'The undo snapshot preserves cargo from the closed round');
send(tideTrial, trial, 0);
settle(tideTrial, trial);
send(tideTrial, trial, 0);
assert.equal(nextTransfer(tideTrial, trial), undefined, 'The window closes again after its scheduled round');

const recall = copy(beforeOpening);
const recallSnapshot = copy(recall);
assert.equal(toolCost(recall, 'recall'), 0);
assert.equal(recallCars(recall), 1);
assert.equal(recallCars(recall), 0, 'An empty loop cannot consume a recall');
assert.equal(toolCost(recall, 'recall'), 100);
assert.equal(toolCost(recall, 'shuffle'), 0, 'Tool prices escalate independently');
assert.equal(recall.ring.length, 0);
assert.equal(recall.dispatched, recall.shipped, 'Recalled cars roll back their dispatch rounds');
assert.deepEqual(recall.berths, recallSnapshot.berths);
assert.deepEqual(recall.waiting.flat().sort(), [...recallSnapshot.waiting.flat(), waiting.kind].sort());
assert.equal(toolCost(recallSnapshot, 'recall'), 0, 'Undo snapshots keep the original tool price');
assert.deepEqual(recallSnapshot.ring, [waiting]);
assert.ok(send(tideTrial, recall, 0));
assert.equal(recallCars(recall), 1);
assert.equal(toolCost(recall, 'recall'), 150);

const shuffle = copy(beforeOpening);
const original = copy(shuffle);
assert.equal(shuffleWaiting(shuffle, () => 0.999), true, 'Shuffle changes a head car even when the random order matches');
assert.equal(toolCost(shuffle, 'shuffle'), 80);
assert.deepEqual(shuffle.waiting.map(lane => lane.length), original.waiting.map(lane => lane.length));
assert.deepEqual(shuffle.waiting.flat().sort(), original.waiting.flat().sort());
assert.notDeepEqual(shuffle.waiting.map(lane => lane[0]), original.waiting.map(lane => lane[0]));
assert.deepEqual(shuffle.ring, original.ring);
assert.deepEqual(shuffle.berths, original.berths);
assert.equal(shuffle.dispatched, original.dispatched);
assert.equal(shuffleWaiting(shuffle, () => 0.999), true);
assert.equal(toolCost(shuffle, 'shuffle'), 130);
