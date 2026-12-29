import { APPLIANCE_PRESETS, newId } from '../lib/profile'
import type { Appliance } from '../lib/types'

interface Props {
  appliances: Appliance[]
  onChange: (a: Appliance[]) => void
  backupW: number
  maxW: number
}

export function Appliances({ appliances, onChange, backupW, maxW }: Props) {
  const update = (id: string, patch: Partial<Appliance>) => onChange(appliances.map((a) => (a.id === id ? { ...a, ...patch } : a)))
  const add = (a: Omit<Appliance, 'id'>) => onChange([...appliances, { ...a, id: newId() }])
  const limited = Number.isFinite(maxW)
  const over = limited && backupW > maxW
  // Goal gradient: the bar shows how close the load is to what the battery can carry.
  const fill = limited ? (maxW > 0 ? Math.min(1, backupW / maxW) : 1) : 0

  const row = (a: Appliance) => (
    <li key={a.id} className={a.kind}>
      <input className="nm" aria-label="Appliance name" id={`name-${a.id}`} value={a.name} onChange={(e) => update(a.id, { name: e.target.value })} />
      <span className="unit w">
        <input
          aria-label={`${a.name} power`}
          id={`watts-${a.id}`}
          type="number"
          inputMode="numeric"
          min={0}
          max={10000}
          value={a.watts}
          onChange={(e) => update(a.id, { watts: Math.min(10000, Math.max(0, Number(e.target.value) || 0)) })}
        />
        <em>W</em>
      </span>
      <select
        aria-label={`${a.name} power source`}
        id={`kind-${a.id}`}
        className={`kind ${a.kind}`}
        value={a.kind}
        onChange={(e) => {
          const kind = e.target.value as Appliance['kind']
          update(a.id, { kind, runMin: kind === 'flexible' && !a.runMin ? 60 : a.runMin })
        }}
      >
        <option value="backup">Backup</option>
        <option value="flexible">Grid time</option>
      </select>
      <span className="unit rt">
        <input
          aria-label={`${a.name} run time`}
          id={`run-${a.id}`}
          type="number"
          inputMode="numeric"
          min={0}
          max={1440}
          disabled={a.kind === 'backup'}
          value={a.kind === 'backup' ? '' : a.runMin}
          placeholder="–"
          onChange={(e) => update(a.id, { runMin: Math.min(1440, Math.max(0, Number(e.target.value) || 0)) })}
        />
        <em>min</em>
      </span>
      <button type="button" className="icon x" aria-label={`Remove ${a.name}`} onClick={() => onChange(appliances.filter((x) => x.id !== a.id))}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 4 8 8M12 4l-8 8" />
        </svg>
      </button>
    </li>
  )

  // Miller's law: two small groups are easier to hold in mind than one long list.
  const groups = [
    { kind: 'backup', title: 'On battery', note: 'Runs from the battery during outages', items: appliances.filter((a) => a.kind === 'backup') },
    { kind: 'flexible', title: 'Needs grid time', note: 'Gets a slot while the power is on', items: appliances.filter((a) => a.kind === 'flexible') },
  ]

  return (
    <section className="panel" aria-labelledby="apps-h">
      <h2 id="apps-h">Appliances</h2>
      <div className={`load ${over ? 'bad' : ''}`}>
        <div className="load-row">
          <span>Backup load</span>
          <strong>{backupW} W</strong>
          <span className="load-max">{limited ? `of ${maxW} W` : 'no outages this week'}</span>
        </div>
        {limited && (
          <div className="meter" role="meter" aria-label="Backup load against what the battery can carry" aria-valuemin={0} aria-valuemax={maxW} aria-valuenow={backupW}>
            <i style={{ transform: `scaleX(${fill})` }} />
          </div>
        )}
        {limited && (
          <span className="load-note">
            {over ? `${backupW - maxW} W too much to last all week. Move something to grid time.` : `${maxW - backupW} W to spare. Your battery lasts through every outage this week.`}
          </span>
        )}
      </div>
      {groups.map((g) => (
        <div key={g.kind} className="group">
          <h3>
            <span className={`dot ${g.kind}`} aria-hidden="true" />
            {g.title} <span className="muted">· {g.items.length}</span>
          </h3>
          <p className="muted small">{g.note}</p>
          {g.items.length ? <ul className="apps">{g.items.map(row)}</ul> : <p className="muted small none">Nothing here yet</p>}
        </div>
      ))}
      <div className="add">
        {/* Hick's law: choosing a preset adds it in one step, with no separate Add button. */}
        <select
          id="preset"
          aria-label="Add a common appliance"
          value=""
          onChange={(e) => {
            const p = APPLIANCE_PRESETS.find((x) => x.name === e.target.value)
            if (p) add(p)
          }}
        >
          <option value="">Add a common appliance…</option>
          <optgroup label="On battery">
            {APPLIANCE_PRESETS.filter((p) => p.kind === 'backup').map((p) => (
              <option key={p.name} value={p.name}>
                {p.name} ({p.watts} W)
              </option>
            ))}
          </optgroup>
          <optgroup label="Needs grid time">
            {APPLIANCE_PRESETS.filter((p) => p.kind === 'flexible').map((p) => (
              <option key={p.name} value={p.name}>
                {p.name} ({p.watts} W)
              </option>
            ))}
          </optgroup>
        </select>
        <button type="button" className="ghost" onClick={() => add({ name: 'New appliance', watts: 100, kind: 'backup', runMin: 0 })}>
          Add custom
        </button>
      </div>
      <p className="muted small">The wattages are typical values. Check your appliance's label for the real figure.</p>
    </section>
  )
}
