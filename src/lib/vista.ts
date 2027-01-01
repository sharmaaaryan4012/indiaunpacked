// The Central Vista dataset: buildings, who works in them, and where each fact comes from.
// Research lives in data/curated/vista-*.json; this file joins it for the 3D scene, the panels and the ministry pages.
import buildingsFile from '../../data/curated/vista-buildings.json';
import ministriesFile from '../../data/curated/vista-ministries.json';
import sourcesFile from '../../data/curated/vista-sources.json';
import { committees } from './data';

export type Basis = 'building' | 'group' | 'announced' | 'unverified';
export interface Placement { building: string; basis: Basis; floors?: string; reported?: string; departments?: [string, string, Basis][]; sources: string[] }
export interface Ministry { name: string; full: string; committee: string; departments?: string[]; placements: Placement[]; note?: string }
export interface Dims { height: number; heightBasis: string; floors?: number; floorsBasis?: string; basements?: number; floorArea?: string; floorAreaBasis?: string }
export interface Building {
  id: string; title: string; short?: string; num?: string; official: string; group: string; status: string; statusNote?: string;
  phase?: 'both' | 'plan' | 'today'; kicker: string; body: string; purpose?: string; opened?: string; architect?: string;
  history?: string; design?: string; materials?: string[]; dims?: Dims; occupants?: [string, string, Basis, string[]][];
  facts?: [string, string][]; links?: { label: string; href: string }[]; sources: string[]; confidence: string;
}
export interface Source { label: string; url: string; kind: string }

export const buildings = buildingsFile.buildings as unknown as Building[];
export const ministries = ministriesFile.ministries as unknown as Ministry[];
export const offices = ministriesFile.offices as unknown as { name: string; placements: Placement[] }[];
export const sources = sourcesFile as Record<string, Source>;
export const vistaAsOf = buildingsFile.asOf;
export const basisText = ministriesFile.basis as Record<Basis, string>;
export const groups = buildingsFile.groups as Record<string, string>;
export const statuses = buildingsFile.statuses as Record<string, string>;
export const dimBasis = buildingsFile.basis as Record<string, string>;
export const confidenceText = buildingsFile.confidence as Record<string, string>;

export const ministrySlug = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const titleOf = (id: string) => buildings.find((b) => b.id === id)!.title;

// Where a ministry works now: announced moves are left out, and a pair announced together reads as "1 or 2".
export function placesOf(m: Ministry) {
  const now = m.placements.filter((p) => p.basis === 'building' || p.basis === 'group');
  return { names: now.map((p) => titleOf(p.building)), ids: now.map((p) => p.building), group: now.length > 1 && now.every((p) => p.basis === 'group'), press: now.length === 1 && now[0].basis === 'group' };
}

// Everything the browser needs for one building's panel, with committees and sources resolved.
export const panels = buildings.map((b) => {
  const here = ministries.flatMap((m) => m.placements.filter((p) => p.building === b.id).map((p) => ({
    name: m.name, full: m.full, href: `/ministries/${ministrySlug(m.name)}/`, basis: p.basis, floors: p.floors, reported: p.reported,
    departments: (m.departments ?? []).map((d) => ({ name: d, floor: p.departments?.find((x) => x[0] === d)?.[1] })),
    committee: { name: committees.find((c) => c.id === m.committee)!.name, href: `/committees/${m.committee}/` }, note: m.note, sources: p.sources,
  })));
  const others = offices.flatMap((o) => o.placements.filter((p) => p.building === b.id).map((p) => ({ name: o.name, basis: p.basis, floors: p.floors, reported: p.reported, sources: p.sources })));
  const keys = [...new Set([...b.sources, ...here.flatMap((m) => m.sources), ...others.flatMap((m) => m.sources), ...(here.some((m) => m.departments.length) ? [ministriesFile.departmentsSource] : [])])];
  return { ...b, ministries: here, offices: others, sources: keys.map((k) => sources[k]) };
});
export type Panel = (typeof panels)[number];
