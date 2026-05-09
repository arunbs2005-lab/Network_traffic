import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const STATUS_COLOR = {
  critical: '#ef4444',
  warn:     '#f59e0b',
  safe:     '#10b981',
  blocked:  '#6b7280',
}

export default function WorldMap({ regions }) {
  const mapRef = useRef(null)
  const leafletRef = useRef(null)
  const markersRef = useRef({})
  const labelsRef = useRef({})

  useEffect(() => {
    if (leafletRef.current) return

    const map = L.map(mapRef.current, {
      center: [20, 0],
      zoom: 2,
      zoomControl: true,
      attributionControl: false,
      worldCopyJump: false,
    })

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; CartoDB',
      subdomains: 'abcd',
      maxZoom: 6,
    }).addTo(map)

    leafletRef.current = map

    return () => {
      map.remove()
      leafletRef.current = null
      markersRef.current = {}
      labelsRef.current = {}
    }
  }, [])

  useEffect(() => {
    if (!leafletRef.current || !regions) return
    const map = leafletRef.current

    Object.entries(regions).forEach(([code, region]) => {
      const color = STATUS_COLOR[region.status] || '#10b981'
      const radius = Math.max(6, Math.min(30, 6 + region.count / 8))

      if (markersRef.current[code]) {
        markersRef.current[code].setStyle({
          color,
          fillColor: color,
          radius,
          fillOpacity: region.status === 'blocked' ? 0.3 : 0.7,
        })
        // update tooltip
        markersRef.current[code].unbindTooltip()
        markersRef.current[code].bindTooltip(
          `<b>${region.name}</b><br/>Requests: ${region.count}<br/>Status: ${region.status}`,
          { permanent: false, direction: 'top', className: 'map-tooltip' }
        )
      } else {
        const marker = L.circleMarker([region.lat, region.lng], {
          radius,
          color,
          fillColor: color,
          fillOpacity: 0.7,
          weight: 1.5,
          opacity: 0.9,
        }).addTo(map)

        marker.bindTooltip(
          `<b>${region.name}</b><br/>Requests: ${region.count}<br/>Status: ${region.status}`,
          { permanent: false, direction: 'top', className: 'map-tooltip' }
        )

        markersRef.current[code] = marker

        // Permanent label
        const label = L.divIcon({
          className: 'region-label',
          html: `<span style="color:${color};font-size:10px;font-weight:600;text-shadow:0 0 4px #000,0 0 8px #000">${code}</span>`,
          iconAnchor: [0, -12],
        })
        L.marker([region.lat, region.lng], { icon: label, interactive: false }).addTo(map)
      }

      // Pulse ring for critical
      if (region.status === 'critical') {
        markersRef.current[code].setStyle({ weight: 3, opacity: 1 })
      }
    })
  }, [regions])

  return (
    <div
      ref={mapRef}
      style={{ width: '100%', height: '100%', background: '#0d1117', borderRadius: '8px' }}
    />
  )
}
