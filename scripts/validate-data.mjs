// Fails the build if any edge lacks a citation, any reference dangles, or seat totals do not add up.
import { readFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url), 'utf8'));
const graph = read('curated/union-graph.json');
const tmpl = read('curated/state-template.json');
const states = read('curated/states.json');
const parties = read('curated/parties.json');
const ls = read('generated/lok-sabha.json');
const rs = read('generated/rajya-sabha.json');
const comm = read('generated/committees.json');

const errors = [];
const err = (m) => errors.push(m);

// Edges: endpoints exist and every edge cites a known source with a detail.
const ids = new Set(graph.nodes.map((n) => n.id));
const externalIds = new Set(['president-union', 'sc-collegium-union', 'parliament-union', 'union-com']);
const tmplIds = new Set(tmpl.nodes.map((n) => n.id));
function checkEdges(edges, known, where) {
  for (const e of edges) {
    const tag = `${where}: ${e.from} -> ${e.to} (${e.type})`;
    if (!known.has(e.from) && !externalIds.has(e.from)) err(`${tag}: unknown source node`);
    if (!known.has(e.to)) err(`${tag}: unknown target node`);
    if (!Array.isArray(e.citation) || e.citation.length === 0) err(`${tag}: no citation`);
    for (const c of e.citation ?? []) {
      const [key, ...rest] = c.split(':');
      if (!graph.sources[key]) err(`${tag}: citation source "${key}" not defined`);
      if (!rest.join(':').trim()) err(`${tag}: citation "${c}" has no article or section`);
      if (!/^https:\/\//.test(graph.sources[key]?.url ?? '')) err(`${tag}: citation source "${key}" has no https URL`);
    }
  }
}
checkEdges(graph.edges, ids, 'union');
checkEdges(tmpl.edges, tmplIds, 'state template');

// Party colour rule: non-political nodes never carry a party seat.
for (const n of graph.nodes) if (!n.political && n.seat) err(`${n.id}: non-political office has a party seat`);

// Party codes.
const known = new Set([...Object.keys(parties.parties), ...Object.keys(states.extraParties)]);
const norm = (c) => parties.aliases[c] ?? c;
for (const s of [...ls.seats, ...rs.seats]) if (!known.has(norm(s.party))) err(`Unknown party code ${s.party}`);
for (const s of states.states) if (s.governing && !known.has(s.governing)) err(`${s.slug}: unknown governing party ${s.governing}`);

// Seat totals.
const sum = (k) => states.states.reduce((a, s) => a + (s[k] ?? 0), 0);
if (sum('ls') !== 543) err(`Lok Sabha seats by state add to ${sum('ls')}, expected 543`);
if (sum('rs') !== 233) err(`Elected Rajya Sabha seats by state add to ${sum('rs')}, expected 233`);
if (sum('lsProposed') !== 824) err(`Proposed Lok Sabha seats add to ${sum('lsProposed')}, expected 824 (PRS Table 1)`);
if (ls.seats.length > 543) err('More Lok Sabha members than seats');
if (rs.seats.length > 245) err('More Rajya Sabha members than seats');

// State legislatures: known parties, no more members than seats, every roll has an official source.
const rolls = read('curated/assemblies.json');
for (const [kind, key] of [['assembly', 'assemblies'], ['council', 'councils']]) {
  for (const [slug, r] of Object.entries(rolls[key])) {
    const st = states.states.find((x) => x.slug === slug);
    if (!st) { err(`${kind} roll for unknown state ${slug}`); continue; }
    const seats = kind === 'assembly' ? st.assembly : st.council;
    const n = Object.values(r.parties).reduce((a, b) => a + b, 0) + (r.vacant ?? 0);
    if (n > seats) err(`${slug} ${kind}: ${n} members listed but only ${seats} seats`);
    if (!/^https:\/\//.test(r.source)) err(`${slug} ${kind}: no https source`);
    for (const c of Object.keys(r.parties)) if (!known.has(norm(c))) err(`${slug} ${kind}: unknown party ${c}`);
  }
}

// Committees: every committee states what it does and cites the rule or law that creates it.
const basis = read('curated/committee-basis.json').committees;
for (const c of comm.committees) {
  const b = basis[c.id];
  if (!b) { err(`Committee ${c.id} (${c.name}) has no description or legal basis`); continue; }
  if (!b.does || !b.basis?.length || b.basis.some((x) => !/^https:\/\//.test(x.url) || !x.detail)) err(`Committee ${c.id}: incomplete basis`);
}

// Committees: chair present.
for (const c of comm.committees) {
  if (!c.members.some((m) => m.role === 'chair')) err(`Committee ${c.name} has no chair`);
}

// Seats referenced by offices must exist.
const seatIds = new Set([...ls.seats, ...rs.seats].map((s) => s.id));
for (const n of graph.nodes) if (n.seat && !seatIds.has(n.seat)) err(`${n.id}: seat ${n.seat} is not a sitting member`);

// Central Vista: every building and ministry placement cites known sources, points at real records and stands on its own ground.
const vb = read('curated/vista-buildings.json'), vm = read('curated/vista-ministries.json'), vs = read('curated/vista-sources.json');
const site = read('generated/vista-site.json');
const graphOffices = new Set(graph.nodes.map((n) => n.id));
const committeeIds = new Set(comm.committees.map((c) => c.id));
const buildings = new Map(vb.buildings.map((b) => [b.id, b]));
if (buildings.size !== vb.buildings.length) err('Vista: duplicate building id');
for (const [k, s] of Object.entries(vs)) if (!/^https:\/\//.test(s.url) || !s.label || !s.kind) err(`Vista source ${k}: incomplete`);
const cited = (list, tag) => { if (!list?.length) err(`${tag}: no source`); for (const k of list ?? []) if (!vs[k]) err(`${tag}: unknown source "${k}"`); };
for (const b of vb.buildings) {
  const tag = `Vista ${b.id}`;
  cited(b.sources, tag);
  for (const k of ['title', 'official', 'kicker', 'body']) if (!b[k]) err(`${tag}: no ${k}`);
  if (!vb.groups[b.group]) err(`${tag}: unknown group ${b.group}`);
  if (!vb.statuses[b.status]) err(`${tag}: unknown status ${b.status}`);
  if (!vb.confidence[b.confidence]) err(`${tag}: unknown confidence ${b.confidence}`);
  if (b.id !== 'kartavya-path' && !site.landmarks[b.id]) err(`${tag}: no footprint in vista-site.json`);
  if (b.dims && !vb.basis[b.dims.heightBasis]) err(`${tag}: height has no basis`);
  if (b.dims?.floors && !vb.basis[b.dims.floorsBasis]) err(`${tag}: floor count has no basis`);
  if (/^kartavya-bhavan-/.test(b.id) && !(b.dims.height < 42)) err(`${tag}: taller than the published 42 m limit`);
  for (const l of b.links ?? []) { const m = /^\/offices\/([^/]+)\//.exec(l.href); if (m && !graphOffices.has(m[1])) err(`${tag}: link to unknown office ${m[1]}`); }
  for (const o of b.occupants ?? []) { if (!vm.basis[o[2]]) err(`${tag}: ${o[0]} has no basis`); cited(o[3], `${tag} ${o[0]}`); }
}
for (let n = 1; n <= 10; n++) if (!buildings.has(`kartavya-bhavan-${n}`)) err(`Vista: Kartavya Bhavan-${n} missing`);
for (const m of [...vm.ministries, ...vm.offices]) {
  const tag = `Vista ministry ${m.name}`;
  if (m.committee && !committeeIds.has(m.committee)) err(`${tag}: unknown committee ${m.committee}`);
  if (!m.placements?.length) err(`${tag}: no placement`);
  for (const p of m.placements) {
    if (!buildings.has(p.building)) err(`${tag}: unknown building ${p.building}`);
    if (!vm.basis[p.basis]) err(`${tag}: unknown basis ${p.basis}`);
    if (p.basis === 'building' && !p.sources.some((k) => vs[k]?.kind === 'official' || k === 'wiki-rail')) err(`${tag}: "confirmed here" needs an official source`);
    if (p.basis === 'announced' && buildings.get(p.building)?.status === 'in-use') err(`${tag}: announced for a building already in use`);
    if (p.basis !== 'announced' && !['in-use', 'conversion'].includes(buildings.get(p.building)?.status)) err(`${tag}: placed in ${p.building}, which is not in use`);
    cited(p.sources, tag);
  }
}
// Geography: footprints may not overlap each other or sit on a main street, and key distances must match the real ones.
{
  const pairs = (a) => a.reduce((r, v, i) => (i % 2 ? r : [...r, [v, a[i + 1]]]), []);
  const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  const rings = Object.entries(site.landmarks).map(([id, l]) => [id, l.o.map(pairs)]);
  const phase = (id) => buildings.get(id)?.phase ?? 'both';
  const clash = (p, q) => p.some(([x, z]) => inside(x, z, q)) || q.some(([x, z]) => inside(x, z, p));
  for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++) {
    const [a, pa] = rings[i], [b, pb] = rings[j], f = new Set([phase(a), phase(b)]);
    if (f.has('plan') && f.has('today')) continue;
    if (pa.some((p) => pb.some((q) => clash(p, q)))) err(`Vista geography: ${a} overlaps ${b}`);
  }
  const axis = new Set(['india-gate', 'india-gate-canopy', 'jaipur-column', 'national-war-memorial']);
  for (const [w, k, line] of site.roads) if (k < 2) for (const [x, z] of pairs(line)) for (const [id, ps] of rings) if (!axis.has(id) && ps.some((p) => inside(x, z, p))) err(`Vista geography: ${id} sits on a ${w} m street at ${x}, ${z}`);
  const at = (id) => site.landmarks[id].c;
  const dist = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
  const near = (v, want, tol, what) => { if (Math.abs(v - want) > tol) err(`Vista geography: ${what} is ${v.toFixed(0)} m, expected about ${want} m`); };
  near(dist('rashtrapati-bhavan', 'india-gate'), 2930, 40, 'Rashtrapati Bhavan to India Gate');
  near(Math.abs(at('india-gate')[1] - at('rashtrapati-bhavan')[1]), 0, 3, 'India Gate off the axis');
  near(dist('kartavya-bhavan-1', 'kartavya-bhavan-2'), 180, 6, 'Kartavya Bhavan-1 to 2');
  near(dist('samvidhan-sadan', 'new-parliament'), 200, 10, 'old to new Parliament');
  if (!(at('kartavya-bhavan-3')[0] < at('kartavya-bhavan-2')[0] && at('kartavya-bhavan-2')[0] < at('kartavya-bhavan-1')[0])) err('Vista geography: Kartavya Bhavan-3, 2, 1 must run west to east');
}

if (errors.length) {
  console.error(`Data validation failed (${errors.length}):`);
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}
console.log(`Data OK: ${graph.edges.length + tmpl.edges.length} cited edges, ${ls.seats.length} LS and ${rs.seats.length} RS sitting members, ${comm.committees.length} committees, ${vb.buildings.length} Central Vista buildings.`);
