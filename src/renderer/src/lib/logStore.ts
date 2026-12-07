import { useSyncExternalStore } from 'react'
import type { DevLogLine, GameLogLine } from '../../../shared/types'
import { api } from './api'

/**
 * Game and build logs live outside the app context: a new line re-renders only the
 * components that show logs, not the whole launcher.
 */
function createLog<T>(limit: number) {
  let lines: T[] = []
  const listeners = new Set<() => void>()
  const notify = (): void => listeners.forEach((l) => l())
  return {
    push(batch: T[]): void {
      lines = lines.length + batch.length > limit ? [...lines, ...batch].slice(-limit) : [...lines, ...batch]
      notify()
    },
    clear(): void {
      lines = []
      notify()
    },
    subscribe(l: () => void): () => void {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    get: (): T[] => lines
  }
}

const game = createLog<GameLogLine>(2000)
const dev = createLog<DevLogLine>(1500)
api.on('gameLogs', game.push)
api.on('devLogs', dev.push)

export const useGameLogs = (): GameLogLine[] => useSyncExternalStore(game.subscribe, game.get)
export const useDevLogs = (): DevLogLine[] => useSyncExternalStore(dev.subscribe, dev.get)
export const clearDevLogs = dev.clear
/** Only re-renders when the log goes from empty to non-empty (the «Консоль» button). */
export const useHasGameLogs = (): boolean => useSyncExternalStore(game.subscribe, () => game.get().length > 0)
/** True while the newest build-log line came from a deploy (the dev page re-reads the project then). */
export const useLastDevIsDeploy = (): boolean =>
  useSyncExternalStore(dev.subscribe, () => {
    const l = dev.get()
    return l.length > 0 && l[l.length - 1].source === 'deploy'
  })
