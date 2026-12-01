import { useState } from 'react'

function PinToArchiveModal({ item, collections, onClose, onPin }) {
  const [selectedId, setSelectedId] = useState(collections[0]?.id ?? null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handlePin() {
    if (!selectedId) return
    setSaving(true)
    setError('')
    try {
      await onPin(item, selectedId)
      onClose()
    } catch (err) {
      console.error('Error pinning piece:', err)
      setError('Could not pin this piece. Please try again.')
      setSaving(false)
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40" onClick={onClose} />

      <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
        <div className="bg-[#111111] border border-zinc-800 w-full max-w-md max-h-[calc(100dvh-3rem)] overflow-y-auto">
          <div className="flex items-start justify-between gap-4 px-5 sm:px-8 py-5 sm:py-6 border-b border-zinc-800">
            <div>
              <p className="text-[10px] text-zinc-600 uppercase tracking-[0.3em] mb-1">
                Pin to my archive
              </p>
              <h2 className="font-editorial text-2xl text-white italic">Choose a collection</h2>
            </div>
            <button
              onClick={onClose}
              className="text-zinc-600 hover:text-white transition-colors duration-200 text-xl"
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div className="px-5 sm:px-8 py-6 space-y-2">
            {collections.length === 0 ? (
              <p className="text-zinc-500 text-sm">
                You don't have a collection yet. Create one in your archive first.
              </p>
            ) : (
              collections.map((collection) => (
                <button
                  key={collection.id}
                  onClick={() => setSelectedId(collection.id)}
                  className={`flex w-full items-center justify-between gap-4 border px-4 py-3 text-left transition-colors duration-200 ${
                    selectedId === collection.id
                      ? 'border-white bg-white/10'
                      : 'border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  <span className="text-sm text-white font-light truncate">{collection.name}</span>
                  <span className="text-[9px] uppercase tracking-[0.25em] text-zinc-500">
                    {collection.visibility}
                  </span>
                </button>
              ))
            )}
          </div>

          {error && (
            <p className="px-5 sm:px-8 text-red-400 text-xs tracking-wide pb-2">{error}</p>
          )}

          <div className="px-5 sm:px-8 py-5 sm:py-6 border-t border-zinc-800 flex items-center justify-between">
            <button
              onClick={onClose}
              className="text-[11px] uppercase tracking-widest text-zinc-600 hover:text-white transition-colors duration-200"
            >
              Cancel
            </button>
            <button
              onClick={handlePin}
              disabled={!selectedId || saving}
              className={`text-[11px] uppercase tracking-[0.2em] px-6 py-2.5 transition-all duration-300 ${
                selectedId && !saving
                  ? 'bg-white text-black hover:bg-zinc-200'
                  : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
              }`}
            >
              {saving ? 'Pinning…' : 'Pin'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

export default PinToArchiveModal
