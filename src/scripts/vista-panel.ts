// The panel for one building: what it is, who works there, and the chain from each ministry to Parliament.
import type { Panel } from '../lib/vista';
export interface PanelText { groups: Record<string, string>; statuses: Record<string, string>; basis: Record<string, string>; dimBasis: Record<string, string>; confidence: Record<string, string> }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const list = (a: string[]) => a.join(', ');

export function panelHtml(p: Panel, t: PanelText) {
  const d = p.dims, tag = (b?: string) => (b && b !== 'published' ? ` <small>(${esc((t.dimBasis[b] ?? b).toLowerCase())})</small>` : ''), facts: [string, string][] = [];
  if (p.opened) facts.push(['Opened', esc(p.opened)]);
  if (p.architect) facts.push(['Architect', esc(p.architect)]);
  if (d) {
    facts.push(['Height', `${d.height} m${tag(d.heightBasis)}`]);
    if (d.floors) facts.push(['Floors', `${d.floors}${d.basements ? ` + ${d.basements} basement${d.basements > 1 ? 's' : ''}` : ''}${tag(d.floorsBasis)}`]);
    if (d.floorArea) facts.push(['Floor area', `${esc(d.floorArea)}${tag(d.floorAreaBasis)}`]);
  }
  for (const [k, v] of p.facts ?? []) facts.push([esc(k), esc(v)]);

  // Anything short of building-level confirmation is said in words under the name.
  const note = (b: string) => (b === 'building' ? '' : `<span class="sub">${esc(t.basis[b])}</span>`);
  const ministries = p.ministries.map((m) => {
    const where = m.floors ?? (m.reported ? `${m.reported} (press reports)` : '');
    const depts = m.departments.length ? `<li><b>Departments</b><ul class="depts">${m.departments.map((x) => `<li>${esc(x.name)}${x.floor ? `, ${esc(x.floor)}` : ''}</li>`).join('')}</ul></li>` : '';
    return `<details name="vista-ministry"><summary>${esc(m.name)}${note(m.basis)}</summary>
      <ol class="chain">
        <li><b>${esc(p.title)}</b>${where ? `<span class="sub">${esc(where)}</span>` : ''}</li>
        <li><b><a href="${m.href}">${esc(m.full)}</a></b><span class="sub">Run by a Union minister</span></li>${depts}
        <li><b><a href="/offices/pm/">Prime Minister</a></b><span class="sub">Picks the minister; the President appoints (Art. 75)</span></li>
        <li><b><a href="${m.committee.href}">${esc(m.committee.name)} committee</a></b><span class="sub">Examines its budget and Bills, and reports to both Houses</span></li>
      </ol>${m.note ? `<p class="small muted">${esc(m.note)}</p>` : ''}</details>`;
  }).join('');
  const others = [...p.offices.map((x) => ({ name: x.name, where: x.floors ?? x.reported, basis: x.basis })), ...(p.occupants ?? []).map(([name, where, basis]) => ({ name, where, basis }))];
  const section = (h: string, body: string) => (body ? `<section><h3>${h}</h3>${body}</section>` : '');
  const same = p.official === p.title;
  const more = [p.purpose ? `<p>${esc(p.purpose)}</p>` : '', p.history ? `<h3>Background</h3><p>${esc(p.history)}</p>` : '', p.design || p.materials?.length ? `<h3>Architecture</h3>${p.design ? `<p>${esc(p.design)}</p>` : ''}${p.materials?.length ? `<p class="hint">${esc(list(p.materials))}</p>` : ''}` : ''].join('');
  const here = p.ministries.some((m) => m.basis === 'building' || m.basis === 'group');
  return `<h2 tabindex="-1">${esc(p.title)}</h2>${same ? '' : `<p class="official">${esc(p.official)}</p>`}
    <p class="state" data-group="${p.group}"><i class="mark"></i>${esc(t.statuses[p.status])}</p>${p.statusNote ? `<p class="hint">${esc(p.statusNote)}</p>` : ''}
    <p>${esc(p.body)}</p>
    <div class="map"></div>
    ${section(here ? 'Ministries here' : 'Ministries announced', ministries && `<div class="mins">${ministries}</div>`)}
    ${section(ministries ? 'Also here' : 'Who is here', others.length ? `<ul class="plain">${others.map((x) => `<li>${esc(x.name)}${x.where ? `<span class="sub">${esc(x.where)}</span>` : ''}${note(x.basis)}</li>`).join('')}</ul>` : '')}
    ${section('At a glance', facts.length ? `<dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '')}
    ${p.links?.length ? `<div class="links">${p.links.map((k) => `<a href="${k.href}">${esc(k.label)}</a>`).join('')}</div>` : ''}
    <div class="more">${more ? `<details><summary>History and architecture</summary>${more}</details>` : ''}
    <details class="srcs"><summary>Sources<span class="sub">${esc(t.confidence[p.confidence])}</span></summary><ul>${p.sources.map((s) => `<li><a href="${s.url}" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></details></div>`;
}
