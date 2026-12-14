import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { Container } from '@/components/ui/Container'
import { WatchCodeForm } from '@/components/watch/WatchCodeForm'
import { DEVICE_COOKIE, deviceHasAccess, getWatchPage } from '@/lib/watch'

/**
 * A lecture behind one-student codes (migration 017). The Drive file id comes
 * from the database and is rendered ONLY after this device has claimed a code,
 * so the page source holds nothing worth sharing until then.
 *
 * A page marked `open` (migration 018) skips the codes, and a lecture recorded
 * in several parts shows them in order on the same page.
 */
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'شرح المحاضرة',
  robots: { index: false, follow: false },
}

export default async function WatchPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const page = await getWatchPage(slug)
  if (!page) notFound()

  const deviceId = (await cookies()).get(DEVICE_COOKIE)?.value
  const allowed = page.open || (await deviceHasAccess(page.slug, deviceId))
  const parts = page.parts ?? []

  return (
    <div className="bg-navy-deep py-10 sm:py-14">
      <Container width="content">
        <div className="mx-auto max-w-3xl">
          <div className="card p-6 sm:p-8">
            <span aria-hidden="true" className="trace-rule mb-5" />
            <p className="text-sm font-bold text-gold">{page.eyebrow}</p>
            <h1 className="mt-2 text-title font-extrabold text-ink">{page.title}</h1>

            {allowed ? (
              <div className="mt-6">
                {parts.length > 0 ? (
                  <ol className="space-y-10">
                    {parts.map((part, i) => (
                      <li key={part.drive_file_id}>
                        <h2 className="mb-3 text-subtitle font-bold text-ink">
                          <span className="text-gold">الجزء {i + 1}:</span> {part.title}
                        </h2>
                        <DriveVideo id={part.drive_file_id} title={part.title} />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <DriveVideo id={page.drive_file_id} title={page.title} />
                )}
                <p className="mt-4 text-sm text-ink-muted">
                  {page.open ? '' : 'الكود ده متفعّل على الجهاز ده بس. '}لو الفيديو ما اشتغلش، حدّث الصفحة.
                </p>
              </div>
            ) : (
              <WatchCodeForm slug={page.slug} />
            )}
          </div>
        </div>
      </Container>
    </div>
  )
}

function DriveVideo({ id, title }: { id: string; title: string }) {
  return (
    <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: '16 / 9' }}>
      <iframe
        src={`https://drive.google.com/file/d/${id}/preview`}
        title={title}
        loading="lazy"
        allow="autoplay; fullscreen"
        allowFullScreen
        className="absolute inset-0 h-full w-full border-0"
      />
    </div>
  )
}
