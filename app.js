// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu
"use strict";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const svg = (tag, attrs = {}, ...children) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};

const world = new Raft.World();
let paused = false, spent = 0, shownEvents = -1;
const W = 620, H = 560, C = [W / 2, 270], R = 200;
const place = (id) => { const a = (id / 5) * 2 * Math.PI - Math.PI / 2; return [C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]; };
const wires = svg("g"), body = svg("g"), nodes = world.servers.map((s) => {
  const [x, y] = place(s.id), g = svg("g", { class: "server", tabindex: 0, role: "button", transform: `translate(${x} ${y})` },
    svg("circle", { class: "body", r: 44 }), svg("circle", { class: "time", r: 52, pathLength: 100, "stroke-dasharray": "100 100", transform: "rotate(-90)" }), svg("path", { class: "crown", d: "M-20 -58l-4 -22 12 9 12 -16 12 16 12 -9 -4 22z" }),
    svg("text", { class: "in", y: -2 }, `Server ${s.id + 1}`), svg("text", { class: "in small", y: 18 }), svg("g", { transform: "translate(0 62)" }));
  const flip = () => { world.toggle(s.id); render(); };
  g.addEventListener("click", flip);
  g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  return g;
});
body.append(...nodes);
$("table").append(svg("svg", { viewBox: `0 0 ${W} ${H}`, "aria-label": "Five servers" }, wires, body));

function render() {
  const leader = world.leader;
  world.servers.forEach((s, i) => {
    const g = nodes[i], [, time, crown, , small, log] = g.children;
    g.setAttribute("class", `server ${s.on ? s.role : "off"}`);
    g.setAttribute("aria-label", `Server ${i + 1}, ${s.on ? s.role : "off"}. Press to switch ${s.on ? "off" : "on"}`);
    time.setAttribute("stroke-dashoffset", s.on && s.role !== "leader" ? 100 - Math.max(0, Math.min(1, (s.due - world.time) / s.full)) * 100 : 100);
    crown.style.display = s === leader ? "" : "none";
    small.textContent = s.on ? `term ${s.term}` : "off";
    const all = s.log.slice(-7), from = s.log.length - all.length;
    log.replaceChildren(...all.map((e, n) => svg("rect", { class: from + n < s.safe ? "safe" : "", x: (n - all.length / 2) * 15 + 2, y: 0, width: 11, height: 11 })));
  });
  wires.replaceChildren(...world.messages.map((m) => { const [a, b] = place(m.from), [c, d] = place(m.to), t = (world.time - m.sent) / (m.at - m.sent); return svg("circle", { class: `msg ${m.type === "ask" || m.type === "vote" ? "vote" : ""}`, cx: a + (c - a) * t, cy: b + (d - b) * t, r: m.entries?.length ? 9 : 6 }); }));
  const last = world.events.at(-1), key = last ? `${last.time}${last.text}` : "";
  if (key !== shownEvents) { shownEvents = key; $("log").replaceChildren(...world.events.slice(-40).reverse().map((e) => el("li", { textContent: e.text }))); }
  $("save").disabled = !leader;
}
function frame() {
  if (!paused) { spent += Number($("speed").value) / 8; while (spent >= 1) { world.tick(); spent--; } render(); }
  requestAnimationFrame(frame);
}
$("save").addEventListener("click", () => { world.save(); render(); });
$("pause").addEventListener("click", () => { paused = !paused; $("pause").textContent = paused ? "Go on" : "Pause"; });
for (let i = 0; i < 330; i++) world.tick();
world.save();
for (let i = 0; i < 60; i++) world.tick();
frame();
