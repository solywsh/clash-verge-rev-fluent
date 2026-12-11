import { Channel, invoke as tauriInvoke } from '@tauri-apps/api/core'
import { delayProxyByName } from 'tauri-plugin-mihomo-api'

import { Notice } from '@/components/base'

// Newer commands reject with { code, detail, operation }. Fluent notices expect Errors.
async function invoke<T>(
  cmd: string,
  args?: Record<string, unknown>,
): Promise<T> {
  try {
    return await tauriInvoke<T>(cmd, args)
  } catch (error) {
    if (error && typeof error === 'object' && 'detail' in error) {
      throw Object.assign(new Error(String(error.detail)), error)
    }
    throw error instanceof Error ? error : new Error(String(error))
  }
}

async function validateChange(result: Promise<IValidationOutcome>) {
  const outcome = await result
  if (outcome.status === 'invalid' || outcome.status === 'busy') {
    throw new Error(outcome.message || 'Configuration update in progress')
  }
}

export async function copyClashEnv() {
  return invoke<void>('copy_clash_env')
}

export async function getProfiles() {
  return invoke<IProfilesConfig>('get_profiles')
}

export async function enhanceProfiles() {
  return validateChange(invoke('enhance_profiles'))
}

export async function patchProfilesConfig(profiles: IProfilesConfig) {
  return validateChange(invoke('patch_profiles_config', { profiles }))
}

export async function createProfile(
  item: Partial<IProfileItem>,
  fileData?: string | null,
) {
  return invoke<void>('create_profile', { item, fileData })
}

export async function viewProfile(index: string) {
  return invoke<void>('view_profile', { index })
}

export async function openProfileDir(index: string) {
  return invoke<void>('open_profile_dir', { index })
}

export async function readProfileFile(index: string) {
  return invoke<string>('read_profile_file', { index })
}

export async function saveProfileFile(index: string, fileData: string) {
  return validateChange(invoke('save_profile_file', { index, fileData }))
}

export async function importProfile(url: string) {
  return invoke<void>('import_profile', {
    url,
    option: { with_proxy: true },
  })
}

export async function reorderProfile(activeId: string, overId: string) {
  return invoke<void>('reorder_profile', {
    activeId,
    overId,
  })
}

export async function updateProfile(index: string, option?: IProfileOption) {
  return invoke<void>('update_profile', { index, option })
}

export async function deleteProfile(index: string) {
  return invoke<void>('delete_profile', { index })
}

export async function patchProfile(
  index: string,
  profile: Partial<IProfileItem>,
) {
  return invoke<void>('patch_profile', { index, profile })
}

export async function getClashInfo() {
  return invoke<IClashInfo | null>('get_clash_info')
}

// Get runtime config which controlled by verge
export async function getRuntimeConfig() {
  return invoke<IConfigData | null>('get_runtime_config')
}

export async function getRuntimeYaml() {
  return invoke<string | null>('get_runtime_yaml')
}

export async function getRuntimeLogs() {
  return invoke<Record<string, [string, string][]>>('get_runtime_logs')
}

export async function patchClashConfig(payload: Partial<IConfigData>) {
  return invoke<void>('patch_clash_config', { payload })
}

export async function getVergeConfig() {
  return invoke<IVergeConfig>('get_verge_config')
}

export async function patchVergeConfig(payload: IVergeConfig) {
  return invoke<void>('patch_verge_config', { payload })
}

export async function getSystemProxy() {
  return invoke<{
    enable: boolean
    server: string
    bypass: string
  }>('get_sys_proxy')
}

export async function getAutotemProxy() {
  return invoke<{
    enable: boolean
    url: string
  }>('get_auto_proxy')
}

export async function changeClashCore(clashCore: string) {
  const failure = await invoke<{ detail: string } | null>('change_clash_core', {
    clashCore,
  })
  if (failure) throw new Error(failure.detail)
}

export async function restartCore() {
  return invoke<void>('restart_core')
}

export async function restartApp() {
  return invoke<void>('restart_app')
}

export async function getAppDir() {
  return invoke<string>('get_app_dir')
}

export async function openAppDir() {
  return invoke<void>('open_app_dir').catch((err) =>
    Notice.error(err?.message || err.toString(), 1500),
  )
}

export async function openCoreDir() {
  return invoke<void>('open_core_dir').catch((err) =>
    Notice.error(err?.message || err.toString(), 1500),
  )
}

