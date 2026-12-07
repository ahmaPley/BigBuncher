import { useState } from 'react'
import { api } from '../lib/api'
import { useApp } from '../lib/appState'
import { useTasks } from '../lib/taskStore'
import { Icon } from './Icon'

/** The big green button: install / play / stop depending on state. */
export function PlayButton() {
  const { selectedInstance, game, navigate, run, launch, selectedAccount, setAccountsOpen, bisect } = useApp()
  const tasks = useTasks()
  // Per instance: while one pack is starting, another one can be launched too.
  const [startingIds, setStartingIds] = useState<string[]>([])
  const starting = Boolean(selectedInstance && startingIds.includes(selectedInstance.id))

  const busyTask = tasks.find((t) => t.status === 'running' && selectedInstance && t.instanceId === selectedInstance.id)
  const runningThis = Boolean(selectedInstance && game.sessions.some((s) => s.instanceId === selectedInstance.id))

  let label = 'Играть'
  let icon: 'play' | 'stop' | 'download' = 'play'
  let action = async (): Promise<void> => {
    if (!selectedAccount) {
      setAccountsOpen(true)
      return
    }
    const id = selectedInstance!.id
    setStartingIds((s) => [...s, id])
    try {
      await launch(id)
    } finally {
      setStartingIds((s) => s.filter((x) => x !== id))
    }
  }

  if (!selectedInstance) {
    label = 'Установить'
    icon = 'download'
    action = async () => navigate('install')
  } else if (runningThis) {
    label = 'Остановить'
    icon = 'stop'
    action = async () => void (await run(() => api.game.stop(selectedInstance!.id)))
  }

  const busy = starting || Boolean(busyTask) || Boolean(bisect?.running)
  const progress = busyTask && busyTask.progress >= 0 ? busyTask.progress : undefined

  return (
    <button
      className={`play-button ${runningThis ? 'running' : ''} ${busy ? 'busy' : ''}`}
      onClick={() => void action()}
      disabled={busy}
    >
      {progress !== undefined && <span className="play-progress" style={{ width: `${progress * 100}%` }} />}
      {busy ? <span className="spinner" style={{ width: 22, height: 22 }} /> : <Icon name={icon} size={24} />}
      <span>{busy ? (progress !== undefined ? `${Math.round(progress * 100)}%` : 'Запуск…') : label}</span>
    </button>
  )
}
