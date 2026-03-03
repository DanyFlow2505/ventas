"use client"

import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { useEffect } from "react"
import { useMap } from "react-leaflet"

const icon = L.icon({
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
})

type PickerMapProps = {
  latitude: number
  longitude: number
  onChange: (latitude: number, longitude: number) => void
}

function MapClickHandler({ onChange }: { onChange: PickerMapProps["onChange"] }) {
  useMapEvents({
    click(event) {
      onChange(event.latlng.lat, event.latlng.lng)
    },
  })

  return null
}

function RecenterMap({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap()

  useEffect(() => {
    map.setView([latitude, longitude], map.getZoom())
  }, [latitude, longitude, map])

  return null
}

export default function LocationPickerMap({ latitude, longitude, onChange }: PickerMapProps) {
  return (
    <div className="h-72 w-full rounded-xl overflow-hidden border bg-slate-100">
      <MapContainer center={[latitude, longitude]} zoom={15} className="h-full w-full">
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <RecenterMap latitude={latitude} longitude={longitude} />
        <MapClickHandler onChange={onChange} />
        <Marker position={[latitude, longitude]} icon={icon} />
      </MapContainer>
    </div>
  )
}
