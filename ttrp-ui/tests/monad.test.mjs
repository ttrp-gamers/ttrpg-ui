import assert from "node:assert/strict";
import test from "node:test";
import { ActionMonad } from "../src/pages/lobby/components/actionMonad.ts";
import { createCommand, runCommand, runStepCycle } from "../src/pages/lobby/components/monadExecutor.ts";
import { createStepRegistry } from "../src/pages/lobby/components/chat.actions.ts";
import { CHAT_COMMANDS } from "../src/pages/lobby/components/chat.commands.ts";

const number = (name) => ({ name, type: "number", isUserInput: true });
const arg = (name, type = "number") => ({ name, type, isUserInput: false });
const registry = createStepRegistry({ sendMessage: assert.fail });
const command = (name) => CHAT_COMMANDS.find((cmd) => cmd.name === name).steps;

test("step snapshots preserve cursors, defaults and descriptions when a later step replaces a key", async () => {
  const steps = [
    { id: "add", execute: "summation", args: [arg("n"), { ...arg("bonus"), value: 3 }],
      supply: { name: "n", type: "number" } },
    { id: "sub", execute: "subtraction", args: [arg("n"), arg("bonus")], supply: { name: "n", type: "number" } },
  ];
  const initial = ActionMonad.create(registry, steps, { n: { get: 7, description: "Original" } });
  const ready = initial.setupAction();
  assert.equal(ready.status, "ready_to_run");
  assert.equal(ready.context.bonus.get, 3);
  const returned = await ready.run();
  assert.equal(returned.status, "step_completed");
  assert.equal(ready.currentStepState.cursor, 0);
  assert.equal(returned.currentStepState.cursor, 2);
  assert.deepEqual(returned.currentStepState.pendingOutput, { get: 10, description: "Sum(7 + 3) = 10" });
  const next = returned.verifiedExecution();
  assert.equal(next.status, "idle");
  assert.equal(next.setupAction().at(0).description, "Sum(7 + 3) = 10");
  const done = await runStepCycle(next);
  assert.deepEqual(done.context.n, { get: 7, description: "10 - 3 = 7" });
  assert.equal(done.rollback("transition").status, "step_completed");
  assert.deepEqual(done.rollback().takeSnapshot(), next.takeSnapshot());
  assert.deepEqual(done.rollback().rollback().takeSnapshot(), initial.takeSnapshot());
  assert.equal((await runCommand(done.rollback())).context.n.get, 7);
});

test("changing a target preserves the previous roll and a continuation through multiple prompts and retries", async () => {
  let rolls = 0;
  const calls = [];
  const actions = createStepRegistry({ sendMessage: assert.fail, rng: () => { rolls++; return 0.5; } });
  const steps = [
    command("roll")[0],
    { id: "target", execute: "concat", args: [{ name: "target", type: "string", isUserInput: true }],
      supply: { name: "selected", type: "string" } },
    { id: "total", execute: "summation", args: [arg("result"), number("bonus")],
      supply: { name: "total", type: "number" } },
  ];
  const paused = await runCommand(createCommand(steps, ["d20"], actions));
  const bound = await paused.bind((m) => { calls.push(m.context.selected.get); return m; });
  const bonus = await runCommand(bound.resume({ target: "Goblin" }));
  assert.equal(bonus.pause.stepId, "total");
  const back = bonus.rollback("answer");
  assert.equal(back.pause.missingSpecs[0].name, "target");
  assert.equal(back.context.selected, undefined);
  assert.equal(back.context.result.get, 11);
  const again = await runCommand(back.resume({ target: "Dragon" }));
  const retry = again.resume({ bonus: "oops" });
  assert.match(retry.pause.error, /number/);
  assert.deepEqual(calls, []);
  const done = await runCommand(retry.resume({ bonus: "0" }));
  assert.equal(done.status, "completed");
  assert.equal(done.context.total.description, "Sum(11 + 0) = 11");
  assert.equal(rolls, 1);
  assert.deepEqual(calls, ["Dragon"]);
});

