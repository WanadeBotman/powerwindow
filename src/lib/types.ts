/** A span of time in minutes from local midnight. `end` is exclusive. */
export interface Slot {
  start: number
  end: number
}

export interface Area {
  id: string
  name: string
  region: string
}

/** One day of an area's schedule. `stages[n - 1]` holds the outage ranges for stage n, e.g. "16:00-18:30". */
export interface AreaDay {
  date: string
  stages: string[][]
}

export interface AreaWeek {
  area: Area
  days: AreaDay[]
  source: string
}

/** A day's outages after the stage has been applied and overnight slots split. */
export interface Day {
  date: string
  outages: Slot[]
}

export interface Battery {
  /** Total battery capacity in watt-hours. */
  capacityWh: number
  /** Charge the battery must keep in reserve, in percent. Lead-acid is usually 50, lithium 10–20. */
  reservePct: number
  /** Rate the battery recharges at while grid power is on, in watts. */
  chargeW: number
}

/** `backup` appliances run off the battery during outages. `flexible` ones need a slot while the grid is on. */
export type ApplianceKind = 'backup' | 'flexible'

export interface Appliance {
  id: string
  name: string
  watts: number
  kind: ApplianceKind
  /** How long a flexible appliance needs to run, in minutes. */
  runMin: number
}

export interface Profile {
  area: Area | null
  battery: Battery
  appliances: Appliance[]
}
