import DirectorioClient from '@/components/directorio-client'
import { unstable_noStore as noStore } from 'next/cache'
import { supabase } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

type Business = {
  id: string
  category_id: string | null
  name: string
  description: string | null
  image_url: string | null
  whatsapp_number: string
  address: string | null
  latitude: number | null
  longitude: number | null
  manual_status: boolean | null
  categories: { name: string } | null
  business_hours: { day_of_week: number; open_time: string; close_time: string }[]
  business_catalog_items: {
    id: string
    name: string
    description: string | null
    price: number | null
    image_url: string | null
    is_available: boolean
  }[]
}

async function getBusinesses(search?: string, category?: string) {
  if (!supabase) return []

  let query = supabase
    .from('businesses')
    .select(`
      id,
      name,
      description,
      image_url,
      whatsapp_number,
      address,
      latitude,
      longitude,
      manual_status,
      category_id,
      categories(name),
      business_hours(day_of_week, open_time, close_time),
      business_catalog_items(id, name, description, price, image_url, is_available)
    `)
    .eq('is_active', true)

  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`)
  }

  if (category && category !== 'all') {
    query = query.eq('category_id', category)
  }

  const { data, error } = await query
  if (error) return []

  return (data || []).map((row) => {
    const categoriesValue = Array.isArray(row.categories)
      ? (row.categories[0] ?? null)
      : row.categories

    return {
      ...row,
      categories: categoriesValue,
      business_hours: row.business_hours || [],
      business_catalog_items: row.business_catalog_items || [],
    }
  }) as Business[]
}

async function getCategories() {
  if (!supabase) return []
  const { data } = await supabase.from('categories').select('*').order('name')
  return data || []
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cat?: string }>
}) {
  noStore()
  const params = await searchParams
  const query = params.q || ''
  const catId = params.cat || 'all'

  const [businesses, categories] = await Promise.all([
    getBusinesses(query, catId),
    getCategories()
  ])

  return <DirectorioClient businesses={businesses} categories={categories} initialQuery={query} initialCategory={catId} />
}