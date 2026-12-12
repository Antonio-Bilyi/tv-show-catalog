import { fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'

const DARK = {
  id: 1,
  name: 'Dark',
  premiered: '2017-12-01',
  genres: ['Drama', 'Crime'],
  rating: { average: 8.4 },
  image: {
    medium: 'https://example.test/dark.jpg',
    original: 'https://example.test/dark-big.jpg',
  },
}

const DOME = {
  id: 2,
  name: 'Under the Dome',
  premiered: '2013-06-24',
  genres: ['Thriller'],
  rating: { average: 6.6 },
  image: { medium: 'https://example.test/dome.jpg' },
}

async function openDialog(name: string, shows: unknown[] = [DARK, DOME]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(shows)))),
  )
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  fireEvent.click(await screen.findByRole('button', { name }))
  return screen.getByRole('dialog', { name })
}

function press(target: Element) {
  fireEvent.mouseDown(target)
  fireEvent.mouseUp(target)
  fireEvent.click(target)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ShowDialog', () => {
  it('shows the details of the clicked show', async () => {
    const dialog = await openDialog('Dark')

    expect(within(dialog).getByRole('heading')).toHaveTextContent('Dark')
    expect(within(dialog).getAllByRole('term').map((el) => el.textContent)).toEqual(
      ['Дата прем’єри', 'Рейтинг', 'Жанри'],
    )
    expect(
      within(dialog).getAllByRole('definition').map((el) => el.textContent),
    ).toEqual([expect.stringMatching(/^1 грудня 2017/), '8.4', 'Drama, Crime'])
    expect(within(dialog).getByRole('img')).toHaveAttribute(
      'src',
      DARK.image.original,
    )
  })

  it('closes with the close button', async () => {
    const dialog = await openDialog('Dark')
    press(within(dialog).getByRole('button', { name: 'Закрити' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes with a click outside', async () => {
    // A click on the backdrop targets the dialog element.
    press(await openDialog('Dark'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('stays open after a click inside or a selection that ends outside', async () => {
    const dialog = await openDialog('Dark')
    const title = within(dialog).getByRole('heading')

    press(title)
    expect(dialog).toBeInTheDocument()

    fireEvent.mouseDown(title)
    fireEvent.mouseUp(dialog)
    fireEvent.click(dialog)
    expect(dialog).toBeInTheDocument()
  })

  it('opens another show after the browser closes the dialog', async () => {
    const dialog = await openDialog('Dark')
    // The browser sends this event after Esc.
    fireEvent(dialog, new Event('close'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Under the Dome' }))
    expect(
      screen.getByRole('dialog', { name: 'Under the Dome' }),
    ).toHaveTextContent('24 червня 2013')
  })

  it.each([
    ['null', { premiered: null, genres: null, rating: null, image: null }],
    ['missing', {}],
    [
      'empty',
      { premiered: '', genres: [' '], rating: { average: null }, image: null },
    ],
    ['an invalid date', { premiered: 'soon' }],
  ])('hides fields when data is %s', async (_case, fields) => {
    const dialog = await openDialog('Bare', [{ id: 3, name: 'Bare', ...fields }])

    expect(within(dialog).queryByRole('term')).not.toBeInTheDocument()
    expect(dialog).toHaveTextContent(/^Немає зображенняBare$/)
  })

  it('falls back to the small image, then to the placeholder', async () => {
    const dialog = await openDialog('Dark')

    fireEvent.error(within(dialog).getByRole('img'))
    expect(within(dialog).getByRole('img')).toHaveAttribute(
      'src',
      DARK.image.medium,
    )

    fireEvent.error(within(dialog).getByRole('img'))
    expect(within(dialog).queryByRole('img')).not.toBeInTheDocument()
    expect(dialog).toHaveTextContent('Немає зображення')
  })

  it('shows the placeholder when both image URLs are the same and fail', async () => {
    const url = 'https://example.test/same.jpg'
    const dialog = await openDialog('Dark', [
      { ...DARK, image: { medium: url, original: url } },
    ])

    fireEvent.error(within(dialog).getByRole('img'))

    expect(within(dialog).queryByRole('img')).not.toBeInTheDocument()
    expect(dialog).toHaveTextContent('Немає зображення')
  })
})
