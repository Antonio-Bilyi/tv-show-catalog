import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import indexHtml from '../../index.html?raw'
import { ThemeToggle } from './ThemeToggle'

const root = document.documentElement

function mockSystemTheme(theme: 'light' | 'dark') {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query === `(prefers-color-scheme: ${theme})`,
    })),
  )
}

// Does what a page load does: runs the real script from index.html, then React.
function loadPage() {
  cleanup()
  delete root.dataset.theme
  const script = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)
  if (!script) throw new Error('No inline script in index.html')
  new Function(script[1])()
  render(<ThemeToggle />)
}

function clickToggle(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

beforeEach(() => {
  localStorage.clear()
  mockSystemTheme('light')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  delete root.dataset.theme
})

describe('ThemeToggle', () => {
  it('switches the theme and back, and saves each choice', () => {
    loadPage()

    clickToggle('Темна тема')
    expect(root).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('theme')).toBe('dark')

    clickToggle('Світла тема')
    expect(root).toHaveAttribute('data-theme', 'light')
    expect(localStorage.getItem('theme')).toBe('light')
    expect(screen.getByRole('button', { name: 'Темна тема' })).toBeInTheDocument()
  })

  it.each([
    { system: 'light', click: 'Темна тема', saved: 'dark', next: 'Світла тема' },
    { system: 'dark', click: 'Світла тема', saved: 'light', next: 'Темна тема' },
  ] as const)(
    'keeps the chosen $saved theme after a reload when the system theme is $system',
    ({ system, click, saved, next }) => {
      mockSystemTheme(system)
      loadPage()
      clickToggle(click)

      loadPage()

      expect(root).toHaveAttribute('data-theme', saved)
      expect(screen.getByRole('button', { name: next })).toBeInTheDocument()
    },
  )

  it.each(['light', 'dark'] as const)(
    'uses the %s system theme without saving it when nothing is chosen',
    (system) => {
      mockSystemTheme(system)
      loadPage()

      expect(root).toHaveAttribute('data-theme', system)
      expect(localStorage.getItem('theme')).toBeNull()
    },
  )

  it('ignores an unknown saved value', () => {
    localStorage.setItem('theme', 'blue')
    mockSystemTheme('dark')
    loadPage()

    expect(root).toHaveAttribute('data-theme', 'dark')
  })

  it('still switches the theme when localStorage is not available', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const denied = () => {
      throw new DOMException('Denied', 'SecurityError')
    }
    vi.stubGlobal('localStorage', { getItem: denied, setItem: denied, clear() {} })
    mockSystemTheme('dark')
    loadPage()
    expect(root).toHaveAttribute('data-theme', 'dark')

    clickToggle('Світла тема')

    expect(root).toHaveAttribute('data-theme', 'light')
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
