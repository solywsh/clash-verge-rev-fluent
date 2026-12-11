import { Paper, ThemeProvider } from '@mui/material'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import i18next from 'i18next'
import { useEffect } from 'react'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useRoutes, useNavigate, Navigate } from 'react-router-dom'
import { TransitionGroup, CSSTransition } from 'react-transition-group'
import { SWRConfig, mutate } from 'swr'

import Logo from '@/assets/image/logo.png'
import { Notice } from '@/components/base'
import { LayoutControl } from '@/components/layout/layout-control'
import { LayoutTraffic } from '@/components/layout/layout-traffic'
import { ServiceMigrationDialog } from '@/components/layout/service-migration-dialog'
import { useCustomTheme } from '@/components/layout/use-custom-theme'
import { useVerge } from '@/hooks/use-verge'
import { getAxios } from '@/services/api'
import { useThemeMode } from '@/services/states'
import getSystem from '@/utils/get-system'

import { routers } from './_routers'

import 'dayjs/locale/ru'
import 'dayjs/locale/zh-cn'
import { getPortableFlag } from '@/services/cmds'
import { startRuleHitCounter } from '@/services/rule-hit-counter'
import { useListen } from '@/hooks/use-listen'

import {
  TabList,
  Button,
  makeStyles,
  mergeClasses,
  Caption1,
} from '@fluentui/react-components'

import { FluentProviderWithTheme, tokens } from './_fluent_theme'

import { FluentLayoutItem } from '../components/fluent/layout-item'

import { NavigationRegular } from '@fluentui/react-icons'

const appWindow = getCurrentWebviewWindow()
export let portableFlag = false

dayjs.extend(relativeTime)

const useStyle = makeStyles({
  sidebar: {
    transition: `width ${tokens.durationNormal} ${tokens.curveDecelerateMid}`,
  },
  traffic: {
    transition: `opacity ${tokens.durationNormal} ${tokens.curveDecelerateMid}`,
  },
})

const OS = getSystem()

