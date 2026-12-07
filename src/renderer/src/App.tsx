import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import { applyAccent } from './lib/theme'
import { MINECRAFT_LAUNCHER_ID } from '../../shared/types'
import { useWindowIcon } from './components/Launchers'
import { PluginHost } from './components/PluginHost'
import { DownloadPrompt } from './components/DownloadPrompt'
import { AccountsModal } from './components/AccountsModal'
import { BisectBanner, DoctorModal, GraphicsModal } from './components/Doctor'
import { Sidebar } from './components/Sidebar'
import { TitleBar } from './components/TitleBar'
import { Toasts } from './components/Toasts'
import { useApp, type PageId } from './lib/appState'
import { HomePage } from './pages/HomePage'

// Only the home page is in the startup bundle; the others load the first time they are opened.
const lazyPage = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(async () => ({ default: (await load())[name] as ComponentType }))
const InstallPage = lazyPage(() => import('./pages/InstallPage'), 'InstallPage')
const InstancesPage = lazyPage(() => import('./pages/InstancesPage'), 'InstancesPage')
const ModsPage = lazyPage(() => import('./pages/ModsPage'), 'ModsPage')
const ResourcePacksPage = lazyPage(() => import('./pages/ResourcePacksPage'), 'ResourcePacksPage')
const SettingsPage = lazyPage(() => import('./pages/SettingsPage'), 'SettingsPage')
const AddonsPage = lazyPage(() => import('./pages/AddonsPage'), 'AddonsPage')
const SkinsPage = lazyPage(() => import('./pages/SkinsPage'), 'SkinsPage')
const DevPage = lazyPage(() => import('./pages/DevPage'), 'DevPage')

/** Page registry: add a page here and a nav item in components/Sidebar.tsx. */
const PAGES: Record<PageId, ComponentType> = {
  home: HomePage,
  install: InstallPage,
  instances: InstancesPage,
  mods: ModsPage,
  packs: ResourcePacksPage,
  skins: SkinsPage,
  dev: DevPage,
  settings: SettingsPage,
  addons: AddonsPage
}

export function App() {
  const { page, accountsOpen, settings, activeLauncher } = useApp()
  const Page = PAGES[page]
  useWindowIcon()
  const accent = settings?.launcherAccents[MINECRAFT_LAUNCHER_ID]
  useEffect(() => applyAccent(activeLauncher.id === MINECRAFT_LAUNCHER_ID ? accent : undefined), [accent, activeLauncher.id])

  if (settings && activeLauncher.id !== MINECRAFT_LAUNCHER_ID) {
    return (
      <div className="app plugin-mode">
        <PluginHost key={activeLauncher.id} launcher={activeLauncher} />
        <Toasts />
      </div>
    )
  }

  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <TitleBar />
        {settings ? (
          <Suspense fallback={<div className="page" />}>
            <Page key={page} />
          </Suspense>
        ) : (
          <div className="page" />
        )}
      </main>
      {accountsOpen && <AccountsModal />}
      <DownloadPrompt />
      <DoctorModal />
      <GraphicsModal />
      <BisectBanner />
      <Toasts />
    </div>
  )
}
