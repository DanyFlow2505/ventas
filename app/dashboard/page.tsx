"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import SafeImage from "@/components/safe-image"
import { isBusinessOpenNow } from "@/lib/business-status"
import { normalizeWhatsapp, validateCatalogItem } from "@/lib/validators"
import { useToast } from "@/components/ui/toast-provider"

const dayOptions = [
  { value: 0, label: "Domingo" },
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
]

type Business = {
  id: string
  owner_id: string | null
  category_id: string | null
  name: string
  description: string | null
  address: string | null
  visual_reference: string | null
  whatsapp_number: string
  image_url: string | null
  gallery_urls: string[]
  latitude: number | null
  longitude: number | null
  has_delivery: boolean
  manual_status: boolean | null
  is_active: boolean
}

type BusinessHour = {
  id?: string
  business_id: string
  day_of_week: number
  open_time: string
  close_time: string
}

type CatalogItem = {
  id: string
  business_id: string
  name: string
  description: string | null
  price: number | null
  image_url: string | null
  is_available: boolean
}

type Category = {
  id: string
  name: string
}

type BusinessAnalytics = {
  views: number
  whatsappClicks: number
  productClicks: number
}

const emptyItem = {
  name: "",
  description: "",
  price: "",
}

export default function DashboardPage() {
  const router = useRouter()
  const { showToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingHours, setSavingHours] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [creatingItem, setCreatingItem] = useState(false)
  const [catalogImageFile, setCatalogImageFile] = useState<File | null>(null)
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [archivedBusinesses, setArchivedBusinesses] = useState<Business[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [hours, setHours] = useState<BusinessHour[]>([])
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>("")
  const [newItem, setNewItem] = useState(emptyItem)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editingItem, setEditingItem] = useState({
    name: "",
    description: "",
    price: "",
    is_available: true,
  })
  const [analytics, setAnalytics] = useState<BusinessAnalytics>({
    views: 0,
    whatsappClicks: 0,
    productClicks: 0,
  })

  const selectedBusiness = useMemo(
    () => businesses.find((business) => business.id === selectedBusinessId) || null,
    [businesses, selectedBusinessId]
  )

  const parseStorageObjectPath = useCallback((url: string | null | undefined) => {
    if (!url) return null
    const marker = "/storage/v1/object/public/business-media/"
    const index = url.indexOf(marker)
    if (index === -1) return null
    return decodeURIComponent(url.slice(index + marker.length))
  }, [])

  const removeFilesFromStorage = useCallback(
    async (urls: (string | null | undefined)[]) => {
      if (!supabase) return
      const paths = urls
        .map((url) => parseStorageObjectPath(url))
        .filter((path): path is string => Boolean(path))

      if (paths.length === 0) return

      await supabase.storage.from("business-media").remove(paths)
    },
    [parseStorageObjectPath]
  )

  const loadOwnedBusinesses = useCallback(async (userId: string) => {
    if (!supabase) return { active: [], archived: [] }

    const [activeResponse, archivedResponse] = await Promise.all([
      supabase
        .from("businesses")
        .select("*")
        .eq("owner_id", userId)
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("businesses")
        .select("*")
        .eq("owner_id", userId)
        .eq("is_active", false)
        .order("updated_at", { ascending: false }),
    ])

    return {
      active: (activeResponse.data || []) as Business[],
      archived: (archivedResponse.data || []) as Business[],
    }
  }, [])

  const loadDetails = useCallback(async (businessId: string) => {
    if (!supabase) return

    const [hoursResponse, catalogResponse] = await Promise.all([
      supabase
        .from("business_hours")
        .select("id, business_id, day_of_week, open_time, close_time")
        .eq("business_id", businessId)
        .order("day_of_week"),
      supabase
        .from("business_catalog_items")
        .select("id, business_id, name, description, price, image_url, is_available")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false }),
    ])

    if (!hoursResponse.error) {
      setHours((hoursResponse.data || []) as BusinessHour[])
    }

    if (!catalogResponse.error) {
      setCatalog((catalogResponse.data || []) as CatalogItem[])
    }

    const [viewsResponse, whatsappResponse, productResponse] = await Promise.all([
      supabase
        .from("business_events")
        .select("id", { count: "exact", head: true })
        .eq("business_id", businessId)
        .eq("event_type", "business_view"),
      supabase
        .from("business_events")
        .select("id", { count: "exact", head: true })
        .eq("business_id", businessId)
        .eq("event_type", "whatsapp_click"),
      supabase
        .from("business_events")
        .select("id", { count: "exact", head: true })
        .eq("business_id", businessId)
        .eq("event_type", "product_click"),
    ])

    setAnalytics({
      views: viewsResponse.count || 0,
      whatsappClicks: whatsappResponse.count || 0,
      productClicks: productResponse.count || 0,
    })
  }, [])

  useEffect(() => {
    async function bootstrap() {
      if (!supabase) {
        showToast("Supabase no está configurado", "error")
        setLoading(false)
        return
      }

      const { data: sessionData } = await supabase.auth.getSession()
      const userId = sessionData.session?.user?.id

      if (!userId) {
        showToast("Tu sesión expiró. Inicia sesión de nuevo.", "error")
        router.push("/login")
        return
      }

      const [{ active, archived }, categoryResponse] = await Promise.all([
        loadOwnedBusinesses(userId),
        supabase.from("categories").select("id, name").order("name"),
      ])

      setBusinesses(active)
      setArchivedBusinesses(archived)
      setCategories((categoryResponse.data || []) as Category[])

      if (active.length > 0) {
        const firstBusiness = active[0]
        setSelectedBusinessId(firstBusiness.id)
        await loadDetails(firstBusiness.id)
      }

      setLoading(false)
    }

    bootstrap()
  }, [loadDetails, loadOwnedBusinesses, router, showToast])

  async function saveProfile() {
    if (!supabase || !selectedBusiness) return

    setSavingProfile(true)
    const { error } = await supabase
      .from("businesses")
      .update({
        category_id: selectedBusiness.category_id,
        name: selectedBusiness.name,
        description: selectedBusiness.description,
        address: selectedBusiness.address,
        visual_reference: selectedBusiness.visual_reference,
        whatsapp_number: normalizeWhatsapp(selectedBusiness.whatsapp_number),
        image_url: selectedBusiness.image_url,
        latitude: selectedBusiness.latitude,
        longitude: selectedBusiness.longitude,
        has_delivery: selectedBusiness.has_delivery,
        is_active: selectedBusiness.is_active,
        manual_status: selectedBusiness.manual_status,
      })
      .eq("id", selectedBusiness.id)

    setSavingProfile(false)

    if (error) {
      showToast(error.message, "error")
      return
    }

    showToast("Perfil actualizado", "success")
  }

  async function saveHours() {
    if (!supabase || !selectedBusiness) return

    setSavingHours(true)
    const selectedHours = hours.filter((hour) => hour.business_id === selectedBusiness.id)

    const { error: deleteError } = await supabase
      .from("business_hours")
      .delete()
      .eq("business_id", selectedBusiness.id)

    if (deleteError) {
      setSavingHours(false)
      showToast(deleteError.message, "error")
      return
    }

    if (selectedHours.length > 0) {
      const payload = selectedHours.map((hour) => ({
        business_id: selectedBusiness.id,
        day_of_week: hour.day_of_week,
        open_time: hour.open_time,
        close_time: hour.close_time,
      }))

      const { error: insertError } = await supabase.from("business_hours").insert(payload)

      if (insertError) {
        setSavingHours(false)
        showToast(insertError.message, "error")
        return
      }
    }

    setSavingHours(false)
    showToast("Horarios actualizados", "success")
  }

  async function uploadImage(file: File) {
    if (!supabase || !selectedBusiness) return

    setUploading(true)
    const extension = file.name.split(".").pop()
    const path = `${selectedBusiness.id}/${crypto.randomUUID()}.${extension}`

    const { error: uploadError } = await supabase.storage
      .from("business-media")
      .upload(path, file, { upsert: false })

    if (uploadError) {
      setUploading(false)
      showToast(uploadError.message, "error")
      return
    }

    const { data: publicUrlData } = supabase.storage.from("business-media").getPublicUrl(path)
    const url = publicUrlData.publicUrl

    const updatedBusinesses = businesses.map((business) => {
      if (business.id !== selectedBusiness.id) return business
      const nextGallery = [...(business.gallery_urls || []), url]
      return {
        ...business,
        image_url: business.image_url || url,
        gallery_urls: nextGallery,
      }
    })

    setBusinesses(updatedBusinesses)

    const targetBusiness = updatedBusinesses.find((business) => business.id === selectedBusiness.id)

    if (!targetBusiness) {
      setUploading(false)
      return
    }

    const { error: updateError } = await supabase
      .from("businesses")
      .update({
        image_url: targetBusiness.image_url,
        gallery_urls: targetBusiness.gallery_urls,
      })
      .eq("id", targetBusiness.id)

    setUploading(false)

    if (updateError) {
      showToast(updateError.message, "error")
      return
    }

    showToast("Imagen cargada", "success")
  }

  async function addCatalogItem() {
    if (!supabase || !selectedBusiness || !newItem.name) return

    const validationError = validateCatalogItem({
      name: newItem.name,
      price: newItem.price,
    })

    if (validationError) {
      showToast(validationError, "error")
      return
    }

    setCreatingItem(true)

    let catalogImageUrl: string | null = null

    if (catalogImageFile) {
      const extension = catalogImageFile.name.split(".").pop() || "jpg"
      const path = `${selectedBusiness.id}/catalog/${crypto.randomUUID()}.${extension}`

      const { error: uploadError } = await supabase.storage
        .from("business-media")
        .upload(path, catalogImageFile, { upsert: false })

      if (uploadError) {
        setCreatingItem(false)
        showToast(uploadError.message, "error")
        return
      }

      const { data: publicData } = supabase.storage.from("business-media").getPublicUrl(path)
      catalogImageUrl = publicData.publicUrl
    }

    const { error } = await supabase.from("business_catalog_items").insert({
      business_id: selectedBusiness.id,
      name: newItem.name,
      description: newItem.description || null,
      price: newItem.price ? Number(newItem.price) : null,
      image_url: catalogImageUrl,
      is_available: true,
    })

    setCreatingItem(false)

    if (error) {
      showToast(error.message, "error")
      return
    }

    setNewItem(emptyItem)
    setCatalogImageFile(null)
    await loadDetails(selectedBusiness.id)
    showToast("Producto agregado", "success")
  }

  async function toggleCatalogAvailability(item: CatalogItem) {
    if (!supabase) return

    const { error } = await supabase
      .from("business_catalog_items")
      .update({ is_available: !item.is_available })
      .eq("id", item.id)

    if (error) {
      showToast(error.message, "error")
      return
    }

    if (selectedBusiness) {
      await loadDetails(selectedBusiness.id)
      showToast(item.is_available ? "Producto marcado como no disponible" : "Producto marcado como disponible", "success")
    }
  }

  function startEditingItem(item: CatalogItem) {
    setEditingItemId(item.id)
    setEditingItem({
      name: item.name,
      description: item.description || "",
      price: item.price !== null ? String(item.price) : "",
      is_available: item.is_available,
    })
  }

  async function saveEditingItem(itemId: string) {
    if (!supabase) return

    const validationError = validateCatalogItem({
      name: editingItem.name,
      price: editingItem.price,
    })

    if (validationError) {
      showToast(validationError, "error")
      return
    }

    const { error } = await supabase
      .from("business_catalog_items")
      .update({
        name: editingItem.name,
        description: editingItem.description || null,
        price: editingItem.price ? Number(editingItem.price) : null,
        is_available: editingItem.is_available,
      })
      .eq("id", itemId)

    if (error) {
      showToast(error.message, "error")
      return
    }

    setEditingItemId(null)
    if (selectedBusiness) {
      await loadDetails(selectedBusiness.id)
    }
    showToast("Producto actualizado", "success")
  }

  async function deleteCatalogItem(itemId: string) {
    if (!supabase || !selectedBusiness) return

    const confirmed = confirm("¿Seguro que quieres eliminar este producto? Esta acción no se puede deshacer.")
    if (!confirmed) {
      showToast("Eliminación cancelada", "info")
      return
    }

    const item = catalog.find((catalogItem) => catalogItem.id === itemId)
    if (item?.image_url) {
      await removeFilesFromStorage([item.image_url])
    }

    const { error } = await supabase.from("business_catalog_items").delete().eq("id", itemId)

    if (error) {
      showToast(error.message, "error")
      return
    }

    await loadDetails(selectedBusiness.id)
    showToast("Producto eliminado", "success")
  }

  async function deleteBusiness() {
    if (!supabase || !selectedBusiness) return

    const confirmed = confirm("¿Eliminar este negocio completo? También se eliminarán horarios y catálogo.")
    if (!confirmed) {
      showToast("Eliminación cancelada", "info")
      return
    }

    const galleryUrls = selectedBusiness.gallery_urls || []
    const catalogUrls = catalog.map((item) => item.image_url)

    const { error: softDeleteError } = await supabase
      .from("businesses")
      .update({ is_active: false })
      .eq("id", selectedBusiness.id)

    if (softDeleteError) {
      showToast(softDeleteError.message, "error")
      return
    }

    const { error } = await supabase.from("businesses").delete().eq("id", selectedBusiness.id)

    if (error) {
      console.warn("No se pudo borrar físicamente el negocio; se mantendrá archivado (is_active=false).", error.message)
    }

    await removeFilesFromStorage([selectedBusiness.image_url, ...galleryUrls, ...catalogUrls])

    const remaining = businesses.filter((business) => business.id !== selectedBusiness.id)
    const archivedTarget = { ...selectedBusiness, is_active: false }
    setBusinesses(remaining)
    setArchivedBusinesses((previous) => [archivedTarget, ...previous.filter((business) => business.id !== archivedTarget.id)])
    setHours([])
    setCatalog([])
    setSelectedBusinessId(remaining[0]?.id || "")

    if (remaining[0]) {
      await loadDetails(remaining[0].id)
    }

    showToast(error ? "Negocio archivado (no se pudo borrar definitivamente)" : "Negocio eliminado", error ? "info" : "success")
    router.refresh()
  }

  async function restoreBusiness(businessId: string) {
    if (!supabase) return

    const { error } = await supabase
      .from("businesses")
      .update({ is_active: true })
      .eq("id", businessId)

    if (error) {
      showToast(error.message, "error")
      return
    }

    const restored = archivedBusinesses.find((business) => business.id === businessId)
    if (!restored) return

    setArchivedBusinesses((previous) => previous.filter((business) => business.id !== businessId))
    setBusinesses((previous) => [{ ...restored, is_active: true }, ...previous])
    showToast("Negocio restaurado", "success")
  }

  async function permanentlyDeleteArchivedBusiness(businessId: string) {
    if (!supabase) return

    const confirmed = confirm("¿Eliminar definitivamente este negocio archivado?")
    if (!confirmed) {
      showToast("Eliminación cancelada", "info")
      return
    }

    const archived = archivedBusinesses.find((business) => business.id === businessId)
    if (!archived) return

    const { data: archivedCatalog } = await supabase
      .from("business_catalog_items")
      .select("image_url")
      .eq("business_id", businessId)

    await removeFilesFromStorage([
      archived.image_url,
      ...(archived.gallery_urls || []),
      ...((archivedCatalog || []).map((item) => item.image_url) as (string | null)[]),
    ])

    const { error } = await supabase.from("businesses").delete().eq("id", businessId)

    if (error) {
      showToast(error.message, "error")
      return
    }

    setArchivedBusinesses((previous) => previous.filter((business) => business.id !== businessId))
    showToast("Negocio eliminado definitivamente", "success")
  }

  function patchBusiness(value: Partial<Business>) {
    if (!selectedBusiness) return
    setBusinesses((previous) =>
      previous.map((business) =>
        business.id === selectedBusiness.id
          ? {
              ...business,
              ...value,
            }
          : business
      )
    )
  }

  function patchHour(dayOfWeek: number, key: "open_time" | "close_time", value: string) {
    if (!selectedBusiness) return

    const index = hours.findIndex(
      (hour) => hour.business_id === selectedBusiness.id && hour.day_of_week === dayOfWeek
    )

    if (index === -1) {
      setHours((previous) => [
        ...previous,
        {
          business_id: selectedBusiness.id,
          day_of_week: dayOfWeek,
          open_time: key === "open_time" ? value : "09:00",
          close_time: key === "close_time" ? value : "18:00",
        },
      ])
      return
    }

    setHours((previous) =>
      previous.map((hour) =>
        hour.business_id === selectedBusiness.id && hour.day_of_week === dayOfWeek
          ? {
              ...hour,
              [key]: value,
            }
          : hour
      )
    )
  }

  function toggleDay(dayOfWeek: number, enabled: boolean) {
    if (!selectedBusiness) return

    if (!enabled) {
      setHours((previous) =>
        previous.filter(
          (hour) => !(hour.business_id === selectedBusiness.id && hour.day_of_week === dayOfWeek)
        )
      )
      return
    }

    const alreadyExists = hours.some(
      (hour) => hour.business_id === selectedBusiness.id && hour.day_of_week === dayOfWeek
    )

    if (!alreadyExists) {
      setHours((previous) => [
        ...previous,
        {
          business_id: selectedBusiness.id,
          day_of_week: dayOfWeek,
          open_time: "09:00",
          close_time: "18:00",
        },
      ])
    }
  }

  if (loading) {
    return <main className="modern-page max-w-5xl mx-auto p-6">Cargando tus negocios...</main>
  }

  if (!selectedBusiness) {
    return (
      <main className="modern-page mobile-page max-w-2xl p-4 md:pt-10 space-y-4">
        <Card className="glass-panel reveal-in">
          <CardHeader>
            <CardTitle className="premium-title">Mis negocios</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p>Aún no tienes negocios activos registrados.</p>
            <Button className="tap-item" onClick={() => router.push("/registro")}>Registrar un negocio</Button>
          </CardContent>
        </Card>

        {archivedBusinesses.length > 0 && (
          <Card className="reveal-in-delay-1">
            <CardHeader>
              <CardTitle className="title-row">Negocios archivados</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {archivedBusinesses.map((business) => (
                <div key={business.id} className="list-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{business.name}</p>
                    <p className="section-subtitle">Archivado</p>
                  </div>
                  <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                    <Button className="tap-item w-full sm:w-auto" variant="outline" onClick={() => restoreBusiness(business.id)}>
                      Restaurar
                    </Button>
                    <Button className="tap-item w-full sm:w-auto" variant="destructive" onClick={() => permanentlyDeleteArchivedBusiness(business.id)}>
                      Borrar definitivo
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </main>
    )
  }

  const currentHours = hours.filter((hour) => hour.business_id === selectedBusiness.id)
  const isOpen = isBusinessOpenNow(currentHours, selectedBusiness.manual_status)

  return (
    <main className="modern-page mobile-page max-w-5xl p-4 md:pt-10 space-y-5 section-stack">
      <Card className="glass-panel glow-ring shine-border reveal-in">
        <CardHeader>
          <CardTitle className="premium-title">Administrar negocio</CardTitle>
          <p className="section-subtitle">Actualiza datos, horarios y catálogo en un solo lugar.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Selecciona negocio</Label>
              <select
                title="Selecciona negocio"
                aria-label="Selecciona negocio"
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={selectedBusinessId}
                onChange={async (event) => {
                  setSelectedBusinessId(event.target.value)
                  await loadDetails(event.target.value)
                }}
              >
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label>Estatus actual</Label>
              <div className="h-10 rounded-md border px-3 flex items-center justify-between">
                <Badge className={isOpen ? "bg-green-500" : "bg-slate-400"}>
                  {isOpen ? "Abierto" : "Cerrado"}
                </Badge>
                <select
                  title="Modo de disponibilidad"
                  aria-label="Modo de disponibilidad"
                  className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                  value={selectedBusiness.manual_status === null ? "auto" : selectedBusiness.manual_status ? "open" : "closed"}
                  onChange={(event) => {
                    const mode = event.target.value
                    if (mode === "auto") {
                      patchBusiness({ manual_status: null })
                      return
                    }
                    patchBusiness({ manual_status: mode === "open" })
                  }}
                >
                  <option value="auto">Automático</option>
                  <option value="open">Forzar abierto</option>
                  <option value="closed">Forzar cerrado</option>
                </select>
              </div>
              <p className="text-xs text-foreground/65">Automático usa horario; también puedes forzar abierto/cerrado en tiempo real.</p>
            </div>
          </div>

          <p className="text-xs text-foreground/65">Estas métricas se actualizan con las interacciones de tus clientes en el directorio.</p>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="panel-muted p-3 glass-hover">
              <p className="text-xs text-foreground/65">Vistas de negocio</p>
              <p className="text-2xl font-bold">{analytics.views}</p>
            </div>
            <div className="panel-muted p-3 glass-hover">
              <p className="text-xs text-foreground/65">Clics a WhatsApp</p>
              <p className="text-2xl font-bold">{analytics.whatsappClicks}</p>
            </div>
            <div className="panel-muted p-3 glass-hover">
              <p className="text-xs text-foreground/65">Interacciones de productos</p>
              <p className="text-2xl font-bold">{analytics.productClicks}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="reveal-in-delay-1">
        <CardHeader>
          <CardTitle className="title-row">Identidad y Ubicación</CardTitle>
          <p className="section-subtitle">Información principal que verán tus clientes</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Categoría</Label>
            <select
              title="Categoría de negocio"
              aria-label="Categoría de negocio"
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              value={selectedBusiness.category_id || ""}
              onChange={(event) => patchBusiness({ category_id: event.target.value || null })}
            >
              <option value="">Sin categoría</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Nombre</Label>
            <Input value={selectedBusiness.name} onChange={(event) => patchBusiness({ name: event.target.value })} />
          </div>

          <div className="space-y-2">
            <Label>Descripción</Label>
            <Textarea
              value={selectedBusiness.description || ""}
              onChange={(event) => patchBusiness({ description: event.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Dirección física</Label>
            <Input
              value={selectedBusiness.address || ""}
              onChange={(event) => patchBusiness({ address: event.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Referencia visual</Label>
            <Input
              value={selectedBusiness.visual_reference || ""}
              onChange={(event) => patchBusiness({ visual_reference: event.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>WhatsApp</Label>
            <Input
              value={selectedBusiness.whatsapp_number}
              onChange={(event) => patchBusiness({ whatsapp_number: event.target.value })}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Latitud</Label>
              <Input
                type="number"
                step="any"
                value={selectedBusiness.latitude ?? ""}
                onChange={(event) =>
                  patchBusiness({ latitude: event.target.value ? Number(event.target.value) : null })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Longitud</Label>
              <Input
                type="number"
                step="any"
                value={selectedBusiness.longitude ?? ""}
                onChange={(event) =>
                  patchBusiness({ longitude: event.target.value ? Number(event.target.value) : null })
                }
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="active"
              title="Negocio activo en directorio"
              aria-label="Negocio activo en directorio"
              checked={selectedBusiness.is_active}
              onChange={(event) => patchBusiness({ is_active: event.target.checked })}
            />
            <Label htmlFor="active">Negocio activo en el directorio</Label>
          </div>

          <Button className="tap-item" onClick={saveProfile} disabled={savingProfile}>
            {savingProfile ? "Guardando..." : "Guardar cambios"}
          </Button>
          <Button className="tap-item" variant="destructive" onClick={deleteBusiness}>
            Archivar o eliminar negocio
          </Button>
        </CardContent>
      </Card>

      <Card className="reveal-in-delay-1">
        <CardHeader>
          <CardTitle className="title-row">Gestión de disponibilidad</CardTitle>
          <p className="section-subtitle">Activa solo los días en los que realmente atiendes</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {dayOptions.map((day) => {
            const dayHour = currentHours.find((hour) => hour.day_of_week === day.value)
            const enabled = Boolean(dayHour)

            return (
              <div key={day.value} className="list-card grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] items-start md:items-center gap-3">
                <label className="text-sm flex items-center gap-2">
                  <input
                    type="checkbox"
                    title={`Activar ${day.label}`}
                    aria-label={`Activar ${day.label}`}
                    checked={enabled}
                    onChange={(event) => toggleDay(day.value, event.target.checked)}
                  />
                  {day.label}
                </label>
                <Input
                  type="time"
                  className="w-full md:w-auto"
                  value={dayHour?.open_time?.slice(0, 5) || "09:00"}
                  disabled={!enabled}
                  onChange={(event) => patchHour(day.value, "open_time", event.target.value)}
                />
                <Input
                  type="time"
                  className="w-full md:w-auto"
                  value={dayHour?.close_time?.slice(0, 5) || "18:00"}
                  disabled={!enabled}
                  onChange={(event) => patchHour(day.value, "close_time", event.target.value)}
                />
                <span className="text-xs text-slate-500 md:text-right">{enabled ? "Activo" : "Inactivo"}</span>
              </div>
            )
          })}

          <Button className="tap-item" onClick={saveHours} disabled={savingHours}>
            {savingHours ? "Guardando horario..." : "Guardar disponibilidad"}
          </Button>
        </CardContent>
      </Card>

      <Card className="reveal-in-delay-2">
        <CardHeader>
          <CardTitle className="title-row">Galería de imágenes</CardTitle>
          <p className="section-subtitle">Las fotos ayudan a generar confianza y más mensajes</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Subir imagen</Label>
            <Input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) {
                  void uploadImage(file)
                }
              }}
            />
            <p className="text-xs text-slate-500">Las imágenes se almacenan en tu bucket business-media.</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(selectedBusiness.gallery_urls || []).map((url) => (
              <div key={url} className="w-full h-24 rounded-md border overflow-hidden bg-slate-100">
                <SafeImage src={url} alt="Galería" className="h-full w-full object-cover" fallbackText="Imagen" />
              </div>
            ))}
          </div>

          {uploading && <p className="text-sm">Cargando imagen...</p>}
        </CardContent>
      </Card>

      <Card className="reveal-in-delay-2">
        <CardHeader>
          <CardTitle className="title-row">Gestión de catálogo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-3">
            <Input
              placeholder="Nombre del producto o servicio"
              value={newItem.name}
              onChange={(event) => setNewItem((previous) => ({ ...previous, name: event.target.value }))}
            />
            <Input
              placeholder="Precio (opcional)"
              type="number"
              step="0.01"
              value={newItem.price}
              onChange={(event) => setNewItem((previous) => ({ ...previous, price: event.target.value }))}
            />
            <Textarea
              placeholder="Descripción"
              value={newItem.description}
              onChange={(event) => setNewItem((previous) => ({ ...previous, description: event.target.value }))}
            />
            <Input
              type="file"
              accept="image/*"
              onChange={(event) => setCatalogImageFile(event.target.files?.[0] || null)}
            />
          </div>

          <Button className="tap-item" onClick={addCatalogItem} disabled={creatingItem || !newItem.name}>
            {creatingItem ? "Agregando..." : "Agregar al catálogo"}
          </Button>

          <div className="space-y-2">
            {catalog.map((item) => (
              <div key={item.id} className="list-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 w-full">
                  <div className="w-16 h-16 rounded-md overflow-hidden border bg-slate-100 shrink-0">
                    <SafeImage src={item.image_url} alt={item.name} className="h-full w-full object-cover" fallbackText="Producto" />
                  </div>
                  <div className="min-w-0 w-full">
                  {editingItemId === item.id ? (
                    <div className="space-y-2">
                      <Input
                        value={editingItem.name}
                        onChange={(event) => setEditingItem((previous) => ({ ...previous, name: event.target.value }))}
                        placeholder="Nombre"
                      />
                      <Input
                        value={editingItem.price}
                        type="number"
                        step="0.01"
                        onChange={(event) => setEditingItem((previous) => ({ ...previous, price: event.target.value }))}
                        placeholder="Precio"
                      />
                      <Textarea
                        value={editingItem.description}
                        onChange={(event) => setEditingItem((previous) => ({ ...previous, description: event.target.value }))}
                        placeholder="Descripción"
                      />
                      <label className="text-xs flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={editingItem.is_available}
                          onChange={(event) =>
                            setEditingItem((previous) => ({ ...previous, is_available: event.target.checked }))
                          }
                        />
                        Disponible
                      </label>
                    </div>
                  ) : (
                    <>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.description || "Sin descripción"}</p>
                      <p className="text-xs">{item.price !== null ? `$${Number(item.price).toFixed(2)}` : "Sin precio"}</p>
                    </>
                  )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                  {editingItemId === item.id ? (
                    <>
                      <Button className="tap-item w-full sm:w-auto" variant="outline" onClick={() => setEditingItemId(null)}>
                        Cancelar
                      </Button>
                      <Button className="tap-item w-full sm:w-auto" onClick={() => saveEditingItem(item.id)}>
                        Guardar
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button className="tap-item w-full sm:w-auto" variant="outline" onClick={() => toggleCatalogAvailability(item)}>
                        {item.is_available ? "Marcar agotado" : "Marcar disponible"}
                      </Button>
                      <Button className="tap-item w-full sm:w-auto" variant="outline" onClick={() => startEditingItem(item)}>
                        Editar
                      </Button>
                      <Button className="tap-item w-full sm:w-auto" variant="destructive" onClick={() => deleteCatalogItem(item.id)}>
                        Eliminar
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {archivedBusinesses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Negocios archivados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-slate-500">Puedes restaurar un negocio archivado o eliminarlo definitivamente.</p>
            {archivedBusinesses.map((business) => (
              <div key={business.id} className="list-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{business.name}</p>
                  <p className="section-subtitle">Archivado</p>
                </div>
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                  <Button className="tap-item w-full sm:w-auto" variant="outline" onClick={() => restoreBusiness(business.id)}>
                    Restaurar
                  </Button>
                  <Button className="tap-item w-full sm:w-auto" variant="destructive" onClick={() => permanentlyDeleteArchivedBusiness(business.id)}>
                    Borrar definitivo
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </main>
  )
}