const Layout = () => {
  const mode = useThemeMode()
  const isDark = mode === 'light' ? false : true
  const { t } = useTranslation()
  const { theme } = useCustomTheme()

  const { verge } = useVerge()
  const { language, start_page } = verge || {}
  const navigate = useNavigate()
  const location = useLocation()
  const routersEles = useRoutes(routers)
  const { addListener, setupCloseListener } = useListen()
  // No route matched the current path (e.g. a removed page like the old
  // /test or /unlock that the window was last parked on) — redirect home
  // instead of rendering nothing, which would leave a blank screen.
  if (!routersEles) return <Navigate to="/" replace />

  setupCloseListener()

  useEffect(() => {
    addListener('verge://refresh-clash-config', async () => {
      // the clash info may be updated
      await getAxios(true)
      mutate('getProxies')
      mutate('getVersion')
      mutate('getClashConfig')
      mutate('getProxyProviders')
    })

    addListener('verge://refresh-profiles', () => mutate('getProfiles'))
    addListener('verge://refresh-proxy-config', () => mutate('getProxies'))
    addListener('verge://run-state-changed', ({ payload }) => {
      mutate('getRuntimeState', payload, false)
    })

    // update the verge config
    addListener('verge://refresh-verge-config', () => mutate('getVergeConfig'))

    // 设置提示监听
    addListener('verge://notice-message', ({ payload }) => {
      const [status, msg] = payload as [string, string]
      switch (status) {
        case 'import_sub_url::ok':
          navigate('/profile', { state: { current: msg } })

          Notice.success(t('Import Subscription Successful'))
          break
        case 'import_sub_url::error':
          navigate('/profile')
          Notice.error(msg)
          break
        case 'dns_override::auto_disabled':
          Notice.error(t('DNS override disabled after subscription change'))
          mutate('getVergeConfig')
          break
        case 'service_core::repair_required':
          Notice.error(t('Service needs repair'))
          mutate('getRuntimeState')
          break
        case 'tun_mode::auto_disabled':
          Notice.error(t('Tun Mode Service Required'))
          mutate('getVergeConfig')
          break
        case 'core_start::error':
        case 'config_validate::error':
        case 'tun_mode::auto_disable_failed':
        case 'error':
        case 'set_config::error':
          Notice.error(msg)
          break
        default:
          break
      }
    })

    setTimeout(async () => {
      portableFlag = await getPortableFlag()
      await appWindow.unminimize()
      await appWindow.show()
      await appWindow.setFocus()
    }, 50)

    // Begin accumulating rule-hit counts for the Rules page. Runs for the whole
    // app lifetime so counts keep growing regardless of the active page.
    startRuleHitCounter()
  }, [])

  useEffect(() => {
    if (language) {
      dayjs.locale(language === 'zh' ? 'zh-cn' : language)
      i18next.changeLanguage(language)
    }
    if (start_page) {
      navigate(start_page)
    }
  }, [language, start_page])

  const [sideBarExpand, setSideBarExpand] = React.useState(true)
  const { sidebar, traffic } = useStyle()

  return (
    <SWRConfig value={{ errorRetryCount: 3 }}>
      <ThemeProvider theme={theme}>
        <FluentProviderWithTheme>
          <ServiceMigrationDialog />
          <header
            className="title-bar"
            style={{ height: 32 }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="title-bar__content">
              <img src={Logo} width={28} height={28} />
              <Caption1>Clash verge</Caption1>
            </div>
          </header>
          <Paper
            square
            elevation={0}
            className={`${OS} layout`}
            onContextMenu={(e) => {
              // only prevent it on Windows
              const validList = ['input', 'textarea']
              const target = e.currentTarget
              if (
                OS === 'windows' &&
                !(
                  validList.includes(target.tagName.toLowerCase()) ||
                  target.isContentEditable
                )
              ) {
                e.preventDefault()
              }
            }}
            sx={[
              ({ palette }) => ({
                bgcolor: palette.background.paper,
              }),
              OS === 'linux'
                ? {
                    borderRadius: '8px',
                    border: '2px solid var(--divider-color)',
                    width: 'calc(100vw - 4px)',
                    height: 'calc(100vh - 4px)',
                  }
                : {},
            ]}
          >
            <div
              className={mergeClasses('layout__left', sidebar)}
              style={{ width: sideBarExpand ? '200px' : '48px' }}
            >
              {/* <div className="the-logo" data-tauri-drag-region="true">
                <div
                  style={{
                    height: "27px",
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <SvgIcon
                    component={isDark ? iconDark : iconLight}
                    style={{
                      height: "36px",
                      width: "36px",
                      marginTop: "-3px",
                      marginRight: "5px",
                      marginLeft: "-3px",
                    }}
                    inheritViewBox
                  />
                  <LogoSvg fill={isDark ? "white" : "black"} />
                </div>
                {<UpdateButton className="the-newbtn" />}
              </div> */}

              {/* <List className="the-menu">
              {routers.map((router) => (
                <LayoutItem
                  key={router.label}
                  to={router.path}
                  icon={router.icon}
                >
                  {t(router.label)}
                </LayoutItem>
              ))}
            </List> */}
              <Button
                style={{ marginTop: 24 }}
                icon={<NavigationRegular fontSize={20} />}
                appearance="subtle"
                size="large"
                onClick={() => setSideBarExpand(!sideBarExpand)}
              />
              {renderFluentSideBar()}

              <div
                className={mergeClasses('the-traffic', traffic)}
                style={{ opacity: sideBarExpand ? 1 : 0 }}
              >
                <LayoutTraffic />
              </div>
            </div>

            <div className="layout__right">
              {OS !== 'windows' && (
                <div className="the-bar">
                  <div
                    className="the-dragbar"
                    data-tauri-drag-region="true"
                    style={{ width: '100%' }}
                  ></div>
                  {OS !== 'macos' && <LayoutControl />}
                </div>
              )}

              <TransitionGroup className="the-content">
                <CSSTransition
                  key={location.pathname}
                  timeout={300}
                  classNames="page"
                >
                  {React.cloneElement(routersEles, { key: location.pathname })}
                </CSSTransition>
              </TransitionGroup>
            </div>
          </Paper>
        </FluentProviderWithTheme>
      </ThemeProvider>
    </SWRConfig>
  )

  function renderFluentSideBar() {
    return (
      <TabList
        className="the-menu"
        size="medium"
        vertical
        selectedValue={location.pathname}
        onTabSelect={(e, value) => navigate(value.value as string)}
        // appearance="subtle"
      >
        {routers.map((router) => (
          <FluentLayoutItem
            key={router.label}
            to={router.path}
            icon={router.icon}
          >
            {t(router.label)}
          </FluentLayoutItem>
        ))}
      </TabList>
    )
  }
}

export default Layout
