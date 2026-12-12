const API_URL = 'https://api.tvmaze.com'
export const SHOWS_LIMIT = 20

export interface Show {
  id: number
  name: string
  premiered?: string | null
  genres?: string[] | null
  rating?: { average: number | null } | null
  image?: { medium: string; original?: string } | null
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNullish(value: unknown): value is null | undefined {
  return value === null || value === undefined
}

function isShow(value: unknown): value is Show {
  if (!isObject(value)) return false
  const { id, name, premiered, genres, rating, image } = value
  return (
    typeof id === 'number' &&
    typeof name === 'string' &&
    (isNullish(premiered) || typeof premiered === 'string') &&
    (isNullish(genres) ||
      (Array.isArray(genres) && genres.every((g) => typeof g === 'string'))) &&
    (isNullish(rating) ||
      (isObject(rating) &&
        (isNullish(rating.average) || typeof rating.average === 'number'))) &&
    (isNullish(image) || (isObject(image) && typeof image.medium === 'string'))
  )
}

function normalizeName(name: string): string {
  return name
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Without a query returns the catalog; with a query, shows with exactly that name. */
export async function fetchShows(
  signal?: AbortSignal,
  query = '',
): Promise<Show[]> {
  const path = query
    ? `/search/shows?q=${encodeURIComponent(query)}`
    : '/shows?page=0'
  const response = await fetch(`${API_URL}${path}`, { signal })
  if (!response.ok) {
    throw new Error(`TVMaze request failed: HTTP ${response.status}`)
  }
  const data: unknown = await response.json()
  if (!Array.isArray(data)) {
    throw new Error('TVMaze response is not an array')
  }
  if (!query) return data.filter(isShow).slice(0, SHOWS_LIMIT)

  // Search results are wrapped: [{ score, show }]
  const name = normalizeName(query)
  return data
    .map((item: unknown) => (isObject(item) ? item.show : null))
    .filter(isShow)
    .filter((show) => normalizeName(show.name) === name)
}
