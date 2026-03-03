"use client"

import dynamic from "next/dynamic"

const LocationPickerMap = dynamic(() => import("@/components/location-picker-map"), {
  ssr: false,
  loading: () => <div className="h-72 w-full rounded-xl bg-slate-100 animate-pulse" />,
})

type LocationPickerProps = {
  latitude: number
  longitude: number
  onChange: (latitude: number, longitude: number) => void
}

export default function LocationPicker(props: LocationPickerProps) {
  return <LocationPickerMap {...props} />
}
