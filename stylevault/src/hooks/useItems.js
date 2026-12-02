import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { suggestAesthetic } from '../lib/aesthetics'

const BUCKET = 'inspiration-images'

function extractStoragePath(publicUrl) {
  const marker = `/${BUCKET}/`
  const index = publicUrl.indexOf(marker)
  if (index === -1) return null
  return publicUrl.slice(index + marker.length)
}

export function useItems(collectionId) {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchItems = useCallback(async () => {
    if (!collectionId) return
    setLoading(true)
    const { data, error } = await supabase
      .from('items')
      .select('*')
      .eq('collection_id', collectionId)
      .order('position', { ascending: true })

    if (error) {
      console.error('Error fetching items:', error)
      setLoading(false)
      return
    }

    setItems(data)
    setLoading(false)
  }, [collectionId])

  useEffect(() => {
    fetchItems()
  }, [fetchItems])

  async function uploadImage(blob) {
    const path = `${user.id}/${crypto.randomUUID()}.jpg`
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: 'image/jpeg', upsert: false })

    if (uploadError) throw uploadError

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
    return data.publicUrl
  }

  async function requestAestheticTag(itemId) {
    const { data, error } = await supabase.functions.invoke('tag-aesthetic', {
      body: { itemId },
    })
    if (error) throw error
    return data?.mood ?? null
  }

  async function addItem({ caption, mood, imageBlob, brand, era, shopUrl }) {
    const imageUrl = await uploadImage(imageBlob)
    const minPosition = items.length ? Math.min(...items.map((i) => i.position)) : 0
    const ownerHandle =
      user.user_metadata?.display_name || user.email?.split('@')[0] || null

    const { data, error } = await supabase
      .from('items')
      .insert([{
        collection_id: collectionId,
        user_id: user.id,
        image: imageUrl,
        caption,
        mood,
        brand: brand || null,
        era: era || null,
        shop_url: shopUrl || null,
        owner_handle: ownerHandle,
        position: minPosition - 1,
      }])
      .select()
      .single()

    if (error) throw error

    // the aesthetic decision belongs to the Edge Function; the caption hint is
    // only a fallback for when the function isn't deployed or configured yet.
    let saved = data
    if (!mood) {
      let detected = null
      try {
        detected = await requestAestheticTag(data.id)
      } catch (err) {
        console.error('Error tagging piece with the aesthetic function:', err)
      }

      if (detected) {
        // the function already wrote it, under the caller's policies
        saved = { ...data, mood: detected }
      } else {
        const fallback = suggestAesthetic(caption)
        if (fallback) {
          const { data: updated, error: fallbackError } = await supabase
            .from('items')
            .update({ mood: fallback })
            .eq('id', data.id)
            .select()
            .single()
          if (!fallbackError && updated) saved = updated
        }
      }
    }

    setItems((prev) => [saved, ...prev])
    return saved
  }

  async function updateItem(id, { caption, mood, imageBlob, existingImage, brand, era, shopUrl }) {
    let imageUrl = existingImage

    if (imageBlob) {
      imageUrl = await uploadImage(imageBlob)
      const oldPath = extractStoragePath(existingImage)
      if (oldPath) {
        await supabase.storage.from(BUCKET).remove([oldPath])
      }
    }

    const { data, error } = await supabase
      .from('items')
      .update({
        caption,
        mood,
        image: imageUrl,
        brand: brand || null,
        era: era || null,
        shop_url: shopUrl || null,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    setItems((prev) => prev.map((item) => (item.id === id ? data : item)))
    return data
  }

  async function deleteItem(id) {
    const item = items.find((i) => i.id === id)
    const { error } = await supabase.from('items').delete().eq('id', id)
    if (error) throw error

    if (item) {
      const path = extractStoragePath(item.image)
      if (path) {
        await supabase.storage.from(BUCKET).remove([path])
      }
    }

    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  async function reorderItems(newOrder) {
    setItems(newOrder)

    const updates = newOrder.map((item, index) =>
      supabase.from('items').update({ position: index }).eq('id', item.id),
    )
    const results = await Promise.all(updates)
    const failed = results.find((r) => r.error)
    if (failed) {
      console.error('Error saving item order:', failed.error)
    }
  }

  return {
    items,
    loading,
    addItem,
    updateItem,
    deleteItem,
    reorderItems,
  }
}