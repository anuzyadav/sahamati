// Sahamati: how servers agree on a leader
// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu
"use strict";

const Raft = (() => {
const TRAVEL = 12, BEAT = 40, WAIT = [130, 260];

/** A small world of servers. Time moves in ticks, so every run can be repeated. */
class World {
  constructor(count = 5, random = Math.random) {
    this.random = random; this.time = 0; this.messages = []; this.events = []; this.orders = 0;
    this.servers = Array.from({ length: count }, (_, id) => ({ id, on: true, role: "follower", term: 0, voted: null, log: [], safe: 0, votes: new Set(), next: [], match: [], due: 0, full: 1 }));
    for (const s of this.servers) this.rest(s);
  }
  get majority() { return Math.floor(this.servers.length / 2) + 1; }
  get leader() { return this.servers.filter((s) => s.on && s.role === "leader").sort((a, b) => b.term - a.term)[0] ?? null; }
  say(text) { this.events.push({ time: this.time, text }); if (this.events.length > 200) this.events.shift(); }
  rest(s) { s.full = Math.round(WAIT[0] + this.random() * (WAIT[1] - WAIT[0])); s.due = this.time + s.full; }
  send(from, to, message) { this.messages.push({ from, to, sent: this.time, at: this.time + TRAVEL, ...message }); }
  others(s) { return this.servers.filter((o) => o !== s); }

  toggle(id) {
    const s = this.servers[id];
    s.on = !s.on;
    // Term, vote and log are on the disk, so they survive. The rest is forgotten.
    s.role = "follower"; s.safe = 0; s.votes = new Set();
    this.rest(s);
    this.say(`Server ${id + 1} ${s.on ? "is back" : "is off"}`);
  }
  save() {
    const l = this.leader;
    if (!l) return false;
    l.log.push({ term: l.term, order: ++this.orders });
    l.match[l.id] = l.log.length;
    this.say(`Server ${l.id + 1} got order ${this.orders}`);
    this.copy(l);
    this.settle(l);
    return true;
  }
  newer(s, term) { if (term > s.term) { if (s.role === "leader") this.say(`Server ${s.id + 1} steps down`); s.term = term; s.voted = null; s.role = "follower"; } }

  copy(l) {
    l.due = this.time + BEAT; l.full = BEAT;
    for (const o of this.others(l)) { const before = l.next[o.id] - 1; this.send(l.id, o.id, { type: "copy", term: l.term, before, beforeTerm: l.log[before - 1]?.term ?? 0, entries: l.log.slice(before), safe: l.safe }); }
  }
  stand(s) {
    s.role = "candidate"; s.term++; s.voted = s.id; s.votes = new Set([s.id]);
    this.rest(s);
    this.say(`Server ${s.id + 1} asks for votes, term ${s.term}`);
    for (const o of this.others(s)) this.send(s.id, o.id, { type: "ask", term: s.term, last: s.log.length, lastTerm: s.log.at(-1)?.term ?? 0 });
  }
  /** An order is safe when most servers have it. Only orders of the present term count (Raft, section 5.4.2). */
  settle(l) {
    for (let n = l.log.length; n > l.safe && l.log[n - 1].term === l.term; n--)
      if (l.match.filter((m) => m >= n).length >= this.majority) { l.safe = n; this.say(`Order ${l.log[n - 1].order} is safe`); break; }
  }

  receive(m) {
    const s = this.servers[m.to];
    if (!s.on) return;
    this.newer(s, m.term);
    if (m.type === "ask") {
      const mine = s.log.at(-1)?.term ?? 0, fresh = m.lastTerm > mine || (m.lastTerm === mine && m.last >= s.log.length);
      const yes = m.term === s.term && (s.voted === null || s.voted === m.from) && fresh;
      if (yes) { s.voted = m.from; this.rest(s); }
      this.send(s.id, m.from, { type: "vote", term: s.term, yes });
    } else if (m.type === "vote") {
      if (s.role !== "candidate" || m.term !== s.term || !m.yes) return;
      s.votes.add(m.from);
      if (s.votes.size >= this.majority) {
        s.role = "leader";
        s.next = this.servers.map(() => s.log.length + 1); s.match = this.servers.map((o) => (o === s ? s.log.length : 0));
        this.say(`Server ${s.id + 1} is the leader, with ${s.votes.size} votes`);
        this.copy(s);
      }
    } else if (m.type === "copy") {
      if (m.term < s.term) return this.send(s.id, m.from, { type: "copied", term: s.term, ok: false, have: 0 });
      s.role = "follower";
      this.rest(s);
      if (m.before > s.log.length || (m.before > 0 && s.log[m.before - 1].term !== m.beforeTerm)) return this.send(s.id, m.from, { type: "copied", term: s.term, ok: false, have: Math.min(s.log.length, m.before - 1) });
      m.entries.forEach((e, i) => { const at = m.before + i; if (s.log[at]?.term !== e.term) { s.log.length = at; s.log.push(e); } });
      s.safe = Math.max(s.safe, Math.min(m.safe, m.before + m.entries.length));
      this.send(s.id, m.from, { type: "copied", term: s.term, ok: true, have: m.before + m.entries.length });
    } else if (m.type === "copied") {
      if (s.role !== "leader" || m.term !== s.term) return;
      if (m.ok) { s.match[m.from] = Math.max(s.match[m.from], m.have); s.next[m.from] = s.match[m.from] + 1; this.settle(s); }
      else s.next[m.from] = Math.max(1, m.have + 1);
    }
  }
  tick() {
    this.time++;
    const now = this.messages.filter((m) => m.at <= this.time);
    this.messages = this.messages.filter((m) => m.at > this.time);
    now.forEach((m) => this.receive(m));
    for (const s of this.servers) if (s.on && this.time >= s.due) { if (s.role === "leader") this.copy(s); else this.stand(s); }
  }
}
return { World };
})();

if (typeof module === "object") module.exports = Raft;
