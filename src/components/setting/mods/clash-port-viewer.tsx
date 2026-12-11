import { Switch as FluentSwitch, Input } from '@fluentui/react-components'
import { useLockFn } from 'ahooks'
import { forwardRef, useImperativeHandle, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { DialogRef, Notice } from '@/components/base'
import { useClashInfo } from '@/hooks/use-clash'
import { useVerge } from '@/hooks/use-verge'
import { saveProxyPorts } from '@/services/cmds'
import getSystem from '@/utils/get-system'

import { Expander } from '../../fluent/expander'
const OS = getSystem()

export const ClashPortViewer = forwardRef<DialogRef>((props, ref) => {
  const { t } = useTranslation()

  const { clashInfo, mutateInfo } = useClashInfo()
  const { verge, mutateVerge } = useVerge()
  const [, setOpen] = useState(false)
  const [redirPort, setRedirPort] = useState(
    verge?.verge_redir_port ?? clashInfo?.redir_port ?? 7895,
  )
  const [redirEnabled, setRedirEnabled] = useState(
    verge?.verge_redir_enabled ?? false,
  )
  const [tproxyPort, setTproxyPort] = useState(
    verge?.verge_tproxy_port ?? clashInfo?.tproxy_port ?? 7896,
  )
  const [tproxyEnabled, setTproxyEnabled] = useState(
    verge?.verge_tproxy_enabled ?? false,
  )
  const [mixedPort, setMixedPort] = useState(
    verge?.verge_mixed_port ?? clashInfo?.mixed_port ?? 7897,
  )
  const [socksPort, setSocksPort] = useState(
    verge?.verge_socks_port ?? clashInfo?.socks_port ?? 7898,
  )
  const [socksEnabled, setSocksEnabled] = useState(
    verge?.verge_socks_enabled ?? false,
  )
  const [port, setPort] = useState(verge?.verge_port ?? clashInfo?.port ?? 7899)
  const [httpEnabled, setHttpEnabled] = useState(
    verge?.verge_http_enabled ?? false,
  )

  useImperativeHandle(ref, () => ({
    open: () => {
      if (verge?.verge_redir_port) setRedirPort(verge?.verge_redir_port)
      setRedirEnabled(verge?.verge_redir_enabled ?? false)
      if (verge?.verge_tproxy_port) setTproxyPort(verge?.verge_tproxy_port)
      setTproxyEnabled(verge?.verge_tproxy_enabled ?? false)
      if (verge?.verge_mixed_port) setMixedPort(verge?.verge_mixed_port)
      if (verge?.verge_socks_port) setSocksPort(verge?.verge_socks_port)
      setSocksEnabled(verge?.verge_socks_enabled ?? false)
      if (verge?.verge_port) setPort(verge?.verge_port)
      setHttpEnabled(verge?.verge_http_enabled ?? false)
      setOpen(true)
    },
    close: () => setOpen(false),
  }))

  const onSave = useLockFn(async (patch: Partial<IVergeConfig> = {}) => {
    if (!verge) return
    const settings: Partial<IVergeConfig> = {
      verge_mixed_port: mixedPort,
      verge_socks_port: socksPort,
      verge_socks_enabled: socksEnabled,
      verge_port: port,
      verge_http_enabled: httpEnabled,
      verge_redir_port: redirPort,
      verge_redir_enabled: redirEnabled,
      verge_tproxy_port: tproxyPort,
      verge_tproxy_enabled: tproxyEnabled,
      ...patch,
    }
    if (
      Object.entries(settings).every(
        ([key, value]) => value === verge[key as keyof IVergeConfig],
      )
    )
      return
    try {
      await saveProxyPorts(settings)
      if (patch.verge_socks_enabled !== undefined)
        setSocksEnabled(patch.verge_socks_enabled)
      if (patch.verge_http_enabled !== undefined)
        setHttpEnabled(patch.verge_http_enabled)
      if (patch.verge_redir_enabled !== undefined)
        setRedirEnabled(patch.verge_redir_enabled)
      if (patch.verge_tproxy_enabled !== undefined)
        setTproxyEnabled(patch.verge_tproxy_enabled)
      await Promise.all([mutateVerge(), mutateInfo()])
      setOpen(false)
      Notice.success(t('Clash Port Modified'), 1000)
    } catch (err: any) {
      Notice.error(err.message || err.toString(), 4000)
    }
  })

  const portInput = (
    value: number,
    setter: (v: number) => void,
    disabled?: boolean,
  ) => (
    <Input
      autoComplete="new-password"
      style={{ width: 135 }}
      value={value.toString()}
      disabled={disabled}
      onChange={(_, data) =>
        setter(+data.value?.replace(/\D+/, '').slice(0, 5))
      }
      onBlur={() => onSave()}
    />
  )

  return (
    <>
      <Expander
        left={t('Mixed Port')}
        right={portInput(mixedPort, setMixedPort)}
      ></Expander>
      <Expander
        left={t('Socks Port')}
        right={
          <>
            {portInput(socksPort, setSocksPort, !socksEnabled)}
            <FluentSwitch
              checked={socksEnabled}
              onChange={(_, c) => {
                onSave({ verge_socks_enabled: c.checked })
              }}
            />
          </>
        }
      ></Expander>
      <Expander
        left={t('Http Port')}
        right={
          <>
            {portInput(port, setPort, !httpEnabled)}
            <FluentSwitch
              checked={httpEnabled}
              onChange={(_, c) => {
                onSave({ verge_http_enabled: c.checked })
              }}
            />
          </>
        }
      ></Expander>
      {OS !== 'windows' && (
        <Expander
          left={t('Redir Port')}
          right={
            <>
              {portInput(redirPort, setRedirPort, !redirEnabled)}
              <FluentSwitch
                checked={redirEnabled}
                onChange={(_, c) => {
                  onSave({ verge_redir_enabled: c.checked })
                }}
              />
            </>
          }
        ></Expander>
      )}
      {OS === 'linux' && (
        <Expander
          left={t('Tproxy Port')}
          right={
            <>
              {portInput(tproxyPort, setTproxyPort, !tproxyEnabled)}
              <FluentSwitch
                checked={tproxyEnabled}
                onChange={(_, c) => {
                  onSave({ verge_tproxy_enabled: c.checked })
                }}
              />
            </>
          }
        ></Expander>
      )}
    </>
  )
})
