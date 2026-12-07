import { useSyncExternalStore } from 'react'

/**
 * "Idle" = the launcher window is hidden, minimized or simply not focused (the player is in the game).
 * Decorative animations and the 3D skin stop drawing then (html.bb-idle in base.css, SkinViewer).
 */
let idle = document.hidden || !document.hasFocus()
const listeners = new Set<() => void>()

function update(): void {
  const next = document.hidden || !document.hasFocus()
  if (next === idle) return
  idle = next
  document.documentElement.classList.toggle('bb-idle', idle)
  listeners.forEach((l) => l())
}
document.documentElement.classList.toggle('bb-idle', idle)
window.addEventListener('focus', update)
window.addEventListener('blur', update)
document.addEventListener('visibilitychange', update)

export const useIdle = (): boolean =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => idle
  )
