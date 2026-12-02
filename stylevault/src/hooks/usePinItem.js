import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

export function usePinItem() {
  const { user } = useAuth()
  const [pinning, setPinning] = useState(false)

  const myHandle =
    user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'me'

  async function pinItem(item, collectionId) {
    if (!user) throw new Error('You need to be signed in to pin.')
    setPinning(true)

    try {
      const { data: first } = await supabase
        .from('items')
        .select('position')
        .eq('collection_id', collectionId)
        .order('position', { ascending: true })
        .limit(1)
        .maybeSingle()

      const sourceHandle =
        item.source_handle ||
        item.owner_handle ||
        item.collections?.curator_name ||
        null
      const viaHandle =
        item.owner_handle || item.collections?.curator_name || null

      const { data, error } = await supabase
        .from('items')
        .insert([
          {
            collection_id: collectionId,
            user_id: user.id,
            image: item.image,
            caption: item.caption,
            mood: item.mood,
            brand: item.brand || null,
            era: item.era || null,
            shop_url: item.shop_url || null,
            owner_handle: myHandle,
            source_handle: sourceHandle,
            via_handle: viaHandle && viaHandle !== sourceHandle ? viaHandle : null,
            // Point at the original piece, not the copy, so a curator sees the
            // whole re-pin chain on one counter.
            source_item_id: item.source_item_id || item.id,
            position: (first?.position ?? 0) - 1,
          },
        ])
        .select()
        .single()

      if (error) throw error
      return data
    } finally {
      setPinning(false)
    }
  }

  return { pinItem, pinning }
}
