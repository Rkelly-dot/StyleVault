import { VISIBILITY_LABELS } from '../../lib/aesthetics'

const STYLES = {
  vault: 'border-zinc-700 text-zinc-400',
  shared: 'border-zinc-500 text-zinc-200',
  gallery: 'border-white text-white bg-white/10',
}

function VisibilityBadge({ visibility = 'vault', className = '' }) {
  const key = VISIBILITY_LABELS[visibility] ? visibility : 'vault'

  return (
    <span
      className={`inline-flex items-center border px-2 py-1 text-[9px] uppercase tracking-[0.25em] ${STYLES[key]} ${className}`}
    >
      {VISIBILITY_LABELS[key]}
    </span>
  )
}

export default VisibilityBadge
