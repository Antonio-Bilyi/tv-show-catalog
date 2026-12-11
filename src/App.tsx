import { useEffect, useState } from 'react'
import { fetchShows, type Show } from './api/tvmaze'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ShowCard } from './components/ShowCard'
import './App.css'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; shows: Show[] }

function App() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchShows(controller.signal)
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
  }, [attempt])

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
      <h1 className="app__title">Каталог серіалів</h1>

      {state.status === 'loading' && (
        <div className="loader" role="status">
          <span className="loader__spinner" aria-hidden="true" />
          Завантаження…
        </div>
      )}

      {state.status === 'error' && errorMessage}

      {state.status === 'success' && state.shows.length === 0 && (
        <p className="message">Серіалів не знайдено.</p>
      )}

      {state.status === 'success' && state.shows.length > 0 && (
        <ErrorBoundary key={attempt} fallback={errorMessage}>
          <ul className="show-grid">
            {state.shows.map((show) => (
              <li key={show.id}>
                <ShowCard show={show} />
              </li>
            ))}
          </ul>
        </ErrorBoundary>
      )}
    </main>
  )
}

export default App
