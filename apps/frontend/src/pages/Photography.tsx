import { Link } from 'react-router-dom'
import { useAlbums } from '@/hooks/useAlbums'
import Container from '@/components/Container'
import Section from '@/components/Section'
import SEO from '@/components/SEO'

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

export default function Photography() {
  const { albums, isLoading } = useAlbums()

  return (
    <div>
      <SEO
        title="Photography"
        description="用镜头记录走过的地方，旅途中的视觉故事。"
        url="/photography"
        type="website"
      />

      <Section title="Photography" subtitle="用镜头记录走过的地方" padding="lg">
        <Container>
          {isLoading && (
            <div className="space-y-16">
              {[1, 2].map(i => (
                <div key={i} className="animate-pulse">
                  <div className="h-6 w-48 bg-muted rounded mb-3" />
                  <div className="h-4 w-96 bg-muted rounded mb-4" />
                  <div className="grid grid-cols-3 gap-1 rounded-xl overflow-hidden">
                    {[1, 2, 3, 4, 5, 6].map(j => <div key={j} className="bg-muted aspect-[4/3]" />)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isLoading && albums.length === 0 && (
            <div className="text-center py-24 text-muted-foreground">
              <p className="text-lg">还没有相册</p>
              <p className="text-sm mt-2">旅途中的照片即将到来</p>
            </div>
          )}

          {!isLoading && albums.map(album => (
            <div key={album.id} className="reveal mb-16">
              {/* Title row */}
              <div className="flex items-baseline gap-3 mb-2">
                <h2 className="text-xl font-bold text-foreground tracking-widest uppercase">{album.title}</h2>
                {album.subtitle && (
                  <span className="text-sm text-accent font-normal">{album.subtitle}</span>
                )}
                <div className="flex-1 h-px bg-border mx-2" />
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {album.location} · {formatDate(album.date)} · {album.photoCount}张
                </span>
                <Link to={`/photography/${album.id}`} className="text-xs text-accent hover:text-accent/80 transition-colors whitespace-nowrap">
                  查看全部 →
                </Link>
              </div>

              {/* Description */}
              {album.description && (
                <p className="text-sm text-muted-foreground line-clamp-2 mb-3 max-w-2xl">{album.description}</p>
              )}

              {/* Masonry preview grid */}
              <Link
                to={`/photography/${album.id}`}
                className="block group"
              >
                {/* outer: transition, hover translate + shadow — NO overflow-hidden here */}
                <div className="rounded-xl transition-all duration-[220ms] group-hover:-translate-y-0.5 group-hover:shadow-lg">
                  {/* inner: overflow-hidden to clip images to rounded corners */}
                  <div className="grid grid-cols-3 gap-1 rounded-xl overflow-hidden">
                    {(album.previewPhotos || []).slice(0, 6).map((photo) => (
                      <div
                        key={photo.id}
                        className="bg-muted overflow-hidden"
                        style={{ aspectRatio: photo.width && photo.height ? `${photo.width}/${photo.height}` : '4/3' }}
                      >
                        <img
                          src={photo.url}
                          alt=""
                          className="w-full h-full object-cover transition-transform duration-[350ms] group-hover:scale-[1.02]"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </Container>
      </Section>
    </div>
  )
}
