// Mihomo data layer.
//
// Historically this talked to the mihomo HTTP external controller via axios.
// Upstream v2.5.1 keeps the external controller OFF by default and exposes the
// core over an IPC socket/named-pipe through `tauri-plugin-mihomo`. This module
// now bridges to that plugin (`tauri-plugin-mihomo-api`) instead, keeping the
// same exported function names and return shapes so existing consumers and the
// frontend `I*` types are unaffected.
import { invoke } from '@tauri-apps/api/core'
import { fetch as tauriFetch } from '@tauri-apps/plugin-http'
import {
  getVersion as mihomoGetVersion,
  getBaseConfig,
  updateGeo,
  getRules as mihomoGetRules,
  delayProxyByName,
  selectNodeForGroup,
  getProxyProviders as mihomoGetProxyProviders,
  getRuleProviders as mihomoGetRuleProviders,
  healthcheckProxyProvider,
  updateProxyProvider,
  updateRuleProvider,
  getConnections as mihomoGetConnections,
  closeConnection,
  closeAllConnections as mihomoCloseAllConnections,
  delayGroup,
} from 'tauri-plugin-mihomo-api'

const DEFAULT_TEST_URL = 'http://cp.cloudflare.com/generate_204'

/// Kept for backward compatibility. The mihomo plugin talks to the core over a
/// local IPC pipe, so there is no axios instance / controller endpoint to
/// (re)initialize anymore — this is now a no-op.
export const getAxios = async (_force: boolean = false) => {}

/// Get Version
export const getVersion = async () => {
  return (await mihomoGetVersion()) as {
    premium: boolean
    meta?: boolean
    version: string
  }
}

/// Get current base configs
export const getClashConfig = async () => {
  return (await getBaseConfig()) as unknown as IConfigData
}

/// Update geo data
export const updateGeoData = async () => {
  return updateGeo()
}

/// Get current rules
export const getRules = async () => {
  const response = await mihomoGetRules()
  return (response?.rules ?? []) as unknown as IRuleItem[]
}

/// Get Proxy delay
export const getProxyDelay = async (
  name: string,
  url?: string,
  timeout?: number,
) => {
  const result = await delayProxyByName(
    name,
    url || DEFAULT_TEST_URL,
    timeout || 10000,
  )
  return result as { delay: number }
}

/// Update the Proxy Choose
export const updateProxy = async (group: string, proxy: string) => {
  return selectNodeForGroup(group, proxy)
}

type GroupView = Omit<IProxyItem, 'all'> & {
  members: Array<{
    name: string
    kind: 'group' | 'node' | 'unresolved'
    recordId?: string
  }>
}

interface ProxyView {
  global?: GroupView
  groups: GroupView[]
  records: Record<string, IProxyItem & { source: { providerName?: string } }>
  standalone: string[]
}

// Resolve by record ID so two providers may safely expose the same node name.
export const getProxies = async () => {
  const view = await invoke<ProxyView>('get_proxy_view')
  const byId = (id: string): IProxyItem => {
    const { source, ...item } = view.records[id]
    return { ...item, provider: source.providerName }
  }
  const proxies = view.standalone.map(byId)
  const records: Record<string, IProxyItem> = Object.fromEntries(
    proxies.map((node) => [node.name, node]),
  )
  for (const { members, ...group } of view.groups) {
    records[group.name] = { ...group, all: members.map((m) => m.name) }
  }

  const missing = (name: string): IProxyItem => ({
    name,
    type: 'unknown',
    udp: false,
    xudp: false,
    tfo: false,
    mptcp: false,
    smux: false,
    history: [],
  })
  const expand = ({ members, ...group }: GroupView): IProxyGroupItem => ({
    ...group,
    all: members.map((member) => {
      if (member.kind === 'node' && member.recordId)
        return byId(member.recordId)
      if (
        member.kind === 'group' &&
        Object.prototype.hasOwnProperty.call(records, member.name)
      )
        return records[member.name]
      return missing(member.name)
    }),
  })
  const global = view.global
    ? expand(view.global)
    : { ...missing('GLOBAL'), all: [] }
  records.GLOBAL = { ...global, all: global.all.map((item) => item.name) }
  return {
    global,
    direct: records.DIRECT,
    groups: view.groups.map(expand),
    records,
    proxies,
  }
}

