"use client"

import dynamic from "next/dynamic"

type BusinessLocation = {
  id: string
  name: string
  latitude: number | null
  longitude: number | null
  whatsapp_number: string
  address?: string | null
}

const MapaComunitario = dynamic(
  () => import("@/components/mapa-comunitario"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[430px] rounded-3xl border border-border/60 bg-secondary/50 animate-pulse" />
    ),
  }
)

export default function MapaComunitarioClient({
  businesses,
}: {
  businesses: BusinessLocation[]
}) {
  return <MapaComunitario businesses={businesses} />
}
