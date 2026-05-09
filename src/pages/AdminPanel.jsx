import { useState } from 'react'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Filler, Tooltip,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import useTrafficSocket from '../hooks/useTrafficSocket'
import WorldMap from '../components/WorldMap'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip)

const API = 'http://localhost:8000'

const THREAT_COLOR = { safe: '#10b981', warn: '#f59e0b', critical: '#ef4444' }

const EVENT_ICONS = {
  REGION_BLOCKED: '🔒', REGION_UNBLOCKED: '🔓',
  REGION_ALLOWED: '✅', REGION_ALLOW_REMOVED: '🔄',
  SPIKE_DETECTED: '⚡', BURST_DETECTED: '💥',
  SIM_OVERLOAD: '🤖', SIMULATION_STARTED: '▶',
  SIMULATION_STOPPED: '⏹', ALERT_RESOLVED: '✔',
}

// Threshold helpers
function rpsLevel(rps) {
  if (rps >= 60) return 'critical'
  if (rps >= 30) return 'warn'
  return 'safe'
}
function latencyLevel(ms) {
  if (ms >= 300) return 'critical'
  if (ms >= 100) return 'warn'
  return 'safe'
}
function uptimeLevel(pct) {
  if (pct < 98) return 'critical'
  if (pct < 99.5) return 'warn'
  return 'safe'
}

const LEVEL_COLOR = { safe: '#10b981', warn: '#f59e0b', critical: '#ef4444' }
const LEVEL_ICON  = { safe: '✓', warn: '⚠', critical: '✕' }

