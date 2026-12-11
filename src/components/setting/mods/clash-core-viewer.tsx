import {
  Badge,
  Button,
  Caption1,
  Spinner,
  Text,
  makeStyles,
  mergeClasses,
} from '@fluentui/react-components'
import {
  SwitchAccessShortcutRounded,
  RestartAltRounded,
} from '@mui/icons-material'
import { useLockFn } from 'ahooks'
import { forwardRef, useImperativeHandle, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { mutate } from 'swr'

import { BaseDialog, DialogRef, Notice } from '@/components/base'
import { useVerge } from '@/hooks/use-verge'
import { tokens } from '@/pages/_fluent_theme'
import { closeAllConnections } from '@/services/api'
import { changeClashCore, restartCore, upgradeCore } from '@/services/cmds'

const VALID_CORE = [
  { name: 'Mihomo', core: 'verge-mihomo', chip: 'Release Version' },
  { name: 'Mihomo Alpha', core: 'verge-mihomo-alpha', chip: 'Alpha Version' },
]

const useStyles = makeStyles({
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    borderRadius: tokens.borderRadiusMedium,
    cursor: 'pointer',
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  rowSelected: {
    backgroundColor: tokens.colorNeutralBackground1Selected,
  },
})

export const ClashCoreViewer = forwardRef<DialogRef>((props, ref) => {
  const { t } = useTranslation()
  const classes = useStyles()

  const { verge, mutateVerge } = useVerge()

  const [open, setOpen] = useState(false)
  const [upgrading, setUpgrading] = useState(false)

  useImperativeHandle(ref, () => ({
    open: () => setOpen(true),
    close: () => setOpen(false),
  }))

  const { clash_core = 'verge-mihomo' } = verge ?? {}

  const onCoreChange = useLockFn(async (core: string) => {
    if (upgrading || core === clash_core) return

    try {
      closeAllConnections()
      await changeClashCore(core)
      await Promise.all([
        mutateVerge(),
        mutate('getClashConfig'),
        mutate('getVersion'),
      ])
      Notice.success(t('Switched to _clash Core', { core: `${core}` }), 1000)
    } catch (err: any) {
      Notice.error(err?.message || err.toString())
    }
  })

  const onRestart = useLockFn(async () => {
    try {
      await restartCore()
      Notice.success(t(`Clash Core Restarted`), 1000)
    } catch (err: any) {
      Notice.error(err?.message || err.toString())
    }
  })

  const onUpgrade = useLockFn(async () => {
    try {
      setUpgrading(true)
      const { upgraded } = await upgradeCore()
      await Promise.all([
        mutate('getVersion'),
        mutate('getRuntimeConfig'),
        mutate('getProxies'),
      ])
      Notice.success(
        t(
          upgraded ? 'Core Version Updated' : 'Currently on the Latest Version',
        ),
        2000,
      )
    } catch (err: any) {
      Notice.error(err?.message || String(err))
    } finally {
      setUpgrading(false)
    }
  })

  return (
    <BaseDialog
      open={open}
      title={
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          {t('Clash Core')}
          <div style={{ display: 'flex', gap: 8 }}>
            <Button
              appearance="primary"
              size="small"
              disabled={upgrading}
              icon={
                upgrading ? (
                  <Spinner size="tiny" />
                ) : (
                  <SwitchAccessShortcutRounded fontSize="inherit" />
                )
              }
              onClick={onUpgrade}
            >
              {t('Upgrade')}
            </Button>
            <Button
              appearance="primary"
              size="small"
              icon={<RestartAltRounded fontSize="inherit" />}
              disabled={upgrading}
              onClick={onRestart}
            >
              {t('Restart')}
            </Button>
          </div>
        </div>
      }
      contentSx={{
        pb: 0,
        width: 400,
        height: 180,
        overflowY: 'auto',
        userSelect: 'text',
        marginTop: '-8px',
      }}
      disableOk
      cancelBtn={t('Close')}
      onClose={() => setOpen(false)}
      onCancel={() => setOpen(false)}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {VALID_CORE.map((each) => (
          <div
            key={each.core}
            className={mergeClasses(
              classes.row,
              each.core === clash_core && classes.rowSelected,
            )}
            onClick={() => onCoreChange(each.core)}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <Text>{each.name}</Text>
              <Caption1 style={{ color: tokens.colorNeutralForeground3 }}>
                /{each.core}
              </Caption1>
            </div>
            <Badge
              appearance="tint"
              color={each.chip === 'Alpha Version' ? 'warning' : 'brand'}
            >
              {t(`${each.chip}`)}
            </Badge>
          </div>
        ))}
      </div>
    </BaseDialog>
  )
})
