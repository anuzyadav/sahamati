// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu
"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const Raft = require("./engine.js");

const maker = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const go = (w, n) => { for (let i = 0; i < n; i++) w.tick(); };
test("a leader is chosen and stays", () => {
  for (let s = 1; s <= 50; s++) { const w = new Raft.World(5, maker(s)); go(w, 2500); const l = w.leader, t = l.term; go(w, 1500); assert.equal(w.leader, l); assert.equal(l.term, t); }
});
test("a new leader follows when the old one stops", () => {
  const w = new Raft.World(5, maker(8)); go(w, 1500); const old = w.leader; w.toggle(old.id); go(w, 2500); assert.ok(w.leader && w.leader !== old && w.leader.term > old.term);
});
test("without a majority nothing new is safe", () => {
  const w = new Raft.World(5, maker(4)); go(w, 1500); const l = w.leader; w.save(); go(w, 100); assert.equal(l.safe, 1);
  w.servers.filter((s) => s !== l).slice(0, 3).forEach((s) => w.toggle(s.id)); w.save(); go(w, 1000); assert.equal(l.safe, 1);
});
test("servers that come back get what they missed", () => {
  const w = new Raft.World(5, maker(6)); go(w, 1500); const away = w.servers.find((s) => s !== w.leader); w.toggle(away.id); for (let i = 0; i < 4; i++) { w.save(); go(w, 60); } w.toggle(away.id); go(w, 1500);
  assert.equal(w.leader.log.length, 4); assert.deepEqual(away.log, w.leader.log);
});
test("60 stormy runs: one leader for each term, and safe orders are never lost", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const r = maker(seed * 7), w = new Raft.World(5, r), leaders = new Map(), safe = [];
    for (let i = 0; i < 6000; i++) {
      w.tick();
      if (r() < .004) w.toggle(Math.floor(r() * 5));
      if (r() < .02) w.save();
      for (const s of w.servers) {
        if (s.role === "leader") { assert.equal(leaders.get(s.term) ?? s.id, s.id, "two leaders in a term"); leaders.set(s.term, s.id); }
        for (let n = 0; n < s.safe; n++) { safe[n] ??= s.log[n].order; assert.equal(s.log[n].order, safe[n], "a safe order changed"); }
      }
    }
  }
});
test("no leader, no saving", () => { const w = new Raft.World(5, maker(2)); assert.equal(w.save(), false); });
