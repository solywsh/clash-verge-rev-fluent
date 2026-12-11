import useSWRSubscription from 'swr/subscription'

import {
  appendTraffic,
  type TrafficData,
} from '@/components/layout/traffic-history'
import { createMihomoWs, type MihomoWsHandle } from '@/utils/websocket'

// Both cards and the plot must consume the same frames, including identical
// consecutive samples. The plugin sends Text only, even when a core exits.
export function useTraffic(enabled: boolean) {
  const { data: samples = [] } = useSWRSubscription<
    TrafficData[],
    Error,
    'getRealtimeTraffic' | null
  >(enabled ? 'getRealtimeTraffic' : null, (_, { next }) => {
    let active = true
    let socket: MihomoWsHandle | undefined
    let timer: ReturnType<typeof setTimeout>
    let generation = 0
    const connect = () => {
      const id = ++generation
      socket?.close()
      const arm = () => {
        clearTimeout(timer)
        timer = setTimeout(connect, 5000)
      }
      arm()
      socket = createMihomoWs(
        { stream: 'traffic' },
        {
          onmessage({ data }) {
            if (!active || generation !== id) return
            const sample: TrafficData = JSON.parse(data)
            if (!Number.isFinite(sample.up) || !Number.isFinite(sample.down))
              return
            arm()
            next(null, (history = []) => appendTraffic(history, sample))
          },
          onerror() {
            if (active && generation === id) arm()
          },
        },
      )
    }
    connect()
    return () => {
      active = false
      clearTimeout(timer)
      socket?.close()
    }
  })
  return { samples, traffic: samples[samples.length - 1] ?? { up: 0, down: 0 } }
}
