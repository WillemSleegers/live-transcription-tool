import { useEffect, useState } from 'react'

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  debounceMs = 500
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [storedValue, setStoredValue] = useState<T>(initialValue)

  // Read after mount so server and client both start with initialValue (no hydration mismatch).
  useEffect(() => {
    try {
      const item = window.localStorage.getItem(key)
      if (item !== null) setStoredValue(JSON.parse(item))
    } catch (error) {
      console.warn(`Error loading localStorage key "${key}":`, error)
    }
  }, [key])

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      try {
        window.localStorage.setItem(key, JSON.stringify(storedValue))
      } catch (error) {
        console.warn(`Error saving localStorage key "${key}":`, error)
      }
    }, debounceMs)

    return () => clearTimeout(timeoutId)
  }, [key, storedValue, debounceMs])

  return [storedValue, setStoredValue]
}
