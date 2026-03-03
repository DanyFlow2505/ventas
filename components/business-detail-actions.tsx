"use client"

import { useEffect } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { trackBusinessEvent } from "@/lib/analytics"
import { formatWhatsappUrl } from "@/lib/business-status"

type CatalogItem = {
  id: string
  name: string
  description: string | null
  price: number | null
  is_available: boolean
}

export default function BusinessDetailActions({
  businessId,
  businessName,
  whatsapp,
  items,
}: {
  businessId: string
  businessName: string
  whatsapp: string
  items: CatalogItem[]
}) {
  useEffect(() => {
    void trackBusinessEvent({
      businessId,
      eventType: "business_view",
      metadata: { source: "detail_page" },
    })
  }, [businessId])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Link
          href={formatWhatsappUrl(whatsapp, businessName)}
          target="_blank"
          onClick={() => {
            void trackBusinessEvent({
              businessId,
              eventType: "whatsapp_click",
              metadata: { source: "detail_page" },
            })
          }}
          className="tap-item inline-flex items-center justify-center px-5 py-2.5 bg-[#25D366] text-white rounded-full font-semibold shadow-md hover:brightness-95 transition-all"
        >
          Contactar por WhatsApp
        </Link>
        <Link
          href="/"
          className="tap-item inline-flex items-center justify-center px-5 py-2.5 border border-border rounded-full font-semibold bg-card hover:bg-secondary transition-colors"
        >
          Volver al directorio
        </Link>
      </div>

      {items.length > 0 && (
        <div className="panel-muted p-4 space-y-2">
          <p className="text-xs font-semibold mb-2 text-muted-foreground">Toca para registrar interés en productos</p>
          <div className="flex flex-wrap gap-2">
            {items.slice(0, 8).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  void trackBusinessEvent({
                    businessId,
                    eventType: "product_click",
                    productId: item.id,
                    metadata: { productName: item.name },
                  })
                }}
                className="text-xs"
              >
                <Badge className="rounded-full tap-item" variant={item.is_available ? "default" : "outline"}>{item.name}</Badge>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
