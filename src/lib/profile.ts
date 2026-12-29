import { supabase } from './supabase'
import type { Appliance, Area, Battery, Profile } from './types'

const KEY = 'powerwindow.profile.v1'

export const BATTERY_PRESETS: { name: string; battery: Battery }[] = [
  { name: 'Router UPS', battery: { capacityWh: 100, reservePct: 10, chargeW: 30 } },
  { name: '2.4 kWh inverter', battery: { capacityWh: 2400, reservePct: 20, chargeW: 600 } },
  { name: '5 kWh lithium', battery: { capacityWh: 5000, reservePct: 10, chargeW: 1500 } },
]

export const APPLIANCE_PRESETS: Omit<Appliance, 'id'>[] = [
  { name: 'Wi-Fi router', watts: 15, kind: 'backup', runMin: 0 },
  { name: 'LED lights', watts: 40, kind: 'backup', runMin: 0 },
  { name: 'Laptop', watts: 65, kind: 'backup', runMin: 0 },
  { name: 'TV', watts: 80, kind: 'backup', runMin: 0 },
  { name: 'Fridge', watts: 120, kind: 'backup', runMin: 0 },
  { name: 'Washing machine', watts: 500, kind: 'flexible', runMin: 90 },
  { name: 'Dishwasher', watts: 1200, kind: 'flexible', runMin: 120 },
  { name: 'Oven', watts: 2000, kind: 'flexible', runMin: 60 },
  { name: 'Geyser', watts: 3000, kind: 'flexible', runMin: 120 },
  { name: 'Kettle', watts: 2000, kind: 'flexible', runMin: 5 },
]

export const newId = () => Math.random().toString(36).slice(2, 10)

export const DEFAULT_PROFILE: Profile = {
  area: { id: 'demo-braamfontein', name: 'Braamfontein', region: 'City of Johannesburg' },
  battery: BATTERY_PRESETS[1].battery,
  appliances: ['Wi-Fi router', 'LED lights', 'Laptop', 'TV', 'Fridge', 'Washing machine', 'Oven'].map((n, i) => ({
    id: `default-${i}`,
    ...APPLIANCE_PRESETS.find((p) => p.name === n)!,
  })),
}

const num = (v: unknown, fallback: number, lo = 0, hi = 1e6) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback

/** Rebuilds a profile from stored JSON, dropping anything malformed. */
export function sanitize(raw: unknown): Profile {
  const r = (raw ?? {}) as Partial<Record<keyof Profile, unknown>>
  const d = DEFAULT_PROFILE
  const a = r.area as Partial<Area> | null | undefined
  const b = (r.battery ?? {}) as Partial<Battery>
  const apps = Array.isArray(r.appliances) ? (r.appliances as Partial<Appliance>[]) : d.appliances
  return {
    area: a && typeof a.id === 'string' ? { id: a.id, name: String(a.name ?? a.id), region: String(a.region ?? '') } : null,
    battery: {
      capacityWh: num(b.capacityWh, d.battery.capacityWh),
      reservePct: num(b.reservePct, d.battery.reservePct, 0, 95),
      chargeW: num(b.chargeW, d.battery.chargeW),
    },
    appliances: apps
      .filter((x) => x && typeof x.name === 'string')
      .map((x) => ({
        id: typeof x.id === 'string' ? x.id : newId(),
        name: String(x.name).slice(0, 60),
        watts: num(x.watts, 0, 0, 10000),
        kind: x.kind === 'flexible' ? 'flexible' : 'backup',
        runMin: num(x.runMin, 0, 0, 24 * 60),
      })),
  }
}

export function loadLocal(): Profile {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return sanitize(JSON.parse(raw))
  } catch {
    // Missing or unreadable storage: fall back to the defaults.
  }
  return structuredClone(DEFAULT_PROFILE)
}

export function saveLocal(p: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    // Storage unavailable: the profile still lives in memory.
  }
}

export async function loadRemote(userId: string): Promise<Profile | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('profiles').select('area, battery, appliances').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data ? sanitize(data) : null
}

export async function saveRemote(userId: string, p: Profile) {
  if (!supabase) return
  const { error } = await supabase
    .from('profiles')
    .upsert({ user_id: userId, area: p.area, battery: p.battery, appliances: p.appliances, updated_at: new Date().toISOString() })
  if (error) throw error
}
