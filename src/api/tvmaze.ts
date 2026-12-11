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

export async function fetchShows(signal?: AbortSignal): Promise<Show[]> {
  const response = await fetch(`${API_URL}/shows?page=0`, { signal })
  if (!response.ok) {
    throw new Error(`TVMaze request failed: HTTP ${response.status}`)
  }
  const shows: unknown = await response.json()
  if (!Array.isArray(shows)) {
    throw new Error('TVMaze response is not an array')
  }
  return shows.filter(isShow).slice(0, SHOWS_LIMIT)
}
