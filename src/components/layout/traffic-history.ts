export type TrafficData = { up: number; down: number }

const intervals = 30

export function appendTraffic(samples: TrafficData[], next: TrafficData) {
  return [...samples.slice(-intervals), next]
}

// Share a scale between both directions. Square root keeps smaller changes
// visible alongside bursts without clipping fast connections at 10 MiB/s.
export function trafficPaths(samples: TrafficData[], smooth: boolean) {
  const peak = Math.max(1, ...samples.map(({ up, down }) => Math.max(up, down)))
  const path = (key: keyof TrafficData) => {
    let d = 'M0 59'
    let previousY = 59
    for (let i = 0; i <= intervals; i++) {
      const sample = samples[samples.length - 1 - intervals + i]
      const y = 59 - 56 * Math.sqrt(Math.max(0, sample?.[key] ?? 0) / peak)
      const x = i * 6
      if (!i) d = `M0 ${y}`
      else if (smooth) d += ` C${x - 3} ${previousY} ${x - 3} ${y} ${x} ${y}`
      else d += ` L${x} ${y}`
      previousY = y
    }
    return d
  }
  return { up: path('up'), down: path('down') }
}
