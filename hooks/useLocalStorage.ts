import { useState, useSyncExternalStore } from 'react'

// Module-level store, shared by every hook instance that uses the same key.
// The cache is the source of truth while the app runs; localStorage is written debounced.
const cache = new Map<string, unknown>()
const listeners = new Map<string, Set<() => void>>()
const writeTimers = new Map<string, ReturnType<typeof setTimeout>>()

function read<T>(key: string, fallback: T): T {
  if (!cache.has(key)) {
    let value: unknown = fallback
    try {
      const item = window.localStorage.getItem(key)
      if (item !== null) value = JSON.parse(item)
    } catch (error) {
      console.warn(`Error loading localStorage key "${key}":`, error)
    }
    cache.set(key, value)
  }
  return cache.get(key) as T
}

function subscribe(key: string, listener: () => void): () => void {
  let set = listeners.get(key)
  if (!set) listeners.set(key, (set = new Set()))
  set.add(listener)
  return () => {
    set.delete(listener)
  }
}

function scheduleWrite(key: string, debounceMs: number) {
  clearTimeout(writeTimers.get(key))
  writeTimers.set(
    key,
    setTimeout(() => {
      writeTimers.delete(key)
      try {
        window.localStorage.setItem(key, JSON.stringify(cache.get(key)))
      } catch (error) {
        console.warn(`Error saving localStorage key "${key}":`, error)
      }
    }, debounceMs)
  )
}

/**
 * State persisted to localStorage. Server render and hydration use `initialValue`
 * (no hydration mismatch); the stored value takes over right after, via
 * useSyncExternalStore — no setState-in-effect.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  debounceMs = 500
): [T, React.Dispatch<React.SetStateAction<T>>] {
  // Keep the fallback referentially stable: getServerSnapshot must return the same value each call.
  const [fallback] = useState(initialValue)

  const value = useSyncExternalStore(
    (onChange) => subscribe(key, onChange),
    () => read(key, fallback),
    () => fallback
  )

  const setValue: React.Dispatch<React.SetStateAction<T>> = (action) => {
    const prev = read(key, fallback)
    const next =
      typeof action === 'function' ? (action as (prev: T) => T)(prev) : action
    if (Object.is(next, prev)) return
    cache.set(key, next)
    listeners.get(key)?.forEach((listener) => listener())
    scheduleWrite(key, debounceMs)
  }

  return [value, setValue]
}
