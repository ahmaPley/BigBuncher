import { useSyncExternalStore } from 'react'
import type { TaskState } from '../../../shared/types'
import { api } from './api'

/**
 * Running tasks (downloads, installs, launches) live outside the app context: a progress tick
 * re-renders only the progress bars and play buttons, not every page.
 */
let tasks: TaskState[] = []
const listeners = new Set<() => void>()
const set = (next: TaskState[]): void => {
  tasks = next
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

void api.tasks.list().then((list) => set([...list, ...tasks.filter((t) => !list.some((x) => x.id === t.id))]))
api.on('task', (task) => {
  set([...tasks.filter((t) => t.id !== task.id), task])
  if (task.status !== 'running') setTimeout(() => set(tasks.filter((t) => t.id !== task.id)), 2500)
})

export const useTasks = (): TaskState[] => useSyncExternalStore(subscribe, () => tasks)
