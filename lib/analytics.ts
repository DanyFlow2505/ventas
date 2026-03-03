import { supabase } from "@/lib/supabase"

export type BusinessEventType = "business_view" | "whatsapp_click" | "product_click"

export async function trackBusinessEvent(payload: {
  businessId: string
  eventType: BusinessEventType
  productId?: string
  metadata?: Record<string, unknown>
}) {
  if (!supabase) return

  await supabase.from("business_events").insert({
    business_id: payload.businessId,
    product_id: payload.productId || null,
    event_type: payload.eventType,
    metadata: payload.metadata || null,
  })
}
