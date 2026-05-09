import { useState, useEffect, useRef } from 'react'
import useTrafficSocket from '../hooks/useTrafficSocket'

const API = 'http://localhost:8000'

const REGIONS = {
  US: 'United States', GB: 'United Kingdom', DE: 'Germany',
  FR: 'France', IN: 'India', CN: 'China', JP: 'Japan',
  BR: 'Brazil', AU: 'Australia', CA: 'Canada', RU: 'Russia',
  KR: 'South Korea', SG: 'Singapore', ZA: 'South Africa',
  NG: 'Nigeria', MX: 'Mexico', ID: 'Indonesia', SA: 'Saudi Arabia',
  TR: 'Turkey', PK: 'Pakistan', UA: 'Ukraine', NL: 'Netherlands',
  IT: 'Italy', ES: 'Spain', PL: 'Poland',
}

const MODE_INFO = {
  flood:   { label: 'Flood Attack',     desc: 'Sends massive requests across all regions simultaneously', color: '#ef4444' },
  spike:   { label: 'Region Spike',     desc: 'Concentrates all traffic on a single target region',      color: '#f97316' },
  gradual: { label: 'Gradual Build-up', desc: 'Slowly ramps up traffic to bypass threshold detection',   color: '#eab308' },
}

// Generates stable fake user IDs for the user card display
function makeUsers(n) {
  return Array.from({ length: Math.min(n, 20) }, (_, i) => ({
    id: `U${String(i + 1).padStart(3, '0')}`,
    ip: `${10 + (i % 90)}.${(i * 7) % 256}.${(i * 13) % 256}.${(i * 17) % 256}`,
  }))
}

