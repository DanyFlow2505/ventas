"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"

export default function AuthActions() {
  const router = useRouter()
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    async function loadSession() {
      if (!supabase) return
      const { data } = await supabase.auth.getSession()
      setIsAuthenticated(Boolean(data.session))
    }

    loadSession()

    if (!supabase) return

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(Boolean(session))
    })

    return () => {
      subscription.subscription.unsubscribe()
    }
  }, [])

  async function handleSignOut() {
    if (!supabase) return
    await supabase.auth.signOut()
    setIsAuthenticated(false)
    router.push("/login")
    router.refresh()
  }

  if (!isAuthenticated) {
    return (
      <Link href="/login">
        <Button variant="outline" className="tap-item font-semibold rounded-2xl border-border bg-card hover:bg-secondary">Entrar</Button>
      </Link>
    )
  }

  return (
    <Button variant="outline" className="tap-item font-semibold rounded-2xl border-border bg-card hover:bg-secondary" onClick={handleSignOut}>
      Cerrar sesión
    </Button>
  )
}
