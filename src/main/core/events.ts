import { BrowserWindow } from 'electron'
import { EVENT_CHANNEL_PREFIX, type AppEventName, type AppEvents } from '../../shared/ipc'

type Listener = <E extends AppEventName>(event: E, payload: AppEvents[E]) => void
const localListeners = new Set<Listener>()

function send(event: AppEventName, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(EVENT_CHANNEL_PREFIX + event, payload)
  }
}

/**
 * Log lines reach windows in batches: one IPC message (and one React update) per 100 ms
 * instead of one per line — a modded game prints hundreds of lines per second.
 */
const pending = { gameLogs: [] as unknown[], devLogs: [] as unknown[] }
let flushTimer: NodeJS.Timeout | undefined

function flush(): void {
  flushTimer = undefined
  for (const key of ['gameLogs', 'devLogs'] as const) {
    if (!pending[key].length) continue
    send(key, pending[key])
    pending[key] = []
  }
}

/** Sends a typed push event to every open renderer window (and in-process listeners). */
export function emit<E extends AppEventName>(event: E, payload: AppEvents[E]): void {
  if (event === 'gameLog' || event === 'devLog') {
    pending[event === 'gameLog' ? 'gameLogs' : 'devLogs'].push(payload)
    flushTimer ??= setTimeout(flush, 100)
  } else send(event, payload)
  localListeners.forEach((listener) => listener(event, payload))
}

/** Subscribes main-process code (e.g. the smoke test) to app events. */
export function onAppEvent(listener: Listener): () => void {
  localListeners.add(listener)
  return () => localListeners.delete(listener)
}
