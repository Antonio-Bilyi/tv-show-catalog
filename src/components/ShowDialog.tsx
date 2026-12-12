import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import type { Show } from '../api/tvmaze'
import './ShowDialog.css'

const dateFormat = new Intl.DateTimeFormat('uk', {
  dateStyle: 'long',
  timeZone: 'UTC',
})

function formatDate(value: Show['premiered']): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date)
}

function getDetails(show: Show): Array<{ label: string; value: string }> {
  const genres = show.genres?.filter((genre) => genre.trim()).join(', ')
  return [
    { label: 'Дата прем’єри', value: formatDate(show.premiered) },
    { label: 'Рейтинг', value: show.rating?.average?.toString() },
    { label: 'Жанри', value: genres },
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : []))
}

interface ShowDialogProps {
  show: Show
  onClose: () => void
}

export function ShowDialog({ show, onClose }: ShowDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pressedOutside = useRef(false)
  const titleId = useId()
  const [failedImages, setFailedImages] = useState(0)

  useEffect(() => {
    const dialog = dialogRef.current
    // StrictMode runs the effect twice.
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  // The content covers the whole dialog box, so only the backdrop targets the dialog itself.
  function handleMouseDown(event: MouseEvent) {
    pressedOutside.current = event.target === event.currentTarget
  }

  // Selecting text and releasing the button outside also ends with a click on the dialog.
  function handleClick(event: MouseEvent) {
    if (pressedOutside.current && event.target === event.currentTarget) {
      dialogRef.current?.close()
    }
  }

  // A repeated URL would keep the same <img>, so its error would not fire again.
  const images = [
    ...new Set([show.image?.original, show.image?.medium].filter(Boolean)),
  ]
  const imageUrl = images[failedImages]
  const details = getDetails(show)

  return (
    <dialog
      ref={dialogRef}
      className="show-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
    >
      <button
        type="button"
        className="show-dialog__close"
        aria-label="Закрити"
        onClick={() => dialogRef.current?.close()}
      >
        <svg
          viewBox="0 0 16 16"
          width="16"
          height="16"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
      </button>
      <div className="show-dialog__content">
        {imageUrl ? (
          <img
            key={imageUrl}
            className="show-dialog__image"
            src={imageUrl}
            alt={show.name}
            onError={() => setFailedImages((n) => n + 1)}
          />
        ) : (
          <div className="show-dialog__image show-dialog__placeholder">
            Немає зображення
          </div>
        )}
        <div className="show-dialog__body">
          <h2 id={titleId} className="show-dialog__title">
            {show.name}
          </h2>
          {details.length > 0 && (
            <dl className="show-dialog__details">
              {details.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </dialog>
  )
}
