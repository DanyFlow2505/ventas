"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast-provider"
import { BadgeCheck, ShieldCheck } from "lucide-react"

export default function LoginPage() {
  const router = useRouter()
  const { showToast } = useToast()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    async function checkSession() {
      if (!supabase) return
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        router.push("/dashboard")
      }
    }

    checkSession()
  }, [router])

  function getAuthHint(message: string) {
    const lower = message.toLowerCase()

    if (lower.includes("email") && lower.includes("disabled")) {
      return "Activa Email provider en Supabase: Authentication > Providers > Email."
    }

    if (lower.includes("invalid login credentials")) {
      return "Revisa correo/contraseña o crea la cuenta primero."
    }

    if (lower.includes("anonymous") && lower.includes("disabled")) {
      return "Activa Anonymous provider en Supabase: Authentication > Providers > Anonymous."
    }

    if (lower.includes("rate limit")) {
      return "Supabase limitó temporalmente los correos. Espera unos minutos y vuelve a intentar."
    }

    return ""
  }

  async function signIn() {
    if (!supabase) {
      showToast("Supabase no está configurado", "error")
      return
    }

    if (password.length < 8) {
      showToast("La contraseña debe tener al menos 8 caracteres.", "error")
      return
    }

    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)

    if (error) {
      const hint = getAuthHint(error.message)
      showToast(hint ? `${error.message} ${hint}` : error.message, "error")
      return
    }

    showToast("Sesión iniciada correctamente.", "success")

    router.push("/dashboard")
    router.refresh()
  }

  async function signUp() {
    if (!supabase) {
      showToast("Supabase no está configurado", "error")
      return
    }

    if (password.length < 8) {
      showToast("La contraseña debe tener al menos 8 caracteres.", "error")
      return
    }

    setLoading(true)
    const { error } = await supabase.auth.signUp({ email, password })
    setLoading(false)

    if (error) {
      const hint = getAuthHint(error.message)
      showToast(hint ? `${error.message} ${hint}` : error.message, "error")
      return
    }

    showToast("Cuenta creada. Revisa tu correo para confirmar antes de iniciar sesión.", "success")
  }

  return (
    <main className="modern-page mobile-page max-w-md p-4 md:pt-10">
      <Card className="glass-panel glow-ring shine-border reveal-in">
        <CardHeader>
          <CardTitle className="text-3xl text-center font-black premium-title">Bienvenido</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap justify-center gap-2">
            <span className="app-chip"><ShieldCheck className="h-3.5 w-3.5" />Ingreso seguro</span>
            <span className="app-chip"><BadgeCheck className="h-3.5 w-3.5" />Cuenta en 1 minuto</span>
          </div>
          <p className="text-sm text-foreground/85">
            Flujo recomendado: 1) crea tu cuenta, 2) inicia sesión, 3) registra tu negocio, 4) gestiona todo desde el panel.
          </p>
          <p className="text-xs text-foreground/65">
            Si no puedes crear la cuenta, revisa la confirmación por correo y los límites de Auth en Supabase (Rate Limits).
          </p>
          <div className="field-group space-y-2">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              type="email"
              placeholder="dueno@negocio.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="field-group space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-2">
            <Button className="rounded-xl shadow-md tap-item" onClick={signIn} disabled={loading || !email || !password}>
              {loading ? "Entrando..." : "Iniciar sesión"}
            </Button>
            <Button className="rounded-xl tap-item" variant="outline" onClick={signUp} disabled={loading || !email || !password}>
              Crear cuenta con correo
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
