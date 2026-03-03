"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Search, MapPin, Store, MessageCircle, ChevronRight, Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import MapaComunitarioClient from "@/components/mapa-comunitario-client"
import SafeImage from "@/components/safe-image"
import { formatWhatsappUrl, isBusinessOpenNow, type BusinessHour } from "@/lib/business-status"
import { trackBusinessEvent } from "@/lib/analytics"

type Category = {
  id: string
  name: string
}

type CatalogItem = {
  id: string
  name: string
  description: string | null
  price: number | null
  image_url: string | null
  is_available: boolean
}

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
  business_hours: BusinessHour[]
  business_catalog_items: CatalogItem[]
}

export default function DirectorioClient({
  businesses,
  categories,
  initialQuery,
  initialCategory,
}: {
  businesses: Business[]
  categories: Category[]
  initialQuery: string
  initialCategory: string
}) {
  const [query, setQuery] = useState(initialQuery)
  const [categoryFilter, setCategoryFilter] = useState(initialCategory)
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null)

  function normalize(text: string) {
    return text
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .trim()
  }

  function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const toRad = (value: number) => (value * Math.PI) / 180
    const earthRadius = 6371
    const deltaLat = toRad(lat2 - lat1)
    const deltaLon = toRad(lon2 - lon1)
    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return earthRadius * c
  }

  function detectUserLocation() {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const filteredBusinesses = useMemo(() => {
    function fuzzyScore(text: string, target: string) {
      if (!target) return 1
      const normalizedText = normalize(text)
      const normalizedTarget = normalize(target)

      if (normalizedText.includes(normalizedTarget)) {
        return normalizedTarget.length / Math.max(normalizedText.length, 1) + 1
      }

      let index = 0
      let matches = 0
      for (const char of normalizedText) {
        if (char === normalizedTarget[index]) {
          matches++
          index++
          if (index >= normalizedTarget.length) break
        }
      }

      return matches / Math.max(normalizedTarget.length, 1)
    }

    const normalizedQuery = query.trim().toLowerCase()

    const scored = businesses
      .filter((business) => {
      const byCategory =
        categoryFilter === "all" ||
        business.category_id === categoryFilter

      if (!byCategory) {
        return false
      }

      if (!normalizedQuery) {
        return true
      }

      const catalogText = business.business_catalog_items
        .map((item) => `${item.name} ${item.description || ""}`)
        .join(" ")
        .toLowerCase()

      const searchable = [
        business.name,
        business.description || "",
        business.categories?.name || "",
        business.address || "",
        catalogText,
      ].join(" ")

      return fuzzyScore(searchable, normalizedQuery) > 0.45
    })
      .map((business) => {
        const searchable = [
          business.name,
          business.description || "",
          business.categories?.name || "",
          business.address || "",
          business.business_catalog_items.map((item) => item.name).join(" "),
        ].join(" ")

        const score = fuzzyScore(searchable, normalizedQuery)
        const distance =
          userLocation && business.latitude !== null && business.longitude !== null
            ? distanceKm(userLocation.latitude, userLocation.longitude, business.latitude, business.longitude)
            : null

        return { business, score, distance }
      })
      .sort((left, right) => {
        if (right.score !== left.score) {
          return right.score - left.score
        }

        if (left.distance !== null && right.distance !== null) {
          return left.distance - right.distance
        }

        if (left.distance !== null) return -1
        if (right.distance !== null) return 1
        return 0
      })

    return scored.map((item) => item.business)
  }, [businesses, categoryFilter, query, userLocation])

  const openNowCount = useMemo(
    () => filteredBusinesses.filter((business) => isBusinessOpenNow(business.business_hours, business.manual_status)).length,
    [filteredBusinesses]
  )

  return (
    <main className="app-surface mobile-page section-stack snap-page">
      <section className="pt-8 md:pt-12 snap-section">
        <div className="hero-card text-center space-y-6 reveal-in relative overflow-hidden">
          <div className="pointer-events-none absolute -top-14 -left-8 h-36 w-36 rounded-full bg-primary/15 blur-2xl hero-glow-top" />
          <div className="pointer-events-none absolute -bottom-16 -right-10 h-44 w-44 rounded-full bg-accent/20 blur-2xl hero-glow-bottom" />
          <p className="app-chip mx-auto">
            Hecho para comprar local
          </p>
          <h1 className="hero-title premium-title">
            Encuentra tu próximo lugar favorito
            <span className="block text-foreground">cerca de ti</span>
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Explora negocios de tu zona, revisa si están abiertos y contáctalos en segundos.
          </p>

          <div className="subtle-divider" />

          <div className="relative max-w-3xl mx-auto frosted rounded-3xl p-3 md:p-4">
            <Search className="absolute left-4 top-3.5 h-5 w-5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar tacos, plomero, farmacia..."
              className="pl-12 h-12 text-base md:text-lg rounded-2xl border-border/70 bg-background/80"
            />
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={detectUserLocation}
              className="text-xs rounded-full border border-border px-3 py-1 bg-card hover:bg-secondary transition-colors"
            >
              Usar mi ubicación para ordenar por cercanía
            </button>
          </div>

          <div className="snap-x-carousel max-w-full md:justify-center pt-2">
            <Badge
              variant={categoryFilter === "all" ? "default" : "outline"}
              className="snap-chip tap-item cursor-pointer px-4 py-1.5 text-sm rounded-full"
              onClick={() => setCategoryFilter("all")}
            >
              Todos
            </Badge>
            {categories.map((category) => (
              <Badge
                key={category.id}
                variant={categoryFilter === category.id ? "default" : "outline"}
                className="snap-chip tap-item cursor-pointer px-4 py-1.5 text-sm rounded-full"
                onClick={() => setCategoryFilter(category.id)}
              >
                {category.name}
              </Badge>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            <span className="app-chip"><Store className="h-3.5 w-3.5" />{filteredBusinesses.length} negocios</span>
            <span className="app-chip">{openNowCount} abiertos ahora</span>
            {categoryFilter !== "all" && <span className="app-chip">Filtro activo</span>}
          </div>
        </div>
      </section>

      <section className="mb-8 reveal-in-delay-1 snap-section">
        <div className="sticky-section-header flex items-center gap-2 mb-4">
          <MapPin className="text-primary" />
          <div>
            <h2 className="text-lg font-extrabold premium-title">Mapa de negocios</h2>
            <p className="section-subtitle">Toca un pin para abrir contacto directo.</p>
          </div>
        </div>
        <MapaComunitarioClient businesses={filteredBusinesses} />
      </section>

      <section className="pb-4 reveal-in-delay-2 snap-section">
        <div className="sticky-section-header flex justify-between items-center mb-8">
          <h2 className="text-lg md:text-2xl font-extrabold premium-title">
            {query ? `Resultados para "${query}"` : "Negocios destacados"}
          </h2>
          <span className="text-muted-foreground text-sm rounded-full border border-border/70 px-3 py-1 bg-card/70">
            {filteredBusinesses.length} encontrados
          </span>
        </div>

        {filteredBusinesses.length === 0 ? (
          <div className="text-center py-20 glass-panel rounded-3xl border-2 border-dashed">
            <p className="text-muted-foreground text-lg">No encontramos lo que buscas.</p>
            <p className="section-subtitle mt-2">Prueba con otra palabra o quita el filtro de categoría.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBusinesses.map((business, index) => {
              const isOpen = isBusinessOpenNow(business.business_hours, business.manual_status)
              const catalogPreview = business.business_catalog_items.slice(0, 3)
              const locationLabel = business.address
                ? business.address
                : business.latitude !== null && business.longitude !== null
                  ? `Ubicación en mapa (${business.latitude.toFixed(4)}, ${business.longitude.toFixed(4)})`
                  : "Ubicación pendiente"
              const mapsUrl =
                business.latitude !== null && business.longitude !== null
                  ? `https://www.google.com/maps/search/?api=1&query=${business.latitude},${business.longitude}`
                  : business.address
                    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.address)}`
                    : null

              return (
                <Card
                  key={business.id}
                  className="group overflow-hidden touch-card rounded-3xl reveal-card"
                  style={{ "--animation-delay": `${Math.min(index * 40, 240)}ms` } as React.CSSProperties}
                >
                  <div className="relative h-52 w-full bg-slate-200">
                    <SafeImage
                      src={business.image_url}
                      alt={business.name}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                      fallbackText="Sin imagen"
                    />
                    <div className="absolute top-3 left-3">
                      <Badge className="bg-card/90 text-foreground backdrop-blur-md border border-border/70 shadow-sm rounded-full px-3">
                        {business.categories?.name || "General"}
                      </Badge>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background/90 to-transparent" />
                  </div>

                  <CardHeader className="pb-2 pt-5">
                    <div className="flex justify-between items-start gap-2">
                      <CardTitle className="text-xl font-black">{business.name}</CardTitle>
                      <Badge className={isOpen ? "bg-emerald-500 shadow-sm" : "bg-zinc-500 shadow-sm"}>
                        {isOpen ? "Abierto" : "Cerrado"}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <p className="text-muted-foreground text-sm line-clamp-2">{business.description || "Sin descripción"}</p>

                    {userLocation && business.latitude !== null && business.longitude !== null && (
                      <div className="kpi-chip">
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        <span>
                          A {distanceKm(userLocation.latitude, userLocation.longitude, business.latitude, business.longitude).toFixed(1)} km de ti
                        </span>
                      </div>
                    )}

                    <div className="flex items-center text-muted-foreground text-xs gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      <span className="truncate">{locationLabel}</span>
                    </div>

                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="tap-item inline-flex items-center justify-center gap-2 w-full py-2.5 border border-border rounded-xl font-bold hover:bg-secondary transition-colors"
                      >
                        <MapPin className="h-4 w-4" />
                        Cómo llegar
                      </a>
                    )}

                    <div className="rounded-2xl border border-border/70 p-3 bg-secondary/40 space-y-2 glass-hover">
                      <p className="text-xs font-semibold text-muted-foreground">Productos y servicios</p>
                      {catalogPreview.length === 0 ? (
                        <p className="text-xs text-muted-foreground">Este negocio aún no agrega productos.</p>
                      ) : (
                        <ul className="space-y-1">
                          {catalogPreview.map((item) => (
                            <li key={item.id} className="text-xs text-foreground flex justify-between gap-2">
                              <span className="truncate">{item.name}</span>
                              <span className="font-medium">
                                {item.price !== null ? `$${Number(item.price).toFixed(2)}` : "-"}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <Link
                      href={`/negocio/${business.id}`}
                      onClick={() => {
                        void trackBusinessEvent({
                          businessId: business.id,
                          eventType: "business_view",
                          metadata: { source: "directory_card" },
                        })
                      }}
                      className="tap-item flex items-center justify-center gap-2 w-full py-2.5 border border-border rounded-xl font-bold hover:bg-secondary transition-colors"
                    >
                      Ver negocio completo
                      <ChevronRight className="h-4 w-4" />
                    </Link>

                    <Link
                      href={formatWhatsappUrl(business.whatsapp_number, business.name)}
                      target="_blank"
                      onClick={() => {
                        void trackBusinessEvent({
                          businessId: business.id,
                          eventType: "whatsapp_click",
                          metadata: { source: "directory_card" },
                        })
                      }}
                      className="tap-item flex items-center justify-center gap-2 w-full py-2.5 bg-[#25D366] text-white rounded-xl font-bold transition-all hover:brightness-95 shadow-md"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Pedir por WhatsApp
                    </Link>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}