export default function AdminPanel() {
  const { data, connected } = useTrafficSocket()
  const [acting, setActing] = useState({})   // tracks in-flight block/allow per region

  const stats         = data?.stats          || {}
  const regions       = data?.regions        || {}
  const alerts        = data?.alerts         || []
  const auditLogs     = data?.audit_logs     || []
  const blockedRegions  = data?.blocked_regions  || []
  const allowedRegions  = data?.allowed_regions  || []
  const rpsHistory    = data?.rps_history    || Array(60).fill(0)
  const threatLevel   = stats.threat_level   || 'safe'

  // --- API helpers ---
  async function apiAct(key, fn) {
    setActing(a => ({ ...a, [key]: true }))
    await fn()
    setActing(a => ({ ...a, [key]: false }))
  }

  const blockRegion   = (code) => apiAct(`b${code}`, () =>
    fetch(`${API}/api/block/${code}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ actor: 'admin' }) }))

  const unblockRegion = (code) => apiAct(`b${code}`, () =>
    fetch(`${API}/api/block/${code}`, { method: 'DELETE' }))

  const allowRegion   = (code) => apiAct(`a${code}`, () =>
    fetch(`${API}/api/allow/${code}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ actor: 'admin' }) }))

  const removeAllow   = (code) => apiAct(`a${code}`, () =>
    fetch(`${API}/api/allow/${code}`, { method: 'DELETE' }))

  const resolveAlert  = (id) => fetch(`${API}/api/alert/${id}/resolve`, { method: 'POST' })

  // --- Chart ---
  const chartLabels = Array.from({ length: 60 }, (_, i) => i % 10 === 0 ? `${60 - i}s` : '').reverse()
  const chartData = {
    labels: chartLabels,
    datasets: [{
      data: rpsHistory,
      fill: true,
      borderColor: THREAT_COLOR[threatLevel],
      backgroundColor: THREAT_COLOR[threatLevel] + '22',
      borderWidth: 2, pointRadius: 0, tension: 0.4,
    }],
  }
  const chartOptions = {
    responsive: true, maintainAspectRatio: false, animation: false,
    plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
    scales: {
      x: { ticks: { color: '#6b7280', maxTicksLimit: 8 }, grid: { color: '#1f2937' } },
      y: { ticks: { color: '#6b7280' }, grid: { color: '#1f2937' }, beginAtZero: true },
    },
  }

  // Region list sorted by count desc
  const totalTraffic = Object.values(regions).reduce((s, r) => s + r.count, 0)
  const regionList   = Object.entries(regions).sort((a, b) => b[1].count - a[1].count)

  return (
    <div className="admin-layout">

      {/* ── Top bar ── */}
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">◈</span>
          <span>Traffic Monitor</span>
        </div>
        <div className="stats-bar">
          <StatPill label="REQ/S"    value={stats.rps ?? 0}                          color="#3b82f6" />
          <StatPill label="TOTAL"    value={(stats.total_requests ?? 0).toLocaleString()} color="#8b5cf6" />
          <StatPill label="SESSIONS" value={stats.active_sessions ?? 0}              color="#06b6d4" />
          <StatPill label="UPTIME"   value={`${stats.uptime ?? 99.8}%`}              color="#10b981" />
          <StatPill label="LATENCY"  value={`${stats.response_time_ms ?? 0}ms`}      color="#f59e0b" />
          <div className="threat-badge" style={{
            background: THREAT_COLOR[threatLevel] + '22',
            color: THREAT_COLOR[threatLevel],
            border: `1px solid ${THREAT_COLOR[threatLevel]}55`,
          }}>
            <span className="pulse-dot" style={{ background: THREAT_COLOR[threatLevel] }} />
            {threatLevel.toUpperCase()}
          </div>
        </div>
        <nav className="nav-links">
          <a href="/user" className="nav-btn">User Panel</a>
          <a href="/hack" className="nav-btn nav-btn-red">Demo/Hack</a>
          <span className={`ws-dot ${connected ? 'ws-on' : 'ws-off'}`} title={connected ? 'Live' : 'Reconnecting'} />
        </nav>
      </header>

      <div className="admin-body">

        {/* ── Left panel ── */}
        <aside className="left-panel">

          {/* Health Monitoring */}
          <section className="panel-section">
            <h3 className="section-title">◼ Website Health</h3>
            <div className="health-metrics">
              <HealthMetric
                label="Uptime"
                value={`${stats.uptime ?? 99.8}%`}
                level={uptimeLevel(stats.uptime ?? 99.8)}
                bar={(stats.uptime ?? 99.8) / 100}
              />
              <HealthMetric
                label="Latency"
                value={`${stats.response_time_ms ?? 0}ms`}
                level={latencyLevel(stats.response_time_ms ?? 0)}
                bar={Math.min(1, (stats.response_time_ms ?? 0) / 1000)}
                invertBar
              />
              <HealthMetric
                label="RPS"
                value={stats.rps ?? 0}
                level={rpsLevel(stats.rps ?? 0)}
                bar={Math.min(1, (stats.rps ?? 0) / 120)}
                invertBar
              />
            </div>
            <div className="health-thresholds">
              <ThresholdKey label="Safe" color="#10b981" desc="Uptime≥99.5% | Lat<100ms | RPS<30" />
              <ThresholdKey label="Warn" color="#f59e0b" desc="Uptime≥98%   | Lat<300ms | RPS<60" />
              <ThresholdKey label="Crit" color="#ef4444" desc="Uptime<98%   | Lat≥300ms | RPS≥60" />
            </div>
          </section>

          {/* Active Alerts */}
          <section className="panel-section">
            <h3 className="section-title">
              <span>⚠ Active Alerts</span>
              <span className="badge-count">{alerts.length}</span>
            </h3>
            <div className="alerts-list">
              {alerts.length === 0
                ? <p className="empty-state">No active alerts</p>
                : alerts.map(a => (
                  <div key={a.id} className={`alert-card alert-${a.severity}`}>
                    <div className="alert-header">
                      <span className="alert-time">{a.timestamp}</span>
                      <button className="resolve-btn" onClick={() => resolveAlert(a.id)}>✕</button>
                    </div>
                    <p className="alert-msg">{a.message}</p>
                  </div>
                ))}
            </div>
          </section>

          {/* Audit Log */}
          <section className="panel-section audit-section">
            <h3 className="section-title">📋 Audit Log</h3>
            <div className="audit-list">
              {auditLogs.map(log => (
                <div key={log.id} className="audit-entry">
                  <div className="audit-meta">
                    <span className="audit-time">{log.timestamp}</span>
                    <span className="audit-actor">{log.actor}</span>
                  </div>
                  <div className="audit-detail">
                    <span className="audit-icon">{EVENT_ICONS[log.event_type] || '•'}</span>
                    <span>{log.details}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>

        {/* ── Center panel ── */}
        <main className="center-panel">
          <div className="map-container">
            <WorldMap regions={regions} />
          </div>
          <div className="chart-container">
            <div className="chart-header">
              <span className="chart-title">Requests / Second — Last 60s</span>
              <span className="chart-live">● LIVE</span>
            </div>
            <div className="chart-inner">
              <Line data={chartData} options={chartOptions} />
            </div>
          </div>
        </main>

        {/* ── Right panel ── */}
        <aside className="right-panel">

          {/* Blocked regions quick list */}
          {blockedRegions.length > 0 && (
            <section className="panel-section">
              <h3 className="section-title">🔒 Blocked</h3>
              <div className="blocked-list">
                {blockedRegions.map(code => (
                  <div key={code} className="blocked-chip">
                    <span>{regions[code]?.name || code}</span>
                    <button className="unblock-btn" onClick={() => unblockRegion(code)} disabled={acting[`b${code}`]}>
                      {acting[`b${code}`] ? '…' : 'Unblock'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Allowed regions quick list */}
          {allowedRegions.length > 0 && (
            <section className="panel-section">
              <h3 className="section-title">✅ Allow List</h3>
              <p className="allow-list-hint">These regions bypass the block list.</p>
              <div className="blocked-list">
                {allowedRegions.map(code => (
                  <div key={code} className="allowed-chip">
                    <span>{regions[code]?.name || code}</span>
                    <button className="remove-allow-btn" onClick={() => removeAllow(code)} disabled={acting[`a${code}`]}>
                      {acting[`a${code}`] ? '…' : 'Remove'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Region traffic control with distribution */}
          <section className="panel-section region-section">
            <h3 className="section-title">🌐 Region Traffic Control</h3>
            <div className="region-legend">
              <span className="legend-item" style={{ color: '#10b981' }}>● Safe</span>
              <span className="legend-item" style={{ color: '#f59e0b' }}>● Warn</span>
              <span className="legend-item" style={{ color: '#ef4444' }}>● Critical</span>
              <span className="legend-item" style={{ color: '#6b7280' }}>● Blocked</span>
              <span className="legend-item" style={{ color: '#3b82f6' }}>✅ Allowed</span>
            </div>
            <div className="region-list">
              {regionList.map(([code, region]) => {
                const isBlocked  = blockedRegions.includes(code)
                const isAllowed  = allowedRegions.includes(code)
                const pct        = totalTraffic > 0 ? Math.round((region.count / totalTraffic) * 100) : 0
                const statusColor = {
                  critical: '#ef4444', warn: '#f59e0b',
                  safe: '#10b981', blocked: '#6b7280',
                }[region.status] || '#6b7280'

                return (
                  <div key={code} className={`region-row ${isBlocked && !isAllowed ? 'region-blocked' : ''} ${isAllowed ? 'region-allowed-row' : ''}`}>
                    <div className="region-top">
                      <div className="region-info">
                        <span className="region-dot" style={{ background: isAllowed ? '#3b82f6' : statusColor }} />
                        <div>
                          <span className="region-name">{region.name}</span>
                          <span className="region-code">{code}</span>
                        </div>
                      </div>
                      <div className="region-right">
                        <span className="region-count" style={{ color: isAllowed ? '#3b82f6' : statusColor }}>
                          {region.count}
                        </span>
                        <span className="region-pct">{pct}%</span>
                      </div>
                    </div>

                    {/* Distribution bar */}
                    <div className="dist-bar-bg">
                      <div
                        className="dist-bar-fill"
                        style={{ width: `${pct}%`, background: isAllowed ? '#3b82f6' : statusColor }}
                      />
                    </div>

                    {/* Action buttons */}
                    <div className="region-actions">
                      <button
                        className={`block-btn ${isBlocked && !isAllowed ? 'unblock' : 'block'}`}
                        onClick={() => isBlocked && !isAllowed ? unblockRegion(code) : blockRegion(code)}
                        disabled={acting[`b${code}`]}
                        title={isBlocked && !isAllowed ? 'Remove block' : 'Block this region'}
                      >
                        {acting[`b${code}`] ? '…' : isBlocked && !isAllowed ? '🔓 Unblock' : '🔒 Block'}
                      </button>
                      <button
                        className={`allow-btn ${isAllowed ? 'unallow' : 'allow'}`}
                        onClick={() => isAllowed ? removeAllow(code) : allowRegion(code)}
                        disabled={acting[`a${code}`]}
                        title={isAllowed ? 'Remove from allow list' : 'Add to allow list (overrides block)'}
                      >
                        {acting[`a${code}`] ? '…' : isAllowed ? '✕ Allow' : '✅ Allow'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </aside>

      </div>
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────

function StatPill({ label, value, color }) {
  return (
    <div className="stat-pill" style={{ borderColor: color + '44' }}>
      <span className="stat-label">{label}</span>
      <span className="stat-value" style={{ color }}>{value}</span>
    </div>
  )
}

function HealthMetric({ label, value, level, bar, invertBar }) {
  const color = LEVEL_COLOR[level]
  const fillPct = invertBar ? (1 - bar) * 100 : bar * 100
  return (
    <div className="health-metric">
      <div className="health-metric-row">
        <span className="health-label">{label}</span>
        <span className="health-value" style={{ color }}>{value}</span>
        <span className="health-icon" style={{ color }}>{LEVEL_ICON[level]}</span>
      </div>
      <div className="health-bar-bg">
        <div className="health-bar-fill" style={{ width: `${Math.min(100, fillPct)}%`, background: color }} />
      </div>
    </div>
  )
}

function ThresholdKey({ label, color, desc }) {
  return (
    <div className="threshold-key">
      <span className="threshold-dot" style={{ background: color }} />
      <span className="threshold-label" style={{ color }}>{label}</span>
      <span className="threshold-desc">{desc}</span>
    </div>
  )
}
