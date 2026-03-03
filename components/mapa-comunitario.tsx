"use client"

import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { formatWhatsappUrl } from '@/lib/business-status'

// Arreglo para el icono por defecto de Leaflet que a veces falla en Next.js
const icon = L.icon({
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41]
})

type BusinessLocation = {
    id: string
    name: string
    latitude: number | null
    longitude: number | null
    whatsapp_number: string
    address?: string | null
}

export default function MapaComunitario({ businesses }: { businesses: BusinessLocation[] }) {
    // Centro aproximado de Querétaro (puedes ajustarlo a tu colonia)
    const center: [number, number] = [20.5888, -100.3899]

    return (
        <div className="h-[430px] w-full rounded-3xl overflow-hidden border border-border/60 shadow-2xl glow-ring relative">
            <div className="pointer-events-none absolute top-3 left-3 z-[400] app-chip">Vista local en tiempo real</div>
            <MapContainer center={center} zoom={13} scrollWheelZoom={false} className="h-full w-full">
                <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                />
                {businesses.map((biz) => (
                    biz.latitude && biz.longitude && (
                        <Marker key={biz.id} position={[biz.latitude, biz.longitude]} icon={icon}>
                            <Popup>
                                <div className="p-2 text-center space-y-2 min-w-44">
                                    <h3 className="font-black text-base">{biz.name}</h3>
                                    <p className="text-xs text-muted-foreground">{biz.address || 'Sin dirección registrada'}</p>
                                    <a
                                        href={formatWhatsappUrl(biz.whatsapp_number, biz.name)}
                                        target="_blank"
                                        className="inline-block tap-item bg-[#25D366] text-white px-3 py-1.5 rounded-full text-xs font-semibold shadow-md"
                                    >
                                        Contactar
                                    </a>
                                </div>
                            </Popup>
                        </Marker>
                    )
                ))}
            </MapContainer>
        </div>
    )
}