import { useState } from 'react'
import type { Show } from '../api/tvmaze'
import './ShowCard.css'

const EMPTY = '—'

interface ShowCardProps {
  show: Show
  onOpen: () => void
}

export function ShowCard({ show, onOpen }: ShowCardProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const year = show.premiered ? show.premiered.slice(0, 4) : EMPTY
  const rating = show.rating?.average ?? EMPTY
  const genres = show.genres?.length ? show.genres.join(', ') : EMPTY

  return (
    <article className="show-card">
      {show.image && !imageFailed ? (
        <img
          className="show-card__image"
          src={show.image.medium}
          alt={show.name}
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className="show-card__image show-card__placeholder">
          Немає зображення
        </div>
      )}
      <div className="show-card__body">
        <h2 className="show-card__title">
          <button
            type="button"
            className="show-card__open"
            aria-haspopup="dialog"
            onClick={onOpen}
          >
            {show.name}
          </button>
        </h2>
        <dl className="show-card__meta">
          <div>
            <dt>Рік</dt>
            <dd>{year}</dd>
          </div>
          <div>
            <dt>Рейтинг</dt>
            <dd>{rating}</dd>
          </div>
          <div>
            <dt>Жанри</dt>
            <dd>{genres}</dd>
          </div>
        </dl>
      </div>
    </article>
  )
}
