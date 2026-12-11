import { Box, LinearProgress, Button } from '@mui/material'
import { useLockFn } from 'ahooks'
import { forwardRef, useImperativeHandle, useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import ReactMarkdown from 'react-markdown'
import useSWR from 'swr'

import { BaseDialog, DialogRef, Notice } from '@/components/base'
import { portableFlag } from '@/pages/_layout'
import {
  installUpdate,
  restartApp as relaunch,
  openWebUrl as openUrl,
} from '@/services/cmds'
import { useUpdateState, useSetUpdateState } from '@/services/states'
import { checkUpdateThrottled } from '@/services/update-check'

export const UpdateViewer = forwardRef<DialogRef>((props, ref) => {
  const { t } = useTranslation()

  const [open, setOpen] = useState(false)

  const updateState = useUpdateState()
  const setUpdateState = useSetUpdateState()

  const { data: updateInfo } = useSWR(
    'checkUpdate',
    () => checkUpdateThrottled(),
    {
      errorRetryCount: 2,
      revalidateIfStale: false,
      focusThrottleInterval: 36e5, // 1 hour
    },
  )

  const [downloaded, setDownloaded] = useState(0)
  const [total, setTotal] = useState(0)

  useImperativeHandle(ref, () => ({
    open: () => setOpen(true),
    close: () => setOpen(false),
  }))

  const markdownContent = useMemo(() => {
    if (!updateInfo?.body) {
      return 'New Version is available'
    }
    return updateInfo?.body
  }, [updateInfo])

  const breakChangeFlag = useMemo(() => {
    if (!updateInfo?.body) {
      return false
    }
    return updateInfo?.body.toLowerCase().includes('break change')
  }, [updateInfo])

  const onUpdate = useLockFn(async () => {
    if (portableFlag) {
      Notice.error(t('Portable Updater Error'))
      return
    }
    if (!updateInfo?.body) return
    if (breakChangeFlag) {
      Notice.error(t('Break Change Update Error'))
      return
    }
    if (updateState) return
    setUpdateState(true)
    // Reset progress for a fresh download (avoid stale values when re-opened).
    setDownloaded(0)
    setTotal(0)
    try {
      const installed = await installUpdate(updateInfo.version, (event) => {
        if (event.event === 'Started') {
          setDownloaded(0)
          setTotal(event.data.contentLength ?? 0)
        } else if (event.event === 'Progress') {
          setDownloaded((a) => a + event.data.chunkLength)
        }
      })
      if (installed) await relaunch()
    } catch (err: any) {
      Notice.error(err?.message || err.toString())
    } finally {
      setUpdateState(false)
    }
  })

  return (
    <BaseDialog
      open={open}
      title={
        <Box display="flex" justifyContent="space-between">
          {`New Version v${updateInfo?.version}`}
          <Box>
            <Button
              variant="contained"
              size="small"
              onClick={() => {
                openUrl(
                  `https://github.com/solywsh/clash-verge-rev-fluent/releases/tag/v${updateInfo?.version}`,
                )
              }}
            >
              {t('Go to Release Page')}
            </Button>
          </Box>
        </Box>
      }
      contentSx={{ minWidth: 360, maxWidth: 400, height: '50vh' }}
      okBtn={t('Update')}
      cancelBtn={t('Cancel')}
      onClose={() => setOpen(false)}
      onCancel={() => setOpen(false)}
      onOk={onUpdate}
    >
      <Box sx={{ height: 'calc(100% - 10px)', overflow: 'auto' }}>
        <ReactMarkdown
          skipHtml
          disallowedElements={['img']}
          components={{
            a: ({ node, ...props }) => {
              const { children } = props
              return (
                <a
                  {...props}
                  onClick={(event) => {
                    event.preventDefault()
                    if (props.href)
                      void openUrl(props.href).catch((err) =>
                        Notice.error(String(err)),
                      )
                  }}
                >
                  {children}
                </a>
              )
            },
          }}
        >
          {markdownContent}
        </ReactMarkdown>
      </Box>
      {updateState && (
        <LinearProgress
          variant={total > 0 ? 'determinate' : 'indeterminate'}
          value={total > 0 ? Math.min((downloaded / total) * 100, 100) : 0}
          sx={{ marginTop: '5px' }}
        />
      )}
    </BaseDialog>
  )
})
