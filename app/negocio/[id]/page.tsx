import { notFound } from "next/navigation"
import { unstable_noStore as noStore } from "next/cache"
import type { Metadata } from "next"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import SafeImage from "@/components/safe-image"
import BusinessDetailActions from "@/components/business-detail-actions"
import { isBusinessOpenNow } from "@/lib/business-status"
import { supabase } from "@/lib/supabase"

type BusinessDetail = {
  id: string
  name: string
  description: string | null
  address: string | null
  visual_reference: string | null
  whatsapp_number: string
  image_url: string | null
  gallery_urls: string[] | null
  manual_status: boolean | null
  categories: { name: string } | { name: string }[] | null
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

async function getBusinessById(id: string) {
  if (!supabase) return null

  const { data, error } = await supabase
    .from("businesses")
    .select(`
      id,
      name,
      description,
      address,
      visual_reference,
      whatsapp_number,
      image_url,
      gallery_urls,
      manual_status,
      categories(name),
      business_hours(day_of_week, open_time, close_time),
      business_catalog_items(id, name, description, price, image_url, is_available)
    `)
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle()

  if (error || !data) return null

  const categoriesValue = Array.isArray(data.categories) ? data.categories[0] || null : data.categories

  return {
    ...data,
    categories: categoriesValue,
    business_hours: data.business_hours || [],
    business_catalog_items: data.business_catalog_items || [],
  } as BusinessDetail
}

export default async function NegocioDetallePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  noStore()
  const { id } = await params
  const business = await getBusinessById(id)

  if (!business) {
    notFound()
  }

  const isOpen = isBusinessOpenNow(business.business_hours, business.manual_status)
  const gallery = [business.image_url, ...(business.gallery_urls || [])].filter(Boolean) as string[]
  const dayLabels = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

  return (
    <main className="modern-page mobile-page max-w-6xl p-4 md:pt-10 space-y-5 section-stack">
      <Card className="glass-panel glow-ring shine-border reveal-in">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-3xl font-black premium-title">{business.name}</CardTitle>
            <Badge className={isOpen ? "bg-green-500 shadow-sm" : "bg-slate-400 shadow-sm"}>
              {isOpen ? "Abierto" : "Cerrado"}
            </Badge>
          </div>
          <p className="section-subtitle">{(business.categories as { name: string } | null)?.name || "General"}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>{business.description || "Sin descripción"}</p>
          <p className="text-sm text-foreground/70">{business.address || "Dirección no disponible"}</p>
          {business.visual_reference && (
            <p className="text-sm text-foreground/70">Referencia: {business.visual_reference}</p>
          )}
          <BusinessDetailActions
            businessId={business.id}
            businessName={business.name}
            whatsapp={business.whatsapp_number}
            items={business.business_catalog_items}
          />
        </CardContent>
      </Card>

      <Card className="reveal-in-delay-1">
        <CardHeader>
          <CardTitle className="title-row">Fotos del negocio</CardTitle>
          <p className="section-subtitle">Conoce el espacio antes de visitarlo</p>
        </CardHeader>
        <CardContent>
          {gallery.length === 0 ? (
            <p className="text-sm text-foreground/70">Este negocio aún no sube fotos.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {gallery.map((url, index) => (
                <div key={`${url}-${index}`} className="h-56 rounded-2xl overflow-hidden border border-border/60 bg-slate-100 shadow-md glass-hover">
                  <SafeImage
                    src={url}
                    alt={`${business.name} ${index + 1}`}
                    className="h-full w-full object-cover"
                    fallbackText="Negocio"
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="reveal-in-delay-1">
        <CardHeader>
          <CardTitle className="title-row">Horarios</CardTitle>
          <p className="section-subtitle">Días y horas de atención</p>
        </CardHeader>
        <CardContent>
          {business.business_hours.length === 0 ? (
            <p className="text-sm text-foreground/70">Sin horarios configurados.</p>
          ) : (
            <div className="space-y-2">
              {business.business_hours
                .sort((left, right) => left.day_of_week - right.day_of_week)
                .map((hour) => (
                  <div key={`${hour.day_of_week}-${hour.open_time}`} className="flex justify-between border border-border/60 rounded-xl px-3 py-2 text-sm bg-secondary/30">
                    <span className="font-medium">{dayLabels[hour.day_of_week]}</span>
                    <span>{hour.open_time.slice(0, 5)} - {hour.close_time.slice(0, 5)}</span>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="reveal-in-delay-2">
        <CardHeader>
          <CardTitle className="title-row">Catálogo completo</CardTitle>
          <p className="section-subtitle">Productos y servicios disponibles</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {business.business_catalog_items.length === 0 ? (
            <p className="text-sm text-foreground/70">Este negocio aún no tiene productos publicados.</p>
          ) : (
            business.business_catalog_items.map((item) => (
              <div key={item.id} className="border border-border/60 rounded-2xl p-4 grid md:grid-cols-[120px_1fr_auto] gap-3 items-center bg-card/70 glass-hover">
                <div className="h-20 rounded-xl overflow-hidden bg-slate-100 border border-border/60">
                  <SafeImage
                    src={item.image_url || business.image_url || "https://via.placeholder.com/200x120?text=Producto"}
                    alt={item.name}
                    className="h-full w-full object-cover"
                    fallbackText="Producto"
                  />
                </div>
                <div>
                  <p className="font-bold">{item.name}</p>
                  <p className="text-sm text-foreground/70">{item.description || "Sin descripción"}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{item.price !== null ? `$${Number(item.price).toFixed(2)}` : "Sin precio"}</p>
                  <Badge variant={item.is_available ? "default" : "outline"} className="mt-2">
                    {item.is_available ? "Disponible" : "No disponible"}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </main>
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const business = await getBusinessById(id)

  if (!business) {
    return {
      title: "Negocio no encontrado | ComunidadApp",
      description: "El negocio que buscas no está disponible.",
    }
  }

  const title = `${business.name} | ComunidadApp`
  const description = business.description || "Negocio local en ComunidadApp"
  const firstImage = business.image_url || business.gallery_urls?.[0] || undefined

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: firstImage ? [firstImage] : undefined,
      type: "website",
    },
  }
}