export default function HackPanel() {
  const { data, connected } = useTrafficSocket()
  const [users, setUsers]   = useState(10)
  const [mode, setMode]     = useState('flood')
  const [region, setRegion] = useState('CN')
  const [running, setRunning] = useState(false)
  const [feed, setFeed]     = useState([])
  const feedRef = useRef(null)
  const tickRef = useRef(0)

  const simData        = data?.simulation    || {}
  const stats          = data?.stats         || {}
  const blockedRegions = data?.blocked_regions || []
  const allowedRegions = data?.allowed_regions || []

  // Derive access status for the current simulation
  function getAccessStatus() {
    if (!running) return null
    if (mode === 'spike') {
      if (allowedRegions.includes(region)) return { status: 'ALLOWED', reason: 'Allow list override', color: '#3b82f6' }
      if (blockedRegions.includes(region)) return { status: 'BLOCKED', reason: `Region ${region} is blocked`, color: '#ef4444' }
      return { status: 'ALLOWED', reason: 'Region not blocked', color: '#10b981' }
    }
    // flood/gradual: show partial block info
    const blocked = blockedRegions.filter(r => !allowedRegions.includes(r))
    if (blocked.length === 0) return { status: 'ALL ALLOWED', reason: 'No regions blocked', color: '#10b981' }
    return { status: `${blocked.length} REGION(S) BLOCKED`, reason: `Blocked: ${blocked.join(', ')}`, color: '#f59e0b' }
  }

  // Sync running state from server
  useEffect(() => {
    if (simData.active !== undefined) setRunning(simData.active)
  }, [simData.active])

  // Live feed — update every tick
  useEffect(() => {
    if (!running || !data) return
    tickRef.current += 1
    const tick  = tickRef.current
    const rps   = stats.rps ?? 0
    const acc   = getAccessStatus()
    const statusTag = acc ? `[${acc.status}]` : ''
    const entry = {
      time: new Date().toLocaleTimeString(),
      msg:  `[${new Date().toLocaleTimeString()}] ${statusTag} ~${rps} req/s | users=${simData.users ?? users} | mode=${MODE_INFO[mode]?.label}`,
      type: acc?.status === 'BLOCKED' || acc?.status?.includes('BLOCKED')
        ? 'blocked-feed'
        : rps > 80 ? 'critical' : rps > 40 ? 'warn' : 'info',
    }
    setFeed(f => [entry, ...f].slice(0, 80))
  }, [data?.timestamp])

  async function startAttack() {
    const body = { users, mode, region: mode === 'spike' ? region : null }
    const res  = await fetch(`${API}/api/simulate/start`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    if (res.ok) {
      setRunning(true)
      tickRef.current = 0
      setFeed([])
      const now = new Date().toLocaleTimeString()
      setFeed([{ time: now, msg: `[${now}] ▶ Simulation started — ${users} dummy users | Mode: ${MODE_INFO[mode].label}`, type: 'system' }])
    }
  }

  async function stopAttack() {
    const res = await fetch(`${API}/api/simulate/stop`, { method: 'POST' })
    if (res.ok) {
      setRunning(false)
      const now = new Date().toLocaleTimeString()
      setFeed(f => [{ time: now, msg: `[${now}] ⏹ Simulation stopped — total sent: ${(simData.requests_sent ?? 0).toLocaleString()}`, type: 'system' }, ...f])
    }
  }

  const requestsSent = simData.requests_sent ?? 0
  const modeInfo     = MODE_INFO[mode]
  const accessStatus = getAccessStatus()
  const liveUsers    = running ? makeUsers(simData.users ?? users) : []
  const targetIsBlocked = mode === 'spike' && blockedRegions.includes(region) && !allowedRegions.includes(region)

  return (
    <div className="hack-layout">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon hack-icon">⚡</span>
          <span>Demo / Hack Panel</span>
        </div>
        <nav className="nav-links">
          <a href="/" className="nav-btn">Admin Panel</a>
          <a href="/user" className="nav-btn">User Panel</a>
          <span className={`ws-dot ${connected ? 'ws-on' : 'ws-off'}`} />
        </nav>
      </header>

      <div className="hack-body">
        {/* ── Controls ── */}
        <div className="hack-controls">

          {/* Live access status banner */}
          {running && accessStatus && (
            <div className="access-banner" style={{ borderColor: accessStatus.color, background: accessStatus.color + '15' }}>
              <span className="access-banner-status" style={{ color: accessStatus.color }}>
                {accessStatus.status === 'ALLOWED' || accessStatus.status === 'ALL ALLOWED' ? '✓' : '✕'}
                {' '}{accessStatus.status}
              </span>
              <span className="access-banner-reason">{accessStatus.reason}</span>
            </div>
          )}

          <div className="hack-card">
            <h2 className="hack-title">
              <span>Traffic Simulation Generator</span>
              <span className={`sim-status ${running ? 'sim-active' : ''}`}>
                {running ? '● RUNNING' : '○ IDLE'}
              </span>
            </h2>

            <div className="control-grid">
              {/* User count */}
              <div className="control-group">
                <label className="control-label">
                  Dummy Users —{' '}
                  <span style={{
                    fontWeight: 700,
                    color: users > 50 ? '#ef4444' : users > 25 ? '#f59e0b' : '#3b82f6',
                  }}>
                    {users}
                  </span>
                  {users > 50 && <span className="critical-label-inline"> 🚨 CRITICAL</span>}
                </label>

                {/* Threshold zone bar behind slider */}
                <div className="slider-zone-wrap">
                  <div className="slider-zone safe-zone"  style={{ width: '25%' }} />
                  <div className="slider-zone warn-zone"  style={{ width: '12.5%' }} />
                  <div className="slider-zone crit-zone"  style={{ width: '62.5%' }} />
                  <input type="range" min="1" max="200" value={users}
                    onChange={e => setUsers(+e.target.value)}
                    className="range-input range-overlay" disabled={running} />
                </div>

                {/* Threshold labels */}
                <div className="slider-labels">
                  <span style={{ color: '#10b981' }}>1 — Safe</span>
                  <span style={{ color: '#f59e0b' }}>25 — Warn</span>
                  <span style={{ color: '#ef4444' }}>50 — Critical ⚠</span>
                  <span style={{ color: '#6b7280' }}>200</span>
                </div>

                {/* Critical zone alert */}
                {users > 50 && (
                  <div className="crit-zone-alert">
                    <span className="crit-zone-title">🚨 CRITICAL ZONE — Launching will trigger:</span>
                    <div className="notif-badges">
                      <span className="notif-badge telegram-badge">📱 Telegram Alert</span>
                      <span className="notif-badge firebase-badge">🔥 Firebase Buzzer</span>
                    </div>
                  </div>
                )}

                <div className="quick-btns">
                  {[10, 25, 50, 100, 200].map(n => (
                    <button key={n}
                      className="quick-btn"
                      style={{ borderColor: n > 50 ? '#ef444444' : n > 25 ? '#f59e0b44' : undefined,
                               color:       n > 50 ? '#ef4444'   : n > 25 ? '#f59e0b'   : undefined }}
                      onClick={() => setUsers(n)} disabled={running}>{n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode */}
              <div className="control-group">
                <label className="control-label">Attack Mode</label>
                <div className="mode-cards">
                  {Object.entries(MODE_INFO).map(([key, info]) => (
                    <div key={key}
                      className={`mode-card ${mode === key ? 'mode-selected' : ''}`}
                      style={mode === key ? { borderColor: info.color, background: info.color + '11' } : {}}
                      onClick={() => !running && setMode(key)}
                    >
                      <span className="mode-label" style={mode === key ? { color: info.color } : {}}>{info.label}</span>
                      <span className="mode-desc">{info.desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Target region (spike only) */}
              {mode === 'spike' && (
                <div className="control-group">
                  <label className="control-label">Target Region</label>
                  <select className="region-select" value={region}
                    onChange={e => setRegion(e.target.value)} disabled={running}>
                    {Object.entries(REGIONS).map(([code, name]) => (
                      <option key={code} value={code}>{name} ({code})</option>
                    ))}
                  </select>
                  {targetIsBlocked && (
                    <p className="region-blocked-warn">⚠ Target is blocked — requests will be dropped by admin policy</p>
                  )}
                  {allowedRegions.includes(region) && (
                    <p className="region-allowed-notice">✅ Target is on allow list — access guaranteed regardless of blocks</p>
                  )}
                </div>
              )}

              {/* Launch / Stop */}
              <div className="action-row">
                <button
                  className="attack-btn"
                  style={{ background: running ? '#374151' : modeInfo.color }}
                  onClick={running ? stopAttack : startAttack}
                >
                  {running ? '⏹ Stop Simulation' : `▶ Launch ${modeInfo.label}`}
                </button>
              </div>
            </div>
          </div>

          {/* Stats row */}
          <div className="hack-stats-row">
            <HackStat label="Requests Sent"  value={requestsSent.toLocaleString()}       color="#3b82f6" />
            <HackStat label="Current RPS"    value={stats.rps ?? 0}                       color={running ? modeInfo.color : '#6b7280'} />
            <HackStat label="Active Users"   value={running ? (simData.users ?? 0) : 0}  color="#8b5cf6" />
            <HackStat label="Threat Level"   value={(stats.threat_level ?? 'safe').toUpperCase()}
              color={{ safe: '#10b981', warn: '#f59e0b', critical: '#ef4444' }[stats.threat_level] ?? '#10b981'} />
          </div>

          {/* Blocked notice */}
          {blockedRegions.length > 0 && (
            <div className="blocked-notice">
              🔒 Admin blocked: {blockedRegions.join(', ')} — traffic from these regions is being dropped
              {allowedRegions.length > 0 && <span className="allowed-override"> | ✅ Allow list overrides: {allowedRegions.join(', ')}</span>}
            </div>
          )}

          {/* Live user cards */}
          {running && liveUsers.length > 0 && (
            <div className="user-cards-section">
              <div className="user-cards-header">
                <span>Live Dummy Users ({simData.users ?? users} active{simData.users > 20 ? `, showing first 20` : ''})</span>
              </div>
              <div className="user-cards-grid">
                {liveUsers.map(u => {
                  const isTargetBlocked = mode === 'spike' && targetIsBlocked
                  const cardStatus = isTargetBlocked ? 'blocked' : 'sending'
                  return (
                    <div key={u.id} className={`user-card user-card-${cardStatus}`}>
                      <span className="user-card-id">{u.id}</span>
                      <span className="user-card-ip">{u.ip}</span>
                      <span className={`user-card-status ${cardStatus}`}>
                        {isTargetBlocked ? '✕ BLOCKED' : '● SENDING'}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* ── Live Feed ── */}
        <div className="hack-feed-panel">
          <div className="feed-header">
            <span>Live Request Feed</span>
            <button className="clear-btn" onClick={() => setFeed([])}>Clear</button>
          </div>
          <div className="feed-body" ref={feedRef}>
            {feed.length === 0
              ? <p className="feed-empty">Start simulation to see live feed…</p>
              : feed.map((entry, i) => (
                <div key={i} className={`feed-entry feed-${entry.type}`}>
                  {entry.msg}
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function HackStat({ label, value, color }) {
  return (
    <div className="hack-stat">
      <span className="hack-stat-val" style={{ color }}>{value}</span>
      <span className="hack-stat-label">{label}</span>
    </div>
  )
}