test("a missing supply resumes after the handler even if the answer is revised", async () => {
  let calls = 0;
  const actions = {
    ...registry,
    async lookup(m) {
      calls++;
      return m.return("", "Manual override");
    },
  };
  const result = await runCommand(ActionMonad.create(actions, [
    { id: "get", execute: "lookup", args: [], supply: { name: "x", type: "number", prompt: "Value?" } },
    { id: "sum", execute: "summation", args: [arg("x"), number("y")], supply: { name: "total", type: "number" } },
  ]));
  assert.equal(result.pause.phase, "supply");
  const retry = result.resume({ x: "invalid" });
  assert.equal(retry.pause.phase, "supply");
  const next = await runCommand(retry.resume({ x: "9" }));
  assert.equal(next.pause.phase, "args");
  const again = await runCommand(next.rollback("answer").resume({ x: "0" }));
  const done = await runCommand(again.resume({ y: "4" }));
  assert.deepEqual(done.context.x, { get: 0, description: "Manual override" });
  assert.equal(done.context.total.get, 4);
  assert.equal(calls, 1);
});

test("multiple arguments accept false and zero and keep prior answers through retries", async () => {
  const first = await runCommand(ActionMonad.create(registry, [{
    id: "combine", execute: "concat",
    args: [{ name: "flag", type: "boolean", isUserInput: true }, number("n")],
    supply: { name: "result", type: "string" },
  }]));
  assert.deepEqual(first.pause.missingSpecs.map((s) => s.name), ["flag", "n"]);
  const second = first.resume({ flag: "no" });
  const retry = second.resume({ n: "oops" });
  assert.equal(retry.rollback("answer").canRollback("answer"), false);
  const done = await runCommand(retry.resume({ n: "0" }));
  assert.deepEqual(done.context.result, { get: "false0", description: "Concatenated 2 part(s)" });
});

test("supplies enforce types, accept a default of zero and fail before later effects", async () => {
  const actions = { ...registry, empty: (m) => m.return() };
  const step = { id: "lookup", execute: "empty", args: [] };
  const supply = { name: "n", type: "number" };
  for (const invalid of [supply, { ...supply, defaultValue: "abc" }]) {
    const result = await runCommand(ActionMonad.create(actions, [{ ...step, supply: invalid }]));
    assert.equal(result.status, "failed");
    assert.equal(await result.bind(assert.fail), result);
  }
  const result = await runCommand(ActionMonad.create(actions, [{ ...step, supply: { ...supply, defaultValue: 0 } }]));
  assert.equal(result.context.n.get, 0);
});

test("rolls send descriptions and cannot be replayed by rolling back a successful send", async () => {
  const sent = [];
  const actions = createStepRegistry({ sendMessage: (msg) => sent.push(msg), rng: () => 0.5 });
  const steps = command("roll");
  const paused = await runCommand(createCommand(steps, [], actions));
  assert.equal(paused.pause.missingSpecs[0].name, "dice");
  assert.equal(sent.length, 0);
  const done = await runCommand(paused.resume({ dice: "2d6+3" }));
  assert.equal(done.context.result.get, 11);
  assert.equal(done.canRollback(), false);
  assert.equal(done.canRollback("answer"), false);
  await runCommand(done.rollback());
  await runCommand(createCommand(steps, ["d20-1", "stealth", "check"], actions));
  for (const notation of ["abc", "101d6", "d1", "d6+" + "9".repeat(310)]) {
    assert.equal((await runCommand(createCommand(steps, [notation], actions))).status, "failed");
  }
  assert.deepEqual(sent, ["rolled 2d6+3: [4, 4]+3 = 11", "rolled 1d20-1 for stealth check: [11]-1 = 10"]);
});

test("shrug sends the raw text and retains its description; rejected sends fail", async () => {
  const steps = command("shrug");
  const sent = [];
  const actions = createStepRegistry({ sendMessage: (msg) => sent.push(msg) });
  await runCommand(createCommand(steps, [], actions));
  const result = await runCommand(createCommand(steps, ["oh", "well"], actions));
  assert.match(result.context.result.description, /Appended/);
  assert.deepEqual(sent, ["¯\\_(ツ)_/¯", "oh well ¯\\_(ツ)_/¯"]);
  const failure = await runCommand(createCommand(steps, [], createStepRegistry({
    sendMessage: async () => { throw new Error("offline"); },
  })));
  assert.equal(failure.status, "failed");
  assert.equal(failure.error, "offline");
  assert.equal(failure.rollback().stepIndex, 1);
});
