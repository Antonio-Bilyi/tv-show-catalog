import { useEffect, useState } from 'react'
import { fetchShows, type Show } from './api/tvmaze'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ShowCard } from './components/ShowCard'
import { ShowDialog } from './components/ShowDialog'
import { ThemeToggle } from './components/ThemeToggle'
import { useDebouncedValue } from './hooks/useDebouncedValue'
import './App.css'

const SEARCH_DELAY_MS = 400

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; shows: Show[] }

function App() {
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query.trim(), SEARCH_DELAY_MS)
  const [requestedQuery, setRequestedQuery] = useState(debouncedQuery)
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [selectedShow, setSelectedShow] = useState<Show | null>(null)

  // A new query starts a new request: drop the previous result before painting.
  if (requestedQuery !== debouncedQuery) {
    setRequestedQuery(debouncedQuery)
    setState({ status: 'loading' })
  }

  useEffect(() => {
    const controller = new AbortController()
    fetchShows(controller.signal, debouncedQuery)
      .then((shows) => {
        if (controller.signal.aborted) return
        setState({ status: 'success', shows })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        console.error(error)
        setState({ status: 'error' })
      })
    return () => controller.abort()
  }, [attempt, debouncedQuery])

  function retry() {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }

  const errorMessage = (
    <div className="message message--error" role="alert">
      <p>Не вдалося завантажити серіали.</p>
      <button type="button" onClick={retry}>
        Спробувати ще
      </button>
    </div>
  )

  return (
    <main className="app">
      <header className="app__header">
        <h1 className="app__title">Каталог серіалів</h1>
        <ThemeToggle />
      </header>

      <div className="search">
        <label className="search__label" htmlFor="show-search">
          Пошук за назвою
        </label>
        <input
          id="show-search"
          className="search__input"
          type="search"
          placeholder="Наприклад, Under the Dome"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {state.status === 'loading' && (
        <div className="loader" role="status">
          <span className="loader__spinner" aria-hidden="true" />
          Завантаження…
        </div>
      )}

      {state.status === 'error' && errorMessage}

      {state.status === 'success' && state.shows.length === 0 && (
        <p className="message">
          {debouncedQuery
            ? `За запитом «${debouncedQuery}» точного збігу не знайдено. Перевірте, чи назва повна.`
            : 'Серіалів не знайдено.'}
        </p>
      )}

      {state.status === 'success' && state.shows.length > 0 && (
        <ErrorBoundary key={attempt} fallback={errorMessage}>
          <ul className="show-grid">
            {state.shows.map((show) => (
              <li key={show.id}>
                <ShowCard show={show} onOpen={() => setSelectedShow(show)} />
              </li>
            ))}
          </ul>
        </ErrorBoundary>
      )}

      {selectedShow && (
        <ShowDialog show={selectedShow} onClose={() => setSelectedShow(null)} />
      )}
    </main>
  )
}

export default App
