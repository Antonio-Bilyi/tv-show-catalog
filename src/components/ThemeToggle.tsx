import { useState } from 'react'
import './ThemeToggle.css'

type Theme = 'light' | 'dark'

// The inline script in index.html uses the same key.
const STORAGE_KEY = 'theme'

// The inline script in index.html sets the attribute before React starts.
function getCurrentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getCurrentTheme)

  function toggle() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = nextTheme
    setTheme(nextTheme)
    try {
      localStorage.setItem(STORAGE_KEY, nextTheme)
    } catch (error) {
      console.warn('Cannot save the theme', error)
    }
  }

  return (
    <button type="button" className="theme-toggle" onClick={toggle}>
      <span aria-hidden="true">{theme === 'dark' ? '☀️' : '🌙'}</span>{' '}
      {theme === 'dark' ? 'Світла тема' : 'Темна тема'}
    </button>
  )
}
