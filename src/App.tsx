import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useState } from 'react'
import { Appliances } from './components/Appliances'
import { AreaPicker } from './components/AreaPicker'
import { Auth } from './components/Auth'
import { BatteryPanel } from './components/BatteryPanel'
import { Footer } from './components/Footer'
import { Timeline } from './components/Timeline'
import { span, useIndicator, useTween } from './lib/motion'
import { backupLoad, maxBackupLoad, planRuns, simulateWeek, type DaySim } from './lib/planner'
import { loadLocal, loadRemote, saveLocal, saveRemote } from './lib/profile'
import { demoSource, liveSource } from './lib/source'
import { supabase } from './lib/supabase'
import { buildDays, dayLabel, duration, fmt, saNowMin, saToday, total } from './lib/time'
import type { AreaWeek, Day, Profile } from './lib/types'

const STAGES = [0, 1, 2, 3, 4, 5, 6, 7, 8]

function headline(day: Day, sim: DaySim, isToday: boolean, stage: number): string {
  const when = isToday ? 'today' : 'on this day'
  if (!day.outages.length) return stage ? `No load-shedding for your area ${when}` : 'No load-shedding at stage 0'
  const short = sim.outages.find((o) => !o.covered)
  if (short) return `Your backup runs out at ${fmt(short.slot.start + short.runtimeMin)}`
  const n = day.outages.length
  if (n === 1) return `Your backup covers ${isToday ? "today's" : 'the'} outage`
  return `Your backup covers all ${n} outages ${when}`
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile>(loadLocal)
  const [remoteReady, setRemoteReady] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [week, setWeek] = useState<AreaWeek | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [current, setCurrent] = useState<number | null>(null)
  const [override, setOverride] = useState<number | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [now, setNow] = useState(() => new Date())
  const [copied, setCopied] = useState(false)

  const userId = session?.user.id ?? null
  const source = userId ? liveSource : demoSource
  // A saved area only works with the source it came from.
  const area = profile.area && profile.area.id.startsWith('demo-') === (source.mode === 'demo') ? profile.area : null
  const areaId = area?.id ?? null

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    client.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = client.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])

  // On sign-in, the saved profile wins. A new account starts from what's on this device.
  useEffect(() => {
    setRemoteReady(false)
    if (!userId) return
    let live = true
    loadRemote(userId)
      .then(async (remote) => {
        if (!live) return
        if (remote) setProfile(remote)
        else await saveRemote(userId, loadLocal())
        if (live) setRemoteReady(true)
      })
      .catch(() => live && setNotice('Could not load your saved profile. Changes are kept on this device for now.'))
    return () => {
      live = false
    }
  }, [userId])

  useEffect(() => {
    saveLocal(profile)
    if (!userId || !remoteReady) return
    const t = setTimeout(() => saveRemote(userId, profile).catch(() => setNotice('Could not save your changes to your account.')), 800)
    return () => clearTimeout(t)
  }, [profile, userId, remoteReady])

  useEffect(() => {
    let live = true
    setCurrent(null)
    source
      .stage()
      .then((s) => live && setCurrent(s))
      .catch(() => live && setNotice('Could not get the current stage. Pick one below.'))
    return () => {
      live = false
    }
  }, [source])

  useEffect(() => {
    if (!area) {
      setWeek(null)
      return
    }
    let live = true
    setLoading(true)
    setError(null)
    source
      .week(area)
      .then((w) => live && setWeek(w))
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
    // The area object is rebuilt on every render; its id is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areaId, source])

  // The tab icon animates while a schedule loads, so a background tab shows it is working.
  useEffect(() => {
    if (!loading) return
    window.pwIcon?.start()
    return () => window.pwIcon?.stop()
  }, [loading])

  const today = saToday(now)
  const nowMin = saNowMin(now)
  const stage = override ?? current ?? 0
  const days = useMemo(() => (week ? buildDays(week.days, stage).filter((d) => d.date >= today) : []), [week, stage, today])
  const loadW = backupLoad(profile.appliances)
  const sims = useMemo(() => simulateWeek(days, profile.battery, loadW), [days, profile.battery, loadW])
  const maxW = useMemo(() => maxBackupLoad(days, profile.battery), [days, profile.battery])
  const idx = Math.max(0, days.findIndex((d) => d.date === picked))
  const day = days[idx]
  const sim = sims[idx]
  const isToday = day?.date === today
  const plan = useMemo(
    () => (day ? planRuns(profile.appliances, day.outages, { from: isToday ? Math.ceil(nowMin / 5) * 5 : 0 }) : null),
    [day, profile.appliances, isToday, nowMin],
  )
  const lowest = sim ? Math.min(...sim.points.map((p) => p.pct)) : 100
  const allGood = sim ? sim.outages.every((o) => o.covered) : true
  const coveredN = sim ? sim.outages.filter((o) => o.covered).length : 0
  const goodDays = sims.filter((s) => s.outages.every((o) => o.covered)).length

  const copyPlan = async () => {
    if (!day || !sim || !plan || !area) return
    const lines = [
      `PowerWindow plan: ${area.name}, ${dayLabel(day.date, today)}, stage ${stage}`,
      ...(sim.outages.length
        ? sim.outages.map((o) => `Power off ${fmt(o.slot.start)}–${fmt(o.slot.end)}${o.covered ? '' : ` (battery ${duration(o.shortMin)} short)`}`)
        : ['No outages']),
      ...plan.runs.map((r) => `Run the ${r.appliance.name.toLowerCase()} ${fmt(r.start)}–${fmt(r.end)}`),
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      setNotice('Could not copy the plan. Your browser blocked the clipboard.')
    }
  }

  const set = (patch: Partial<Profile>) => setProfile((p) => ({ ...p, ...patch }))
  const stageRef = useIndicator<HTMLDivElement>(STAGES.indexOf(stage))
  const daysRef = useIndicator<HTMLDivElement>(idx, days.map((d) => d.date).join())

  // Keep the chosen day in view when the tabs scroll sideways.
  useEffect(() => {
    const b = daysRef.current?.querySelectorAll('button')[idx]
    b?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [idx, daysRef])

  return (
    <>
      <header className="top">
        <div className="wrap top-row">
          <a className="brand" href="./">
            {/* A sash window lit with power, one pane dark: a load-shedding slot. */}
            <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
              <rect width="64" height="64" rx="14" fill="#1d1d1f" />
              <path
                fill="#ffd60a"
                d="M12 19a7 7 0 0 1 7-7h26a7 7 0 0 1 7 7v7a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2zM12 34a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2h-9a7 7 0 0 1-7-7z"
              />
              <path fill="#3a3a3c" d="M34 34a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a7 7 0 0 1-7 7h-9a2 2 0 0 1-2-2z" />
            </svg>
            PowerWindow
          </a>
          <Auth session={session} />
        </div>
      </header>

      <main>
        <section className="band controls">
          <div className="wrap controls-row">
            <AreaPicker area={area} source={source} onPick={(a) => set({ area: a })} />
            <div className="stage">
              <span className="label" id="stage-l">
                Stage
              </span>
              <div className="seg" ref={stageRef} role="group" aria-labelledby="stage-l">
                {STAGES.map((s) => (
                  <button key={s} type="button" aria-pressed={s === stage} onClick={() => setOverride(s === current ? null : s)}>
                    {s === 0 ? 'Off' : s}
                  </button>
                ))}
              </div>
              <span className="muted small">
                {current === null
                  ? 'Checking the current stage…'
                  : override === null
                    ? `Current stage${source.mode === 'demo' ? ' in the sample' : ''}: ${current}`
                    : (
                        <>
                          Previewing stage {override} ·{' '}
                          <button type="button" className="link" onClick={() => setOverride(null)}>
                            Back to stage {current}
                          </button>
                        </>
                      )}
              </span>
            </div>
          </div>
        </section>

        {notice && (
          <div className="wrap">
            <p className="notice" role="status">
              {notice}{' '}
              <button type="button" className="link" onClick={() => setNotice(null)}>
                Dismiss
              </button>
            </p>
          </div>
        )}

        {!area && <Steps />}
        {area && loading && !week && <Skeleton label={`Loading the schedule for ${area.name}…`} />}
        {area && error && <EmptyState text={error} />}

        {day && sim && plan && (
          <>
            <section className="band hero" id="today">
              <div className="wrap">
                <div className="days scroll" ref={daysRef} role="tablist" aria-label="Day">
                  {days.map((d, i) => (
                    <button key={d.date} type="button" role="tab" aria-selected={i === idx} onClick={() => setPicked(d.date)}>
                      {dayLabel(d.date, today)}
                    </button>
                  ))}
                </div>
                <div className="headline">
                  {/* Von Restorff and peak-end: one clear signal, and a small celebration when the day is covered. */}
                  <span key={String(allGood)} className={`status ${allGood ? 'ok' : 'bad'}`} aria-hidden="true">
                    <svg viewBox="0 0 24 24">{allGood ? <path d="m6 12.5 4 4 8-9" /> : <path d="M12 7v6m0 4h.01" />}</svg>
                  </span>
                  <h1 key={headline(day, sim, isToday, stage)} className="swap">
                    {headline(day, sim, isToday, stage)}
                  </h1>
                </div>
                <Timeline outages={day.outages} sim={sim} runs={plan.runs} nowMin={isToday ? nowMin : null} />
                <dl className="kpis">
                  <div>
                    <dt>Power off</dt>
                    <dd>
                      <Num value={total(day.outages)} format={(m) => (m < 0.5 ? 'None' : duration(m))} />
                    </dd>
                  </div>
                  <div className={allGood ? '' : 'alert'}>
                    <dt>Lowest battery</dt>
                    <dd className={allGood ? '' : 'bad'}>
                      <Num value={lowest} format={(n) => `${Math.round(n)}%`} start={100} />
                    </dd>
                  </div>
                  <div>
                    <dt>Backup load</dt>
                    <dd>
                      <Num value={loadW} format={(n) => `${Math.round(n)} W`} />
                    </dd>
                  </div>
                </dl>
                <p className="muted small">Assumes the battery is full at midnight at the start of today. Times are South African time.</p>
              </div>
            </section>

            <section className="band" id="setup">
              <div className="wrap cols">
                <div className="stack">
                  <section className="panel" aria-labelledby="out-h">
                    <div className="panel-head">
                      <h2 id="out-h">Outages</h2>
                      {sim.outages.length > 0 && (
                        <span className={`muted small ${allGood ? 'done' : ''}`}>
                          {coveredN} of {sim.outages.length} covered
                        </span>
                      )}
                    </div>
                    {sim.outages.length > 0 && (
                      // Goal gradient: one segment per outage, filled in as each is covered.
                      <div className="progress" aria-hidden="true">
                        {sim.outages.map((o) => (
                          <i key={o.slot.start} className={o.covered ? 'ok' : 'bad'} />
                        ))}
                      </div>
                    )}
                    {sim.outages.length ? (
                      <ul className="rows">
                        {sim.outages.map((o) => (
                          <li key={o.slot.start} className={o.covered ? undefined : 'short'}>
                            <strong>
                              {fmt(o.slot.start)}–{fmt(o.slot.end)}
                            </strong>
                            <span className="muted">{duration(o.slot.end - o.slot.start)}</span>
                            <span>
                              Battery {Math.round(o.startPct)}% → {Math.round(o.endPct)}%
                            </span>
                            <span className={`state ${o.covered ? 'ok' : 'bad'}`}>{o.covered ? 'Covered' : `${duration(o.shortMin)} short`}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">No outages scheduled for this day</p>
                    )}
                  </section>

                  <section className="panel" aria-labelledby="plan-h">
                    <h2 id="plan-h">When to run heavy appliances</h2>
                    {plan.runs.length || plan.unplaced.length ? (
                      <ul className="rows">
                        {plan.runs.map((r) => (
                          <li key={r.appliance.id} className="run">
                            <strong>
                              {fmt(r.start)}–{fmt(r.end)}
                            </strong>
                            <span>{r.appliance.name}</span>
                            <span className="muted">{r.appliance.watts} W</span>
                          </li>
                        ))}
                        {plan.unplaced.map((a) => (
                          <li key={a.id} className="run">
                            <strong className="bad">No slot</strong>
                            <span>{a.name}</span>
                            <span className="muted">needs {duration(a.runMin)} of grid power {isToday ? 'before midnight' : 'in one go'}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">Add an appliance that needs grid time, like a washing machine, and it gets a slot here</p>
                    )}
                    <p className="muted small">Runs go one at a time, heaviest first, and finish 15 minutes before the next outage</p>
                  </section>
                </div>
                <div className="stack">
                  <BatteryPanel battery={profile.battery} onChange={(battery) => set({ battery })} />
                  <Appliances appliances={profile.appliances} onChange={(appliances) => set({ appliances })} backupW={loadW} maxW={maxW} />
                </div>
              </div>
            </section>

            <section className="band weekband" id="week">
              <div className="wrap">
                <h2>The week ahead at stage {stage}</h2>
                <ul className="week">
                  {days.map((d, i) => {
                    const s = sims[i]
                    const short = s.outages.filter((o) => !o.covered).reduce((t, o) => t + o.shortMin, 0)
                    return (
                      <li key={d.date}>
                        <button type="button" aria-current={i === idx} onClick={() => setPicked(d.date)}>
                          <span className="wk-day">{dayLabel(d.date, today)}</span>
                          <span className="wk-track" aria-hidden="true">
                            {d.outages.map((o, j) => (
                              <i key={j} style={span(o.start, o.end)} />
                            ))}
                          </span>
                          <span className="wk-off">{d.outages.length ? `${duration(total(d.outages))} off` : 'No outages'}</span>
                          <span className={`state ${short ? 'bad' : 'ok'}`}>{short ? `${duration(short)} short` : 'Covered'}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {/* Peak-end: the page closes on a summary and something useful to take away. */}
                <div className="wrapup">
                  <div>
                    <strong>
                      {goodDays === days.length
                        ? `You're covered every day at stage ${stage}`
                        : `${goodDays} of ${days.length} days fully covered at stage ${stage}`}
                    </strong>
                    <span className="muted">
                      {goodDays === days.length
                        ? 'Your battery lasts through every outage this week'
                        : 'Lower your backup load or add capacity to cover the rest'}
                    </span>
                    <div className="progress" aria-hidden="true">
                      {sims.map((s, i) => (
                        <i key={days[i].date} className={s.outages.every((o) => o.covered) ? 'ok' : 'bad'} />
                      ))}
                    </div>
                  </div>
                  <button type="button" onClick={copyPlan} aria-live="polite">
                    {copied ? 'Copied' : `Copy ${isToday ? "today's" : 'this'} plan`}
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <Footer
        mode={source.mode}
        canSignIn={Boolean(supabase)}
        dataSource={week?.source}
        outages={day?.outages ?? null}
        dayName={day ? dayLabel(day.date, today) : null}
        sections={Boolean(day)}
      />
    </>
  )
}

/** A figure that counts to its new value instead of jumping. */
function Num({ value, format, start = 0 }: { value: number; format: (n: number) => string; start?: number }) {
  const [v] = useTween([value], 700, [start])
  return <>{format(v)}</>
}

/** First visit: three short steps, the first one ready to do. */
function Steps() {
  const steps = [
    ['Find your area', 'Search for your suburb above'],
    ['Set your battery', 'Choose a preset or enter your own'],
    ['Add appliances', 'See what lasts, and when to run the rest'],
  ]
  return (
    <section className="band">
      <ol className="wrap steps">
        {steps.map(([t, d], i) => (
          <li key={t} className={i === 0 ? 'now' : undefined}>
            <span className="n">{i + 1}</span>
            <strong>{t}</strong>
            <span className="muted small">{d}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Doherty threshold: the page's shape appears straight away while the schedule loads. */
function Skeleton({ label }: { label: string }) {
  return (
    <section className="band" role="status" aria-label={label}>
      <div className="wrap skel">
        <i className="s-tabs" />
        <i className="s-h1" />
        <i className="s-tl" />
        <div className="s-kpis">
          <i />
          <i />
          <i />
        </div>
      </div>
    </section>
  )
}

function EmptyState({ text }: { text: string }) {
  return (
    <section className="band">
      <div className="wrap empty">{text}</div>
    </section>
  )
}
