import { app, BrowserWindow, shell } from 'electron'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { startDevWatchers } from './dev/devService'
import { syncDownloadWatcher } from './downloads/downloadWatcher'
import { registerIpcHandlers } from './ipc'
import { guardLauncherFrames, registerLauncherScheme, serveLauncherFiles } from './launchers/launcherProtocol'
import { scheduleUpdateChecks } from './updates/updateService'
import { attachWindow, detachAll, guardEmbeds, listEmbeddable } from './embed/windowEmbed'

// More launchers: files of installed launchers are served as bblauncher://<id>/… in every mode.
registerLauncherScheme()
void app.whenReady().then(serveLauncherFiles)

// BIGBUNCHER_USERDATA=<dir> — screenshots (BIGBUNCHER_CAPTURE) on a separate settings folder, not the user's.
if (process.env.BIGBUNCHER_USERDATA) app.setPath('userData', process.env.BIGBUNCHER_USERDATA)

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1180,
    height: 720,
    minWidth: 980,
    minHeight: 620,
    frame: false,
    show: false,
    backgroundColor: '#0d1117',
    title: 'BigBuncher',
    icon: app.isPackaged ? undefined : join(__dirname, '../../build/icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false
    }
  })

  // The portable exe runs a copy unpacked into %TEMP% that is deleted on exit. Without this the taskbar
  // takes its icon and "pin" target from that temporary copy, so a pinned button ends up blank.
  const portable = process.env.PORTABLE_EXECUTABLE_FILE
  if (process.platform === 'win32' && portable) {
    win.setAppDetails({
      appId: 'studio.tambi.bigbuncher',
      appIconPath: portable,
      appIconIndex: 0,
      relaunchCommand: `"${portable}"`,
      relaunchDisplayName: 'BigBuncher'
    })
  }

  guardLauncherFrames(win.webContents)
  guardEmbeds(win)
  win.once('ready-to-show', () => win.show())
  // External links open in the system browser, never inside the launcher.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  // Optional start page via hash, e.g. BIGBUNCHER_PAGE=skins; BIGBUNCHER_CAPTURE=<png> saves a screenshot and quits.
  const hash = process.env.BIGBUNCHER_PAGE ?? ''
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}#${hash}`)
  else void win.loadFile(join(__dirname, '../renderer/index.html'), { hash })

  const capture = process.env.BIGBUNCHER_CAPTURE
  if (capture) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        // BIGBUNCHER_CAPTURE_CLICKS="x,y;x,y" — simulated left clicks before the screenshot (UI checks).
        for (const point of (process.env.BIGBUNCHER_CAPTURE_CLICKS ?? '').split(';').filter(Boolean)) {
          const [x, y] = point.split(',').map(Number)
          win.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 })
          win.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 })
          await new Promise((r) => setTimeout(r, 400))
        }
        // BIGBUNCHER_CAPTURE_EMBED=<part of a window title> — puts that window into the texture frame (UI checks).
        const embedTitle = process.env.BIGBUNCHER_CAPTURE_EMBED
        if (embedTitle) {
          const target = listEmbeddable().find((w) => w.title.includes(embedTitle))
          if (target) attachWindow('textures', target.hwnd)
          else console.warn('[capture] no window', embedTitle)
        }
        await new Promise((r) => setTimeout(r, Number(process.env.BIGBUNCHER_CAPTURE_AFTER ?? 0)))
        if (embedTitle) {
          // a screenshot of the page alone wouldn't show a child window — grab the screen area instead
          const { desktopCapturer, screen } = await import('electron')
          const b = win.getBounds()
          const d = screen.getDisplayMatching(b)
          const shot = (await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: d.size.width * d.scaleFactor, height: d.size.height * d.scaleFactor } }))[0]
          const k = d.scaleFactor
          writeFileSync(capture, shot.thumbnail.crop({ x: (b.x - d.bounds.x) * k, y: (b.y - d.bounds.y) * k, width: b.width * k, height: b.height * k }).toPNG())
          detachAll()
          app.quit()
          return
        }
        writeFileSync(capture, (await win.webContents.capturePage()).toPNG())
        app.quit()
      }, Number(process.env.BIGBUNCHER_CAPTURE_DELAY ?? 4000))
    })
  }
  return win
}

/** BIGBUNCHER_SMOKE=<name> → test. Test code is loaded only when asked: a normal start doesn't parse it. */
async function smokeTest(name: string): Promise<void> {
  const smoke = await import('./devtools/smokeTest')
  smoke.prepareSmokeTestPaths() // runs before 'ready': an import() resolves on a microtask
  await app.whenReady()
  const tests: Record<string, () => Promise<unknown>> = {
    skins: async () => (await import('./devtools/skinTest')).runSkinTest(),
    launchers: async () => (await import('./devtools/launcherTest')).runLauncherTest(),
    features: smoke.runFeatureTest,
    doctor: smoke.runDoctorTest,
    multi: smoke.runMultiTest,
    share: smoke.runShareTest,
    featured: smoke.runFeaturedTest
  }
  await (tests[name] ?? smoke.runSmokeTest)()
}

if (process.env.BIGBUNCHER_SMOKE) {
  smokeTest(process.env.BIGBUNCHER_SMOKE).then(
    () => app.exit(0),
    (err) => {
      console.error('[smoke] FAILED', err)
      app.exit(1)
    }
  )
} else if (process.env.BIGBUNCHER_TRAILER) {
  void import('./devtools/trailer').then(async ({ prepareTrailerPaths, runTrailer }) => {
    prepareTrailerPaths()
    await app.whenReady()
    registerIpcHandlers()
    const win = createMainWindow()
    if (win.webContents.isLoading()) await new Promise<void>((r) => win.webContents.once('did-finish-load', () => r()))
    console.log('[trailer] page loaded')
    await runTrailer(win, process.env.BIGBUNCHER_TRAILER!).catch((err) => console.error('[trailer] FAILED', err))
    app.exit(0)
  })
} else if (!process.env.BIGBUNCHER_CAPTURE && !app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  app.whenReady().then(() => {
    app.setAppUserModelId('studio.tambi.bigbuncher')
    registerIpcHandlers()
    scheduleUpdateChecks()
    startDevWatchers()
    syncDownloadWatcher()
    createMainWindow()
  })

  app.on('window-all-closed', () => app.quit())
}
