import { BATTERY_PRESETS } from '../lib/profile'
import type { Battery } from '../lib/types'

const FIELDS: { key: keyof Battery; label: string; unit: string; hint: string; max: number }[] = [
  { key: 'capacityWh', label: 'Capacity', unit: 'Wh', hint: 'On the battery label, e.g. 2.4 kWh = 2400 Wh', max: 100000 },
  { key: 'reservePct', label: 'Keep in reserve', unit: '%', hint: 'Lithium 10–20%, lead-acid about 50%', max: 95 },
  { key: 'chargeW', label: 'Charge rate', unit: 'W', hint: 'How fast it refills while power is on', max: 20000 },
]

export function BatteryPanel({ battery, onChange }: { battery: Battery; onChange: (b: Battery) => void }) {
  return (
    <section className="panel" aria-labelledby="battery-h">
      <h2 id="battery-h">Backup battery</h2>
      <div className="presets" role="group" aria-label="Battery presets">
        {BATTERY_PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            className="chip"
            aria-pressed={JSON.stringify(p.battery) === JSON.stringify(battery)}
            onClick={() => onChange({ ...p.battery })}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="fields">
        {FIELDS.map((f) => (
          <label key={f.key} className="field" htmlFor={`bat-${f.key}`}>
            <span>{f.label}</span>
            <span className="unit">
              <input
                id={`bat-${f.key}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={f.max}
                value={battery[f.key]}
                onChange={(e) => onChange({ ...battery, [f.key]: Math.min(f.max, Math.max(0, Number(e.target.value) || 0)) })}
              />
              <em>{f.unit}</em>
            </span>
            <small>{f.hint}</small>
          </label>
        ))}
      </div>
    </section>
  )
}
