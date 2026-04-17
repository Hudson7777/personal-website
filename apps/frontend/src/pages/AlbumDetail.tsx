import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAlbum } from '@/hooks/useAlbum'
import PhotoLightbox from '@/components/PhotoLightbox'
import Container from '@/components/Container'
import SEO from '@/components/SEO'

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

export default function AlbumDetail() {
  const { albumId } = useParams<{ albumId: string }>()
  const navigate = useNavigate()
  const { album, isLoading } = useAlbum(albumId || '')
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/photography')
    }
  }

  const openLightbox = (index: number) => {
    setLightboxIndex(index)
    setLightboxOpen(true)
  }

  if (isLoading) {
    return (
      <div>
        <div className="animate-pulse bg-muted h-[40vh] min-h-[280px]" />
        <Container>
          <div className="py-8 space-y-4">
            <div className="h-4 w-96 bg-muted rounded" />
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="bg-muted aspect-[4/3] rounded" />
              ))}
            </div>
          </div>
        </Container>
      </div>
    )
  }

  if (!album) {
    return (
      <Container>
        <div className="py-24 text-center text-muted-foreground">
          <p>相册不存在</p>
        </div>
      </Container>
    )
  }

  const photos = album.photos || []
  const coverUrl = album.coverImage || (photos[0]?.url)

  return (
    <div>
      <SEO
        title={album.title}
        description={album.description || `${album.location} · ${formatDate(album.date)}`}
        url={`/photography/${album.id}`}
        type="website"
      />

      {/* Hero */}
      <div
        className="relative w-full min-h-[280px]"
        style={{ height: '40vh' }}
      >
        {coverUrl ? (
          <img src={coverUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
        ) : null}
        <div
          className="absolute inset-0"
          style={{
            background: coverUrl
              ? 'linear-gradient(to top, rgba(28,43,30,0.85) 0%, rgba(28,43,30,0.3) 50%, transparent 100%)'
              : 'linear-gradient(160deg, #1C2B1E 0%, #304330 40%, #6E9070 80%, #9DC49D 100%)'
          }}
        />

        <button
          onClick={handleBack}
          className="absolute top-4 left-4 flex items-center gap-1.5 text-white/70 hover:text-white text-sm transition-colors"
        >
          <span>←</span>
          <span>Photography</span>
        </button>

        <div className="absolute bottom-0 left-0 right-0 px-4 sm:px-6 lg:px-8 pb-6 max-w-4xl mx-auto">
          <p className="text-white/60 text-xs tracking-widest uppercase mb-1">
            {album.location} · {formatDate(album.date)} · {photos.length} PHOTOS
          </p>
          <h1 className="text-4xl font-black text-white tracking-widest uppercase leading-none">
            {album.title}
          </h1>
          {album.subtitle && (
            <p className="text-white/80 text-sm mt-1">{album.subtitle}</p>
          )}
        </div>
      </div>

      {album.description && (
        <div className="border-b border-border">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <p className="text-sm text-foreground/70 leading-relaxed max-w-2xl">{album.description}</p>
          </div>
        </div>
      )}

      {/* Photo grid */}
      <Container>
        <div className="py-6">
          {photos.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground text-sm">暂无照片</div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {photos.map((photo, index) => (
                <button
                  key={photo.id}
                  onClick={() => openLightbox(index)}
                  className="block overflow-hidden rounded bg-muted group focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  style={{ aspectRatio: photo.width && photo.height ? `${photo.width}/${photo.height}` : '4/3' }}
                >
                  <img
                    src={photo.url}
                    alt={photo.title || ''}
                    className="w-full h-full object-cover transition-transform duration-[350ms] group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </Container>

      <PhotoLightbox
        photos={photos}
        initialIndex={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
      />
    </div>
  )
}
