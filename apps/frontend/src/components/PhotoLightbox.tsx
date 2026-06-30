import * as Dialog from '@radix-ui/react-dialog'
import { useState, useEffect, useCallback } from 'react'
import { Photo } from '@/services/albumService'

interface PhotoLightboxProps {
  photos: Photo[]
  initialIndex: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function PhotoLightbox({ photos, initialIndex, open, onOpenChange }: PhotoLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)

  useEffect(() => {
    if (open) setCurrentIndex(initialIndex)
  }, [open, initialIndex])

  const prev = useCallback(() => setCurrentIndex(i => Math.max(0, i - 1)), [])
  const next = useCallback(() => setCurrentIndex(i => Math.min(photos.length - 1, i + 1)), [photos.length])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prev()
      if (e.key === 'ArrowRight') next()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, prev, next])

  const photo = photos[currentIndex]
  if (!photo) return null

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/95 z-50" />
        <Dialog.Content className="fixed inset-0 z-50 flex flex-col items-center justify-center focus:outline-none">
          <Dialog.Title className="sr-only">图片预览</Dialog.Title>
          <Dialog.Close
            aria-label="关闭"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <span className="text-lg">✕</span>
          </Dialog.Close>

          <div className="absolute top-4 left-1/2 -translate-x-1/2 text-white/60 text-sm">
            {currentIndex + 1} / {photos.length}
          </div>

          <img
            src={photo.url}
            alt={photo.title || ''}
            className="max-h-[85vh] max-w-[90vw] object-contain"
          />

          {(photo.title || photo.caption) && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-center max-w-lg px-4">
              {photo.title && <p className="text-white text-sm font-medium">{photo.title}</p>}
              {photo.caption && <p className="text-white/70 text-xs mt-1">{photo.caption}</p>}
            </div>
          )}

          {currentIndex > 0 && (
            <button
              onClick={prev}
              aria-label="上一张"
              className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              ←
            </button>
          )}

          {currentIndex < photos.length - 1 && (
            <button
              onClick={next}
              aria-label="下一张"
              className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              →
            </button>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
