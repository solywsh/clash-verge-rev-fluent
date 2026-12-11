import { Body1 } from '@fluentui/react-components'
import { useLockFn } from 'ahooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import useSWR from 'swr'

import { BaseDialog, Notice } from '@/components/base'
import {
  continueWithSidecar,
  getRuntimeState,
  installService,
  reinstallService,
  repairService,
} from '@/services/cmds'

export function ServiceMigrationDialog() {
  const { t } = useTranslation()
  const { data: state, mutate } = useSWR('getRuntimeState', getRuntimeState)
  const [busy, setBusy] = useState(false)

  const run = useLockFn(async (action: () => Promise<void>) => {
    if (!state || state.opInFlight) return
    setBusy(true)
    try {
      await action()
    } catch (err) {
      Notice.error(err instanceof Error ? err.message : String(err), 5000)
    } finally {
      setBusy(false)
      await mutate()
    }
  })

  if (!state || (!busy && !state.serviceNeedsAttention)) return null
  const install =
    state.pendingAction === 'install' || state.service === 'notInstalled'
  const remedy = install
    ? installService
    : state.service === 'unavailable'
      ? repairService
      : reinstallService
  const canContinue =
    state.pendingAction === 'install'
      ? state.mode !== 'Service'
      : !state.pendingAction &&
        !state.sidecarAllowed &&
        state.mode === 'NotRunning'

  return (
    <BaseDialog
      open
      title={t('Service Mode')}
      contentSx={{ maxWidth: 420 }}
      loading={busy || state.opInFlight}
      okBtn={t(install ? 'Install Service' : 'Reinstall Service')}
      onOk={() => run(remedy)}
      disableCancel={!canContinue || busy || state.opInFlight}
      cancelBtn={t('Continue without service')}
      onCancel={() => run(continueWithSidecar)}
    >
      <Body1>
        {t(install ? 'Tun Mode Service Install Guide' : 'Service needs repair')}
      </Body1>
      {canContinue && <p>{t('Sidecar limitations')}</p>}
    </BaseDialog>
  )
}
