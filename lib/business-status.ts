export type BusinessHour = {
  day_of_week: number
  open_time: string
  close_time: string
}

export function isBusinessOpenNow(
  hours: BusinessHour[] | null | undefined,
  manualStatus: boolean | null | undefined,
  now = new Date()
) {
  if (typeof manualStatus === "boolean") {
    return manualStatus
  }

  if (!hours || hours.length === 0) {
    return false
  }

  const dayOfWeek = now.getDay()
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const todayHours = hours.filter((hour) => hour.day_of_week === dayOfWeek)

  if (todayHours.length === 0) {
    return false
  }

  return todayHours.some((hour) => {
    const [openHour, openMinute] = hour.open_time.split(":").map(Number)
    const [closeHour, closeMinute] = hour.close_time.split(":").map(Number)
    const openMinutes = openHour * 60 + openMinute
    const closeMinutes = closeHour * 60 + closeMinute

    if (Number.isNaN(openMinutes) || Number.isNaN(closeMinutes)) {
      return false
    }

    if (closeMinutes >= openMinutes) {
      return currentMinutes >= openMinutes && currentMinutes <= closeMinutes
    }

    return currentMinutes >= openMinutes || currentMinutes <= closeMinutes
  })
}

export function formatWhatsappUrl(phone: string, businessName: string) {
  const sanitizedPhone = (phone || "").replace(/[^0-9]/g, "")
  const text = encodeURIComponent(`Hola, vi tu negocio ${businessName} en ComunidadApp. ¿Me compartes información?`)
  return `https://wa.me/${sanitizedPhone}?text=${text}`
}