export async function openLogsDir() {
  return invoke<void>('open_logs_dir').catch((err) =>
    Notice.error(err?.message || err.toString(), 1500),
  )
}

export async function openWebUrl(url: string) {
  const parsed = new URL(url)
  if (!['http:', 'https:'].includes(parsed.protocol))
    throw new Error('Invalid URL')
  return invoke<void>('plugin:opener|open_url', { url: parsed.href })
}

export async function cmdGetProxyDelay(
  name: string,
  timeout: number,
  url?: string,
) {
  return delayProxyByName(
    name,
    url || 'http://www.gstatic.com/generate_204',
    timeout,
  )
}

export async function cmdTestDelay(url: string) {
  return invoke<number>('test_delay', { url })
}

export async function invoke_uwp_tool() {
  return invoke<void>('invoke_uwp_tool').catch((err) =>
    Notice.error(err?.message || err.toString(), 1500),
  )
}

export async function getPortableFlag() {
  return invoke<boolean>('get_portable_flag')
}

export async function openDevTools() {
  return invoke('open_devtools')
}

export async function exitApp() {
  return invoke('exit_app')
}

export async function copyIconFile(
  path: string,
  name: 'common' | 'sysproxy' | 'tun',
) {
  return invoke<string>('copy_icon_file', {
    path,
    iconInfo: { name, previous_t: '', current_t: '' },
  })
}

export async function downloadIconCache(url: string, name: string) {
  return invoke<string>('download_icon_cache', { url, name })
}

export async function getNetworkInterfaces() {
  return invoke<string[]>('get_network_interfaces')
}

export async function getNetworkInterfacesInfo() {
  return invoke<INetworkInterface[]>('get_network_interfaces_info')
}

export async function createWebdavBackup() {
  return invoke<void>('create_webdav_backup')
}

export async function deleteWebdavBackup(filename: string) {
  return invoke<void>('delete_webdav_backup', { filename })
}

export async function restoreWebDavBackup(filename: string) {
  return invoke<void>('restore_webdav_backup', { filename })
}

export async function saveWebdavConfig(
  url: string,
  username: string,
  password: string,
) {
  return invoke<void>('save_webdav_config', {
    url,
    username,
    password,
  })
}

export async function listWebDavBackup() {
  const list: IWebDavFile[] = await invoke<IWebDavFile[]>('list_webdav_backup')
  list.map((item) => {
    item.filename = item.href.split('/').pop() as string
  })
  return list
}

// 配置校验结果（DNS 等）
export interface IValidationOutcome {
  status: 'valid' | 'invalid' | 'skipped' | 'busy'
  message?: string
}

// ===== Lightweight (轻量) 模式 =====
export async function entryLightweightMode() {
  return invoke<void>('entry_lightweight_mode')
}

// ===== 端口占用检测 =====
export async function isPortInUse(port: number) {
  return invoke<boolean>('is_port_in_use', { port })
}

// ===== DNS 设置 =====
export async function checkDnsConfigExists() {
  return (await invoke<string | null>('get_dns_config_content')) !== null
}

export async function getDnsConfigContent() {
  return (await invoke<string | null>('get_dns_config_content')) ?? ''
}

export async function saveDnsConfig(dnsConfig: Record<string, any>) {
  return invoke<void>('save_dns_config', { dnsConfig })
}

export async function validateDnsConfig() {
  return invoke<IValidationOutcome>('validate_dns_config')
}

export async function applyDnsConfig(apply: boolean) {
  return invoke<void>('apply_dns_config', { apply })
}

// ===== 本地备份 =====
export async function createLocalBackup() {
  return invoke<void>('create_local_backup')
}

export async function listLocalBackup() {
  return invoke<ILocalBackupFile[]>('list_local_backup')
}

export async function deleteLocalBackup(filename: string) {
  return invoke<void>('delete_local_backup', { filename })
}

export async function restoreLocalBackup(filename: string) {
  return invoke<void>('restore_local_backup', { filename })
}

// source: 待导入的备份文件绝对路径，返回导入后的文件名
export async function importLocalBackup(source: string) {
  return invoke<string>('import_local_backup', { source })
}

// destination: 导出目标绝对路径
export async function exportLocalBackup(filename: string, destination: string) {
  return invoke<void>('export_local_backup', { filename, destination })
}

// ===== 诊断信息导出 =====
export async function exportDiagnosticInfo() {
  return invoke<void>('export_diagnostic_info')
}

