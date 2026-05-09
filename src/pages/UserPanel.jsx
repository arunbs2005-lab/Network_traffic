import { useState } from 'react'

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

export default function UserPanel() {
  const [selectedRegion, setSelectedRegion] = useState('US')
  const [accessResult, setAccessResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [browsing, setBrowsing] = useState(false)

  async function checkAccess() {
    setLoading(true)
    setAccessResult(null)
    setBrowsing(false)
    try {
      const res = await fetch(`${API}/api/access/${selectedRegion}`)
      const json = await res.json()
      setAccessResult(json)
      setBrowsing(true)
    } catch {
      setAccessResult({ access: 'error', message: 'Could not reach server' })
    } finally {
      setLoading(false)
    }
  }

  const allowed = accessResult?.access === 'allowed'
  const blocked = accessResult?.access === 'blocked'

  return (
    <div className="user-layout">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">◈</span>
          <span>User Panel</span>
        </div>
        <nav className="nav-links">
          <a href="/" className="nav-btn">Admin Panel</a>
          <a href="/hack" className="nav-btn nav-btn-red">Demo/Hack</a>
        </nav>
      </header>

      <div className="user-body">
        <div className="user-selector-card">
          <h2 className="user-card-title">Genuine User Simulation</h2>
          <p className="user-card-sub">Select your region and try to browse the protected website.</p>

          <div className="selector-row">
            <label className="selector-label">Your Region</label>
            <select
              className="region-select"
              value={selectedRegion}
              onChange={e => { setSelectedRegion(e.target.value); setAccessResult(null); setBrowsing(false) }}
            >
              {Object.entries(REGIONS).map(([code, name]) => (
                <option key={code} value={code}>{name} ({code})</option>
              ))}
            </select>
          </div>

          <button
            className="browse-btn"
            onClick={checkAccess}
            disabled={loading}
          >
            {loading ? 'Checking access…' : '→ Browse Website'}
          </button>
        </div>

        {browsing && (
          <div className={`website-frame ${allowed ? 'frame-allowed' : 'frame-blocked'}`}>
            {blocked ? (
              <BlockedScreen region={REGIONS[selectedRegion]} />
            ) : (
              <MockWebsite region={REGIONS[selectedRegion]} />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function BlockedScreen({ region }) {
  return (
    <div className="blocked-screen">
      <div className="blocked-icon">🚫</div>
      <h1 className="blocked-title">Access Denied</h1>
      <p className="blocked-sub">Your region <strong>{region}</strong> has been blocked by security policy.</p>
      <div className="blocked-detail">
        <code>Error 403 — Region Blocked</code>
        <p>Contact your administrator if you believe this is an error.</p>
      </div>
    </div>
  )
}

function MockWebsite({ region }) {
  return (
    <div className="mock-website">
      <div className="mock-header">
        <span className="mock-logo">Corp</span>
        <nav className="mock-nav">
          <span>Home</span><span>Products</span><span>About</span><span>Contact</span>
        </nav>
        <span className="mock-access-badge">✓ Access Granted — {region}</span>
      </div>

      <div className="mock-hero">
        <h1>Welcome </h1>
        <p>Next-generation network security and traffic management platform.</p>
        <button className="mock-cta">Get Started →</button>
      </div>

      <div className="mock-cards">
        {['Real-time Monitoring', 'Global Protection', 'Threat Detection'].map(item => (
          <div key={item} className="mock-card">
            <div className="mock-card-icon">◆</div>
            <h3>{item}</h3>
            <p>Enterprise-grade {item.toLowerCase()} for your infrastructure.</p>
          </div>
        ))}
      </div>
    </div>
  )
}
