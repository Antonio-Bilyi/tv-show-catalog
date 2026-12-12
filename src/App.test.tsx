import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Show } from './api/tvmaze'

function makeShow(id: number, overrides: Partial<Show> = {}): Show {
  return {
    id,
    name: `Show ${id}`,
    premiered: '2014-06-24',
    genres: ['Drama', 'Thriller'],
    rating: { average: 7.5 },
    image: {
      medium: `https://example.test/${id}.jpg`,
      original: `https://example.test/${id}-big.jpg`,
    },
    ...overrides,
  }
}

function mockFetchJson(data: unknown, init: ResponseInit = { status: 200 }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(data), init))),
  )
}

function jsonResponse(data: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(data), init)
}

function mockFetchByUrl(search: (url: string) => Promise<Response>) {
  const fetchMock = vi.fn((url: string) =>
    url.includes('/search/shows')
      ? search(url)
      : Promise.resolve(jsonResponse([makeShow(1), makeShow(2)])),
  )
  vi.stubGlobal('fetch', fetchMock)
  return {
    fetchMock,
    searchUrls: () =>
      fetchMock.mock.calls
        .map(([url]) => url)
        .filter((url) => url.includes('/search/shows')),
  }
}

function toResults(...names: string[]) {
  return names.map((name, i) => ({
    score: 1,
    show: makeShow(100 + i, { name }),
  }))
}

function typeQuery(value: string) {
  fireEvent.change(screen.getByLabelText('Пошук за назвою'), {
    target: { value },
  })
}

