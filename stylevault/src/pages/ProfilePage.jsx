import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Navbar from '../components/ui/Navbar'
import CollectionCard from '../components/collections/CollectionCard'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import { computeDna, tasteMatch } from '../lib/aesthetics'

function ProfilePage() {
  const { userId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const targetId = userId || user?.id
  const isOwnProfile = targetId === user?.id

  const [items, setItems] = useState([])
  const [myItems, setMyItems] = useState([])
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!targetId) return
    let alive = true

    async function load() {
      const [itemsRes, issuesRes, mineRes] = await Promise.all([
        supabase.from('items').select('*').eq('user_id', targetId),
        supabase
          .from('collections')
          .select('*, items(count)')
          .eq('user_id', targetId)
          .eq('visibility', 'gallery')
          .order('created_at', { ascending: false }),
        isOwnProfile
          ? Promise.resolve({ data: null, error: null })
          : supabase.from('items').select('*').eq('user_id', user.id),
      ])

      if (!alive) return

      if (itemsRes.error) console.error('Error fetching archive DNA:', itemsRes.error)
      if (issuesRes.error) console.error('Error fetching issues:', issuesRes.error)

      const nextItems = itemsRes.data ?? []
      const nextIssues = issuesRes.data ?? []

      setNotFound(!nextItems.length && !nextIssues.length && !isOwnProfile)
      setItems(nextItems)
      setIssues(
        nextIssues.map((issue) => ({
          id: issue.id,
          name: issue.name,
          cover: issue.cover,
          itemCount: issue.items?.[0]?.count ?? 0,
          visibility: issue.visibility,
          curatorName: issue.curator_name || '',
        })),
      )
      setMyItems(mineRes.data ?? [])
      setLoading(false)
    }

    load()
    return () => {
      alive = false
    }
  }, [targetId, isOwnProfile, user])

  const dna = useMemo(() => computeDna(items), [items])
  const pinsReceived = useMemo(
    () => items.reduce((sum, item) => sum + (item.pin_count || 0), 0),
    [items],
  )
  const pinsByCollection = useMemo(() => {
    const map = new Map()
    for (const item of items) {
      if (!item.collection_id) continue
      map.set(item.collection_id, (map.get(item.collection_id) || 0) + (item.pin_count || 0))
    }
    return map
  }, [items])
  const match = useMemo(() => {
    if (isOwnProfile) return null
    return tasteMatch(computeDna(myItems), dna)
  }, [isOwnProfile, myItems, dna])

  const handle =
    items[0]?.owner_handle ||
    issues[0]?.curator_name ||
    (isOwnProfile
      ? user?.user_metadata?.display_name || user?.email?.split('@')[0]
      : 'A curator')

  const dnaLine = dna.length
    ? dna
        .slice(0, 3)
        .map((entry) => `${entry.tag} ${entry.pct}%`)
        .join(', ')
    : 'No pieces tagged yet'

  async function copyDna() {
    const summary = `${handle}'s Aesthetic DNA — ${dnaLine}`
    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch (err) {
      console.error('Could not copy DNA:', err)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080808]">
        <Navbar />
        <p className="px-5 sm:px-10 pt-16 text-zinc-600 text-[11px] uppercase tracking-[0.4em]">
          Reading the archive…
        </p>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-[#080808]">
        <Navbar />
        <div className="flex flex-col items-center justify-center gap-6 px-6 py-32 text-center">
          <p className="text-zinc-500 text-sm">
            This curator hasn't published anything to the Gallery yet.
          </p>
          <button
            onClick={() => navigate('/feed')}
            className="text-[11px] uppercase tracking-[0.2em] text-black bg-white px-5 py-2.5 hover:bg-zinc-200 transition-colors duration-300"
          >
            ← Back to the feed
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#080808]">
      <Navbar />

      <div className="px-5 sm:px-10 pt-12 sm:pt-16 pb-10 border-b border-zinc-900">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div>
            <p className="text-[10px] text-zinc-600 uppercase tracking-[0.4em] mb-4">
              {isOwnProfile ? 'Your aesthetic DNA' : 'Curator profile'}
            </p>
            <h1 className="font-editorial text-5xl sm:text-7xl text-white font-normal italic leading-none break-words">
              {handle}
            </h1>
            <p className="text-zinc-500 text-[11px] uppercase tracking-[0.3em] mt-5">
              {items.length} pieces archived · {issues.length} published {issues.length === 1 ? 'issue' : 'issues'}
              {pinsReceived > 0 && ` · ${pinsReceived} ${pinsReceived === 1 ? 'pin' : 'pins'} received`}
            </p>
          </div>

          {match !== null && (
            <div className="border border-zinc-800 px-6 py-5">
              <p className="text-[9px] text-zinc-600 uppercase tracking-[0.3em] mb-2">Taste match</p>
              <div className="flex items-baseline gap-1">
                <span className="font-editorial text-5xl text-white italic">{match}</span>
                <span className="text-zinc-500 text-lg">%</span>
              </div>
              <p className="text-[9px] text-zinc-600 uppercase tracking-[0.2em] mt-1">
                with your archive
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="px-5 sm:px-10 py-10 sm:py-12 grid gap-10 lg:gap-16 lg:grid-cols-[1.1fr_0.9fr]">
        <section>
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="text-[10px] text-zinc-500 uppercase tracking-[0.4em]">Aesthetic DNA</h2>
            <button
              onClick={copyDna}
              className="text-[9px] uppercase tracking-[0.25em] text-zinc-600 hover:text-white transition-colors duration-200"
            >
              {copied ? 'Copied' : 'Copy DNA'}
            </button>
          </div>

          {dna.length === 0 ? (
            <p className="text-zinc-600 text-sm">
              Tag a few pieces and your breakdown will appear here.
            </p>
          ) : (
            <div className="space-y-5">
              {dna.map((entry) => (
                <div key={entry.tag} className="flex items-center gap-4">
                  <span className="w-28 shrink-0 text-[10px] uppercase tracking-[0.2em] text-zinc-400">
                    {entry.tag}
                  </span>
                  <span className="relative h-[2px] flex-1 bg-zinc-800 overflow-hidden">
                    <span
                      className="absolute inset-y-0 left-0 bg-white"
                      style={{ width: `${entry.pct}%` }}
                    />
                  </span>
                  <span className="w-10 shrink-0 text-right font-editorial text-base text-white">
                    {entry.pct}%
                  </span>
                </div>
              ))}
            </div>
          )}

          {!isOwnProfile && match === null && (
            <p className="text-zinc-600 text-xs mt-8">
              Add pieces to your own archive to see your taste match with this curator.
            </p>
          )}
        </section>

        <section>
          <h2 className="text-[10px] text-zinc-500 uppercase tracking-[0.4em] mb-6">
            Published issues
          </h2>

          {issues.length === 0 ? (
            <p className="text-zinc-600 text-sm">
              No Gallery issues yet. Collections set to Gallery appear here.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-px bg-zinc-800">
              {issues.map((issue) => (
                <CollectionCard
                  key={issue.id}
                  collection={issue}
                  pinCount={pinsByCollection.get(issue.id) || 0}
                  readOnly
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default ProfilePage