// get proxy providers
export const getProxyProviders = async () => {
  const response = await mihomoGetProxyProviders()

  const providers = (response.providers || {}) as Record<
    string,
    IProxyProviderItem
  >

  return Object.fromEntries(
    Object.entries(providers).filter(([, item]) => {
      const type = item.vehicleType.toLowerCase()
      return type === 'http' || type === 'file' || type === 'inline'
    }),
  )
}

export const getRuleProviders = async () => {
  const response = await mihomoGetRuleProviders()

  const providers = (response.providers || {}) as Record<
    string,
    IRuleProviderItem
  >

  return Object.fromEntries(
    Object.entries(providers).filter(([, item]) => {
      const type = item.vehicleType.toLowerCase()
      return type === 'http' || type === 'file'
    }),
  )
}

// proxy providers health check
export const providerHealthCheck = async (name: string) => {
  return healthcheckProxyProvider(name)
}

export const proxyProviderUpdate = async (name: string) => {
  return updateProxyProvider(name)
}

export const ruleProviderUpdate = async (name: string) => {
  return updateRuleProvider(name)
}

export const getConnections = async () => {
  const result = await mihomoGetConnections()
  return {
    ...result,
    connections: result.connections ?? [],
  } as unknown as IConnections
}

// Close specific connection
export const deleteConnection = async (id: string) => {
  await closeConnection(id)
}

// Close all connections
export const closeAllConnections = async () => {
  await mihomoCloseAllConnections()
}

// Get Group Proxy Delays
export const getGroupProxyDelays = async (
  groupName: string,
  url?: string,
  timeout?: number,
) => {
  const result = await delayGroup(
    groupName,
    url || DEFAULT_TEST_URL,
    timeout || 10000,
  )
  return result as Record<string, number>
}

// Is debug enabled
//
// The mihomo plugin does not expose the core's /debug endpoints, so the
// memory-GC debug affordance is disabled under the IPC data layer.
export const isDebugEnabled = async () => {
  return false
}

// GC — no-op (see isDebugEnabled).
export const gc = async () => {}

// Public IP / geolocation info (for the Home page IP card).
export interface IpInfo {
  ip: string
  country_code: string
  country: string
  region: string
  city: string
  organization: string
  asn: number
  asn_organization: string
  longitude: number
  latitude: number
  timezone: string
}

// Try a couple of public geoip services in order; first success wins.
const IP_CHECK_SERVICES: {
  url: string
  mapping: (data: any) => IpInfo
}[] = [
  {
    url: 'https://api.ip.sb/geoip',
    mapping: (data) => ({
      ip: data.ip || '',
      country_code: data.country_code || '',
      country: data.country || '',
      region: data.region || '',
      city: data.city || '',
      organization: data.organization || data.isp || '',
      asn: data.asn || 0,
      asn_organization: data.asn_organization || '',
      longitude: data.longitude || 0,
      latitude: data.latitude || 0,
      timezone: data.timezone || '',
    }),
  },
  {
    url: 'https://ipapi.co/json',
    mapping: (data) => ({
      ip: data.ip || '',
      country_code: data.country_code || '',
      country: data.country_name || '',
      region: data.region || '',
      city: data.city || '',
      organization: data.org || '',
      asn: data.asn ? parseInt(String(data.asn).replace('AS', '')) : 0,
      asn_organization: data.org || '',
      longitude: data.longitude || 0,
      latitude: data.latitude || 0,
      timezone: data.timezone || '',
    }),
  },
]

export const getIpInfo = async (): Promise<IpInfo> => {
  let lastErr: unknown
  for (const service of IP_CHECK_SERVICES) {
    try {
      const resp = await tauriFetch(service.url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data = await resp.json()
      return service.mapping(data)
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr ?? new Error('Failed to fetch IP info')
}
