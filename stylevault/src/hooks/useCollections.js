import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

function mapRow(row) {
  return {
    id: row.id,
    name: row.name,
    cover: row.cover,
    visibility: row.visibility || 'vault',
    curatorNote: row.curator_note || '',
    curatorName: row.curator_name || '',
    itemCount: row.items?.[0]?.count ?? 0,
  }
}

function toRow({ name, cover, visibility, curatorNote }) {
  const row = {}
  if (name !== undefined) row.name = name
  if (cover !== undefined) row.cover = cover
  if (visibility !== undefined) row.visibility = visibility
  if (curatorNote !== undefined) row.curator_note = curatorNote || null
  return row
}

export function useCollections() {
  const { user } = useAuth()
  const [collections, setCollections] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchCollections = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase
      .from('collections')
      .select('*, items(count)')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching collections:', error)
      setLoading(false)
      return
    }

    setCollections(data.map(mapRow))
    setLoading(false)
  }, [user])

  useEffect(() => {
    fetchCollections()
  }, [fetchCollections])

  async function createCollection({ name, cover, visibility = 'vault', curatorNote = '' }) {
    const curatorName =
      user.user_metadata?.display_name || user.email?.split('@')[0] || 'Curator'

    const { data, error } = await supabase
      .from('collections')
      .insert([
        {
          ...toRow({ name, cover, visibility, curatorNote }),
          user_id: user.id,
          curator_name: curatorName,
          published_at: visibility === 'gallery' ? new Date().toISOString() : null,
        },
      ])
      .select('*, items(count)')
      .single()

    if (error) throw error
    setCollections((prev) => [mapRow(data), ...prev])
    return mapRow(data)
  }

  async function updateCollection(id, updates) {
    const row = toRow(updates)
    if (updates.visibility === 'gallery') {
      row.published_at = new Date().toISOString()
    }

    const { data, error } = await supabase
      .from('collections')
      .update(row)
      .eq('id', id)
      .select('*, items(count)')
      .single()

    if (error) throw error
    setCollections((prev) => prev.map((c) => (c.id === id ? mapRow(data) : c)))
    return mapRow(data)
  }

  async function deleteCollection(id) {
    const { error } = await supabase.from('collections').delete().eq('id', id)
    if (error) throw error
    setCollections((prev) => prev.filter((c) => c.id !== id))
  }

  return {
    collections,
    loading,
    createCollection,
    updateCollection,
    deleteCollection,
    refetch: fetchCollections,
  }
}