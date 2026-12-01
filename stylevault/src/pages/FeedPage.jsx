import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/ui/Navbar'
import PinToArchiveModal from '../components/ui/PinToArchiveModal'
import { useAuth } from '../context/AuthContext'
import { useCollections } from '../hooks/useCollections'
import { usePinItem } from '../hooks/usePinItem'
import { supabase } from '../lib/supabaseClient'
import { AESTHETICS, AESTHETIC_STYLES, provenanceLine } from '../lib/aesthetics'

function followedKey(userId) {
  return `sv:followed-aesthetics:${userId}`
}

function FeedPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { collections } = useCollections()
  const { pinItem } = usePinItem()

  const [pieces, setPieces] = useState([])
  const [loading, setLoading] = useState(true)
  const [followed, setFollowed] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(followedKey(user?.id)) || '[]')
      return Array.isArray(stored) ? stored : []
    } catch {
      return []
    }
  })
  const [pinTarget, setPinTarget] = useState(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!user) return
    localStorage.setItem(followedKey(user.id), JSON.stringify(followed))
  }, [followed, user])

  useEffect(() => {
    let alive = true

    async function fetchFeed() {
      const { data, error } = await supabase
        .from('items')
        .select('*, collections!inner(id, name, visibility, curator_name)')
        .eq('collections.visibility', 'gallery')
        .order('created_at', { ascending: false })
        .limit(120)

      if (!alive) return

      if (error) {
        console.error('Error fetching feed:', error)
        setLoading(false)
        return
      }

      setPieces(data ?? [])
      setLoading(false)
    }

    fetchFeed()
    return () => {
      alive = false
    }
  }, [])

  const visiblePieces = useMemo(() => {
    if (!followed.length) return pieces
    return pieces.filter((piece) => followed.includes(piece.mood))
  }, [pieces, followed])

  function toggleAesthetic(tag) {
    setFollowed((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    )
  }

  async function handlePin(item, collectionId) {
    await pinItem(item, collectionId)
    const target = collections.find((c) => c.id === collectionId)
    setToast(`Pinned to ${target?.name ?? 'your archive'}.`)
    window.setTimeout(() => setToast(''), 3000)
  }

  return (
    <div className="min-h-screen bg-[#080808]">
      <Navbar />

      <div className="px-5 sm:px-10 pt-12 sm:pt-16 pb-8 sm:pb-10 border-b border-zinc-900">
        <p className="text-[10px] text-zinc-600 uppercase tracking-[0.4em] mb-4">
          Follow aesthetics, not people
        </p>
        <h1 className="font-editorial text-5xl sm:text-7xl text-white font-normal italic leading-none">
          The Feed
        </h1>
        <p className="text-zinc-500 text-sm mt-5 max-w-xl leading-relaxed">
          Every Gallery issue, filtered by the aesthetics you collect. Tap a tag to follow it.
        </p>

        <div className="mt-8 flex flex-wrap gap-2">
          {AESTHETICS.map((tag) => {
            const active = followed.includes(tag)
            return (
              <button
                key={tag}
                onClick={() => toggleAesthetic(tag)}
                className={`text-[10px] uppercase tracking-widest px-3.5 py-2 border transition-all duration-200 ${
                  active
                    ? 'border-white text-white bg-white/10'
                    : 'border-zinc-800 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
                }`}
              >
                {active ? '✓ ' : ''}
                {tag}
              </button>
            )
          })}
          {followed.length > 0 && (
            <button
              onClick={() => setFollowed([])}
              className="text-[10px] uppercase tracking-widest px-3.5 py-2 text-zinc-600 hover:text-white transition-colors duration-200"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="px-5 sm:px-10 py-8 sm:py-10 pb-28 sm:pb-16">
        {loading ? (
          <p className="text-zinc-600 text-[11px] uppercase tracking-[0.4em]">Loading the feed…</p>
        ) : visiblePieces.length === 0 ? (
          <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-8 sm:p-16 text-center">
            <p className="text-[10px] text-zinc-600 uppercase tracking-[0.4em] mb-4">No issues yet</p>
            <h2 className="font-editorial text-3xl sm:text-5xl text-white font-normal italic mb-4">
              Nothing in this aesthetic
            </h2>
            <p className="text-zinc-400 max-w-xl mx-auto mb-8">
              Publish a collection as a Gallery issue, or follow a different aesthetic.
            </p>
            <button
              onClick={() => navigate('/')}
              className="text-[11px] uppercase tracking-[0.2em] text-black bg-white px-6 py-3 hover:bg-zinc-200 transition-colors duration-200"
            >
              Go to my archive
            </button>
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
            {visiblePieces.map((piece) => (
              <article
                key={piece.id}
                className="group relative break-inside-avoid mb-4 overflow-hidden bg-zinc-950"
              >
                <img
                  src={piece.image}
                  alt={piece.caption || 'Pinned piece'}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto block transition-transform duration-700 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent opacity-100 can-hover:opacity-0 can-hover:group-hover:opacity-100 transition-opacity duration-300" />

                <div className="absolute inset-x-0 bottom-0 p-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[9px] uppercase tracking-widest px-2 py-1 ${
                        AESTHETIC_STYLES[piece.mood] || 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {piece.mood || 'Untagged'}
                    </span>
                    {piece.collections?.curator_name && (
                      <button
                        onClick={() => navigate(`/profile/${piece.user_id}`)}
                        className="text-[9px] uppercase tracking-[0.25em] text-zinc-400 hover:text-white transition-colors"
                      >
                        {piece.collections.curator_name}
                      </button>
                    )}
                  </div>

                  {piece.caption && (
                    <p className="text-white text-sm font-light leading-snug">{piece.caption}</p>
                  )}

                  {(piece.brand || piece.era) && (
                    <p className="text-[10px] uppercase tracking-widest text-zinc-300">
                      {[piece.brand, piece.era].filter(Boolean).join(' · ')}
                    </p>
                  )}

                  {provenanceLine(piece) && (
                    <p className="text-[10px] italic text-zinc-500">{provenanceLine(piece)}</p>
                  )}

                  {piece.shop_url && (
                    <a
                      href={piece.shop_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block text-[10px] uppercase tracking-widest text-zinc-300 underline underline-offset-4 hover:text-white transition-colors"
                    >
                      Where to buy ↗
                    </a>
                  )}

                  {piece.user_id !== user?.id && (
                    <button
                      onClick={() => setPinTarget(piece)}
                      className="mt-1 w-full border border-white/30 px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-white hover:bg-white hover:text-black transition-colors duration-200"
                    >
                      Pin to my archive
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {pinTarget && (
        <PinToArchiveModal
          item={pinTarget}
          collections={collections}
          onClose={() => setPinTarget(null)}
          onPin={handlePin}
        />
      )}

      {toast && (
        <div className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 bg-white text-black px-5 py-3 text-[10px] uppercase tracking-[0.2em]">
          {toast}
        </div>
      )}
    </div>
  )
}

export default FeedPage
