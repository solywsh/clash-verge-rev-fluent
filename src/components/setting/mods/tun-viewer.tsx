import {
  Switch as FluentSwitch,
  Button as FluentButton,
  Input,
  Dropdown,
  Option,
} from '@fluentui/react-components'
import { useLockFn } from 'ahooks'
import { forwardRef, useImperativeHandle, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { DialogRef, Notice } from '@/components/base'
import { useClash } from '@/hooks/use-clash'
import { enhanceProfiles } from '@/services/cmds'

import { Expander } from '../../fluent/expander'

import { FluentModeSwitch } from './stack-mode-switch'

export const TunViewer = forwardRef<DialogRef>((props, ref) => {
  const { t } = useTranslation()

  const { clash, mutateClash, patchClash } = useClash()

  const tun = clash?.tun
  const initial = {
    stack: tun?.stack ?? 'mixed',
    dnsMode: tun?.['dns-mode'] ?? '',
    device: tun?.device ?? 'Mihomo',
    autoRoute: tun?.['auto-route'] ?? true,
    autoDetectInterface: tun?.['auto-detect-interface'] ?? true,
    dnsHijack: tun?.['dns-hijack'] ?? ['any:53'],
    strictRoute: tun?.['strict-route'] ?? false,
    mtu: tun?.mtu ?? 1500,
  }
  const [draft, setDraft] = useState<typeof initial>()
  const values = draft ?? initial
  const setValues = (change: (value: typeof initial) => typeof initial) =>
    setDraft((previous) => change(previous ?? initial))
  useImperativeHandle(ref, () => ({
    open: () => setDraft(undefined),
    close: () => setDraft(undefined),
  }))

  const onSave = useLockFn(async () => {
    try {
      const tun = {
        ...clash?.tun,
        'dns-mode': values.dnsMode,
        stack: values.stack,
        device: values.device === '' ? 'Mihomo' : values.device,
        'auto-route': values.autoRoute,
        'auto-detect-interface': values.autoDetectInterface,
        'dns-hijack': values.dnsHijack[0] === '' ? [] : values.dnsHijack,
        'strict-route': values.strictRoute,
        mtu: values.mtu ?? 1500,
      }
      await patchClash({ tun })
      await mutateClash(
        (old) => ({
          ...(old! || {}),
          tun,
        }),
        false,
      )
      try {
        await enhanceProfiles()
        setDraft(undefined)
        Notice.success(t('Settings Applied'), 1000)
      } catch (err: any) {
        Notice.error(err.message || err.toString(), 3000)
      }
    } catch (err: any) {
      Notice.error(err.message || err.toString())
    }
  })

  return (
    <>
      <Expander
        left={t('Stack')}
        right={
          <FluentModeSwitch
            value={values.stack}
            onChange={(value) => {
              setValues((v) => ({
                ...v,
                stack: value,
              }))
            }}
          />
        }
      ></Expander>

      <Expander
        left={t('TUN DNS Mode')}
        right={
          <Dropdown
            value={values.dnsMode || t('Default')}
            selectedOptions={[values.dnsMode]}
            onOptionSelect={(_, data) =>
              setValues((v) => ({ ...v, dnsMode: data.optionValue ?? '' }))
            }
          >
            {['', 'disabled', 'native', 'hijack'].map((mode) => (
              <Option key={mode} value={mode}>
                {mode || t('Default')}
              </Option>
            ))}
          </Dropdown>
        }
      />
      <Expander
        left={t('Device')}
        right={
          <Input
            autoComplete="new-password"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            value={values.device}
            placeholder="Mihomo"
            onChange={(_, data) =>
              setValues((v) => ({ ...v, device: data.value }))
            }
          />
        }
      ></Expander>

      <Expander
        left={t('Auto Route')}
        right={
          <FluentSwitch
            checked={values.autoRoute}
            onChange={(_, c) =>
              setValues((v) => ({ ...v, autoRoute: c.checked }))
            }
          />
        }
      ></Expander>

      <Expander
        left={t('Strict Route')}
        right={
          <FluentSwitch
            checked={values.strictRoute}
            onChange={(_, c) =>
              setValues((v) => ({ ...v, strictRoute: c.checked }))
            }
          />
        }
      ></Expander>

      <Expander
        left={t('Auto Detect Interface')}
        right={
          <FluentSwitch
            checked={values.autoDetectInterface}
            onChange={(_, c) =>
              setValues((v) => ({ ...v, autoDetectInterface: c.checked }))
            }
          />
        }
      ></Expander>

      <Expander
        left={t('DNS Hijack')}
        right={
          <Input
            autoComplete="new-password"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            value={values.dnsHijack.join(',')}
            placeholder="Please use , to separate multiple DNS servers"
            onChange={(_, data) =>
              setValues((v) => ({ ...v, dnsHijack: data.value.split(',') }))
            }
          />
        }
      ></Expander>

      <Expander
        left={t('MTU')}
        right={
          <Input
            autoComplete="new-password"
            type="number"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            value={values.mtu + ''}
            placeholder="1500"
            onChange={(_, data) =>
              setValues((v) => ({
                ...v,
                mtu: parseInt(data.value),
              }))
            }
          />
        }
      ></Expander>

      <Expander
        right={
          <FluentButton
            appearance="primary"
            onClick={onSave}
            style={{ marginBlock: 4 }}
          >
            {t('Save')}
          </FluentButton>
        }
      ></Expander>
    </>
  )
})