let consoleError: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('App', () => {
  it('shows a loading indicator while the request is pending', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<App />)
    expect(screen.getByRole('status')).toHaveTextContent('Завантаження')
  })

  it('renders 20 cards with an image and a title', async () => {
    const shows = Array.from({ length: 25 }, (_, i) => makeShow(i + 1))
    mockFetchJson(shows)
    render(<App />)

    const cards = await screen.findAllByRole('article')
    expect(cards).toHaveLength(20)
    expect(screen.getAllByRole('img')).toHaveLength(20)
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(20)
    expect(screen.getByRole('img', { name: 'Show 1' })).toHaveAttribute(
      'src',
      'https://example.test/1.jpg',
    )
    expect(screen.getByRole('heading', { name: 'Show 20' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows year, rating and genres on a card', async () => {
    mockFetchJson([makeShow(1)])
    render(<App />)

    const card = await screen.findByRole('article')
    expect(card).toHaveTextContent('2014')
    expect(card).toHaveTextContent('7.5')
    expect(card).toHaveTextContent('Drama, Thriller')
  })

  it('shows an error message when the server responds with an error', async () => {
    mockFetchJson({ message: 'fail' }, { status: 500 })
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не вдалося завантажити серіали',
    )
    expect(consoleError).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('HTTP 500') }),
    )
  })

  it('shows an error message and logs a clear error when the response is not an array', async () => {
    mockFetchJson({ unexpected: true })
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не вдалося завантажити серіали',
    )
    expect(consoleError).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('not an array'),
      }),
    )
  })

  it('renders a card when rating is null and genres are missing', async () => {
    const { genres: _genres, ...showWithoutGenres } = makeShow(1, {
      rating: null,
    })
    mockFetchJson([showWithoutGenres])
    render(<App />)

    const card = await screen.findByRole('article')
    expect(card).toHaveTextContent('Show 1')
    expect(card).toHaveTextContent('Рейтинг—')
    expect(card).toHaveTextContent('Жанри—')
  })

  it('shows an error message on a network failure and retries', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify([makeShow(1)])))
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    fireEvent.click(
      await screen.findByRole('button', { name: 'Спробувати ще' }),
    )

    expect(await screen.findByRole('article')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shows a "not found" message when the API returns no shows', async () => {
    mockFetchJson([])
    render(<App />)
    expect(
      await screen.findByText('Серіалів не знайдено.'),
    ).toBeInTheDocument()
  })

  it('shows a placeholder when a show has no image', async () => {
    mockFetchJson([makeShow(1, { image: null, premiered: null, genres: [] })])
    render(<App />)

    const card = await screen.findByRole('article')
    expect(card).toHaveTextContent('Немає зображення')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('shows a placeholder when the poster fails to load', async () => {
    mockFetchJson([makeShow(1)])
    render(<App />)

    fireEvent.error(await screen.findByRole('img', { name: 'Show 1' }))

    expect(screen.getByRole('article')).toHaveTextContent('Немає зображення')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('skips malformed shows and renders the valid ones', async () => {
    mockFetchJson([
      null,
      'not a show',
      { ...makeShow(1), genres: 'Drama' },
      { ...makeShow(2), premiered: 2014 },
      { ...makeShow(3), name: undefined },
      { ...makeShow(4), image: { medium: 404 } },
      { ...makeShow(5), rating: { average: '7' } },
      makeShow(6),
    ])
    render(<App />)

    const cards = await screen.findAllByRole('article')
    expect(cards).toHaveLength(1)
    expect(cards[0]).toHaveTextContent('Show 6')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('fills 20 cards from valid shows when some shows are malformed', async () => {
    const malformed = Array.from({ length: 5 }, (_, i) => ({
      ...makeShow(100 + i),
      genres: 'Drama',
    }))
    const valid = Array.from({ length: 25 }, (_, i) => makeShow(i + 1))
    mockFetchJson([...malformed, ...valid])
    render(<App />)

    expect(await screen.findAllByRole('article')).toHaveLength(20)
    expect(screen.getByRole('heading', { name: 'Show 20' })).toBeInTheDocument()
  })

  it('ignores a response from a cancelled request', async () => {
    const resolvers: Array<(response: Response) => void> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () => new Promise<Response>((resolve) => resolvers.push(resolve)),
      ),
    )
    // StrictMode runs the effect twice: the first request is cancelled.
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
    expect(resolvers).toHaveLength(2)

    resolvers[1](new Response(JSON.stringify([makeShow(2)])))
    expect(await screen.findByRole('heading', { name: 'Show 2' })).toBeInTheDocument()

    resolvers[0](new Response(JSON.stringify([makeShow(1)])))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(screen.getByRole('heading', { name: 'Show 2' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Show 1' })).not.toBeInTheDocument()
  })
})

describe('App search', () => {
  it('shows only the show whose name matches exactly, ignoring case', async () => {
    mockFetchByUrl(() =>
      Promise.resolve(jsonResponse(toResults('Dark', 'Dark Matter', 'The Dark'))),
    )
    render(<App />)
    await screen.findByRole('heading', { name: 'Show 1' })

    typeQuery('  dARK ')

    expect(
      await screen.findByRole('heading', { name: 'Dark' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(1)
  })

  it('shows a message with the query when no name matches exactly', async () => {
    mockFetchByUrl(() =>
      Promise.resolve(jsonResponse(toResults('Under the Dome'))),
    )
    render(<App />)

    typeQuery('under the')

    expect(
      await screen.findByText(
        'За запитом «under the» точного збігу не знайдено. Перевірте, чи назва повна.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('sends one request 400 ms after the last change', async () => {
    vi.useFakeTimers()
    const { searchUrls } = mockFetchByUrl(() =>
      Promise.resolve(jsonResponse(toResults('Dark'))),
    )
    render(<App />)
    await act(() => vi.advanceTimersByTimeAsync(0))

    for (const value of ['D', 'Da', 'Dar', 'Dark']) {
      typeQuery(value)
      await act(() => vi.advanceTimersByTimeAsync(100))
    }
    await act(() => vi.advanceTimersByTimeAsync(299))
    expect(searchUrls()).toEqual([])
    expect(screen.getByRole('heading', { name: 'Show 1' })).toBeInTheDocument()

    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(searchUrls()).toEqual(['https://api.tvmaze.com/search/shows?q=Dark'])
  })

  it('encodes special characters in the request URL', async () => {
    const { searchUrls } = mockFetchByUrl(() =>
      Promise.resolve(jsonResponse(toResults('Law & Order #1'))),
    )
    render(<App />)

    typeQuery('Law & Order #1')

    await screen.findByRole('heading', { name: 'Law & Order #1' })
    expect(searchUrls()).toEqual([
      'https://api.tvmaze.com/search/shows?q=Law%20%26%20Order%20%231',
    ])
  })

  it('returns to the catalog when the field is cleared', async () => {
    mockFetchByUrl(() => Promise.resolve(jsonResponse(toResults('Dark'))))
    render(<App />)
    typeQuery('Dark')
    await screen.findByRole('heading', { name: 'Dark' })

    typeQuery('')

    expect(
      await screen.findByRole('heading', { name: 'Show 1' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(2)
  })

  it('does not send a request for a query of spaces', async () => {
    vi.useFakeTimers()
    const { fetchMock } = mockFetchByUrl(() =>
      Promise.resolve(jsonResponse([])),
    )
    render(<App />)
    await act(() => vi.advanceTimersByTimeAsync(0))

    typeQuery('   ')
    await act(() => vi.advanceTimersByTimeAsync(1000))

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('article')).toHaveLength(2)
  })

  it('shows an error when the search fails and retries the same query', async () => {
    const search = vi
      .fn<(url: string) => Promise<Response>>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse(toResults('Dark')))
    const { searchUrls } = mockFetchByUrl(search)
    render(<App />)
    typeQuery('Dark')

    fireEvent.click(
      await screen.findByRole('button', { name: 'Спробувати ще' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Dark' }),
    ).toBeInTheDocument()
    expect(searchUrls()).toEqual([
      'https://api.tvmaze.com/search/shows?q=Dark',
      'https://api.tvmaze.com/search/shows?q=Dark',
    ])
  })

  it.each([
    ['a curly apostrophe', 'Grey\u2019s Anatomy', "Grey's Anatomy"],
    ['a modifier apostrophe', 'Grey\u02BCs Anatomy', "Grey's Anatomy"],
    ['a decomposed accent', 'Poke\u0301mon', 'Pok\u00E9mon'],
    ['repeated spaces', 'Under  the   Dome', 'Under the Dome'],
  ])('matches a name typed with %s', async (_case, typed, name) => {
    mockFetchByUrl(() => Promise.resolve(jsonResponse(toResults(name))))
    render(<App />)
    await screen.findByRole('heading', { name: 'Show 1' })

    typeQuery(typed)

    expect(await screen.findByRole('heading', { name })).toBeInTheDocument()
  })

  it.each([
    ['error', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['cards', () => Promise.resolve(jsonResponse(toResults('Dark')))],
  ])(
    'shows the loader, not the old %s, after returning to a previous query',
    async (_case, firstResponse) => {
      vi.useFakeTimers()
      const search = vi
        .fn<(url: string) => Promise<Response>>()
        .mockImplementationOnce(firstResponse)
        .mockImplementation(() => new Promise(() => {}))
      const { searchUrls } = mockFetchByUrl(search)
      render(<App />)

      for (const value of ['Dark', 'Friends', 'Dark']) {
        typeQuery(value)
        await act(() => vi.advanceTimersByTimeAsync(400))
      }

      expect(searchUrls()).toHaveLength(3)
      expect(screen.getByRole('status')).toHaveTextContent('Завантаження')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(screen.queryByRole('article')).not.toBeInTheDocument()
    },
  )

  it('ignores a late response for a previous query', async () => {
    const resolvers: Array<(response: Response) => void> = []
    mockFetchByUrl(() => new Promise((resolve) => resolvers.push(resolve)))
    render(<App />)

    typeQuery('Dark')
    await waitFor(() => expect(resolvers).toHaveLength(1))
    expect(screen.getByRole('status')).toBeInTheDocument()
    typeQuery('Friends')
    await waitFor(() => expect(resolvers).toHaveLength(2))

    resolvers[1](jsonResponse(toResults('Friends')))
    await screen.findByRole('heading', { name: 'Friends' })
    resolvers[0](jsonResponse(toResults('Dark')))
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))

    expect(screen.getByRole('heading', { name: 'Friends' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dark' })).not.toBeInTheDocument()
  })
})