// ===== 流媒体解锁检测 =====
export async function getUnlockItems() {
  return invoke<IUnlockItem[]>('get_unlock_items')
}

export async function checkMediaUnlock() {
  return invoke<IUnlockItem[]>('check_media_unlock', {
    onComplete: new Channel<IUnlockItem>(),
  })
}

// ===== Home 仪表盘相关 =====
// 上游把 get_system_info 从「多行字符串」改成了结构体（tauri-plugin-clash-verge-sysinfo）。
export interface ISystemInfo {
  system_name: string
  system_version: string
  system_kernel_version: string
  system_arch: string
  app_version: string
  app_core_mode: string
  app_is_admin: boolean
}

export async function getSystemInfo() {
  return invoke<ISystemInfo>('get_system_info')
}

export async function getAppUptime() {
  return invoke<number>('get_app_uptime')
}

export async function getSystemHostname() {
  return invoke<string>('get_system_hostname')
}

export async function patchClashMode(payload: string) {
  return invoke<void>('patch_clash_mode', { payload })
}

export function getRuntimeState() {
  return invoke<{
    isAdmin: boolean
    mode: 'Service' | 'Sidecar' | 'NotRunning'
    service:
      | 'unknown'
      | 'ready'
      | 'notInstalled'
      | 'versionMismatch'
      | 'unavailable'
    serviceUsable: boolean
    serviceNeedsAttention: boolean
    pendingAction?: 'install' | 'uninstall' | 'reinstall' | 'forceReinstall'
    sidecarAllowed: boolean
    tunCapable: boolean
    opInFlight: boolean
    serviceUnavailableReason?: string
  }>('get_runtime_state')
}

export async function upgradeCore() {
  return invoke<{ upgraded: boolean }>('upgrade_clash_core', { force: false })
}

export function setDnsOverride(
  profileUid: string,
  enabled: boolean,
  confirmation?: string,
) {
  return invoke<
    { status: 'applied' } | { status: 'confirmation_required'; source: string }
  >('set_dns_override', { profileUid, enabled, confirmation })
}

async function installServiceAction(cmd: string) {
  const outcome = await invoke<
    { status: 'installed' } | { status: 'sidecar'; reason: string }
  >(cmd)
  if (outcome.status === 'sidecar') throw new Error(outcome.reason)
  // Installing only registers the service. Start the approved core before
  // reporting success or letting the caller enable TUN.
  await restartCore()
}

export function continueWithSidecar() {
  return invoke<void>('continue_with_sidecar')
}

export async function installService() {
  return installServiceAction('install_service')
}

export async function uninstallService() {
  return invoke<void>('uninstall_service')
}

export async function reinstallService() {
  return installServiceAction('reinstall_service')
}

export async function repairService() {
  return installServiceAction('repair_service')
}

export async function saveProxyPorts(settings: Partial<IVergeConfig>) {
  const result = await invoke<
    | { status: 'saved' }
    | { status: 'conflict'; port: number; transport: string }
  >('save_proxy_ports', {
    settings: {
      mixedPort: settings.verge_mixed_port ?? 7897,
      socks: {
        port: settings.verge_socks_port ?? 7898,
        enabled: !!settings.verge_socks_enabled,
      },
      http: {
        port: settings.verge_port ?? 7899,
        enabled: !!settings.verge_http_enabled,
      },
      redir: {
        port: settings.verge_redir_port ?? 7895,
        enabled: !!settings.verge_redir_enabled,
      },
      tproxy: {
        port: settings.verge_tproxy_port ?? 7896,
        enabled: !!settings.verge_tproxy_enabled,
      },
    },
  })
  if (result.status === 'conflict')
    throw new Error(
      result.transport.toUpperCase() + ' ' + result.port + ' in use',
    )
}

export async function recordSelectedNode(groupName: string, node: string) {
  await invoke<void>('record_selected_node', { groupName, node })
  await invoke<void>('sync_tray_proxy_selection')
}

type DownloadEvent =
  | { event: 'Started'; data: { contentLength?: number } }
  | { event: 'Progress'; data: { chunkLength: number } }
  | { event: 'Finished' }

export function installUpdate(
  version: string,
  progress: (event: DownloadEvent) => void,
) {
  const onEvent = new Channel<DownloadEvent>()
  onEvent.onmessage = progress
  return invoke<boolean>('install_update', { version, onEvent })
}
