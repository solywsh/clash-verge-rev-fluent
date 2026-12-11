import { useTheme } from '@mui/material'
import { useState } from 'react'

import { useFluentTheme } from '../../pages/_fluent_theme'

import { trafficPaths, type TrafficData } from './traffic-history'

export function TrafficGraph({ samples }: { samples: TrafficData[] }) {
  const { palette } = useTheme()
  const theme = useFluentTheme()
  const [smooth, setSmooth] = useState(true)
  const { up, down } = trafficPaths(samples, smooth)

  return (
    <svg
      viewBox="0 0 180 60"
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      fill="none"
      strokeWidth={1.6}
      strokeLinejoin="round"
      style={{ cursor: 'pointer' }}
      onClick={() => setSmooth((current) => !current)}
    >
      <path d="M0 9H180 M0 34H180" stroke={palette.divider} strokeWidth={0.8} />
      <path d={up} stroke={theme.colorPaletteGoldBorderActive} opacity={0.85} />
      <path d={down} stroke={theme.colorBrandStroke1} />
    </svg>
  )
}
