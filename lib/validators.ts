export function normalizeWhatsapp(input: string) {
  return (input || "").replace(/[^0-9]/g, "")
}

export function validateBusinessRegistration(payload: {
  name: string
  description: string
  whatsapp: string
  latitude: number
  longitude: number
}) {
  if (!payload.name || payload.name.trim().length < 3) {
    return "El nombre del negocio debe tener al menos 3 caracteres."
  }

  if (!payload.description || payload.description.trim().length < 10) {
    return "La descripción debe tener al menos 10 caracteres."
  }

  const phone = normalizeWhatsapp(payload.whatsapp)
  if (phone.length < 10 || phone.length > 15) {
    return "El número de WhatsApp debe tener entre 10 y 15 dígitos."
  }

  if (Number.isNaN(payload.latitude) || payload.latitude < -90 || payload.latitude > 90) {
    return "La latitud es inválida."
  }

  if (Number.isNaN(payload.longitude) || payload.longitude < -180 || payload.longitude > 180) {
    return "La longitud es inválida."
  }

  return null
}

export function validateCatalogItem(payload: { name: string; price?: string }) {
  if (!payload.name || payload.name.trim().length < 2) {
    return "El nombre del producto debe tener al menos 2 caracteres."
  }

  if (payload.price && Number(payload.price) < 0) {
    return "El precio no puede ser negativo."
  }

  return null
}
