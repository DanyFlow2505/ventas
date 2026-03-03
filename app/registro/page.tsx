"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import LocationPicker from "@/components/location-picker"
import { normalizeWhatsapp, validateBusinessRegistration } from "@/lib/validators"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast-provider"

export default function RegistroPage() {
    const router = useRouter()
    const { showToast } = useToast()
    const [loading, setLoading] = useState(false)
    const [locating, setLocating] = useState(false)
    const [checkingSession, setCheckingSession] = useState(true)
    const [hasSession, setHasSession] = useState(false)
    const [imageFile, setImageFile] = useState<File | null>(null)
    const [latitude, setLatitude] = useState(20.5888)
    const [longitude, setLongitude] = useState(-100.3899)
    const [categories, setCategories] = useState<{ id: string; name: string }[]>([])

    useEffect(() => {
        async function bootstrap() {
            if (!supabase) {
                setCheckingSession(false)
                return
            }

            const { data: sessionData } = await supabase.auth.getSession()
            const isAuthenticated = Boolean(sessionData.session?.user?.id)
            setHasSession(isAuthenticated)

            if (!isAuthenticated) {
                setCheckingSession(false)
                return
            }

            const { data } = await supabase.from("categories").select("id, name").order("name")
            setCategories(data || [])
            setCheckingSession(false)
        }

        bootstrap()
    }, [])

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()
        setLoading(true)

        const formData = new FormData(e.currentTarget)

        if (!supabase) {
            showToast("Error: Supabase client not initialized", "error")
            setLoading(false)
            return
        }

        const validationError = validateBusinessRegistration({
            name: String(formData.get('name') || ''),
            description: String(formData.get('description') || ''),
            whatsapp: String(formData.get('whatsapp') || ''),
            latitude,
            longitude,
        })

        if (validationError) {
            setLoading(false)
            showToast(validationError, "error")
            return
        }

        const { data: sessionData } = await supabase.auth.getSession()
        const ownerId = sessionData.session?.user?.id || null
        if (!ownerId) {
            setLoading(false)
            showToast("Debes iniciar sesión con tu cuenta antes de registrar un negocio.", "error")
            router.push('/login')
            return
        }

        let uploadedImageUrl: string | null = null

        if (imageFile) {
            const extension = imageFile.name.split('.').pop() || 'jpg'
            const path = `businesses/${ownerId}/${crypto.randomUUID()}.${extension}`

            const { error: uploadError } = await supabase.storage
                .from('business-media')
                .upload(path, imageFile, { upsert: false })

            if (uploadError) {
                setLoading(false)
                showToast('No se pudo subir la imagen: ' + uploadError.message, "error")
                return
            }

            const { data: publicData } = supabase.storage.from('business-media').getPublicUrl(path)
            uploadedImageUrl = publicData.publicUrl
        }

        const address = (formData.get('address') as string)?.trim() || null

        const { data, error } = await supabase.from('businesses').insert({
            owner_id: ownerId,
            category_id: formData.get('category_id') || null,
            name: formData.get('name'),
            description: formData.get('description'),
            address,
            visual_reference: formData.get('visual_reference'),
            whatsapp_number: normalizeWhatsapp(String(formData.get('whatsapp') || '')),
            image_url: uploadedImageUrl,
            has_delivery: formData.get('delivery') === 'on',
            latitude,
            longitude,
            is_active: true,
        }).select('id').single()

        if (!error && data?.id) {
            const hoursPayload = [1, 2, 3, 4, 5].map((day) => ({
                business_id: data.id,
                day_of_week: day,
                open_time: '09:00',
                close_time: '18:00',
            }))

            const { error: hoursError } = await supabase.from('business_hours').insert(hoursPayload)

            if (hoursError) {
                await supabase.from('businesses').delete().eq('id', data.id)
                setLoading(false)
                showToast('No se pudo crear el horario inicial del negocio: ' + hoursError.message, "error")
                return
            }
        }

        if (error) {
            if (error.code === '42501') {
                showToast("Error de permisos (RLS). Verifica policy INSERT para authenticated en businesses.", "error")
            } else {
                showToast("Error al registrar: " + error.message, "error")
            }
        } else {
            showToast("¡Negocio registrado con éxito!", "success")
            router.push('/dashboard')
            router.refresh()
        }
        setLoading(false)
    }

    function useCurrentLocation() {
        if (!navigator.geolocation) {
            showToast('Tu navegador no soporta geolocalización.', "error")
            return
        }

        setLocating(true)
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLatitude(position.coords.latitude)
                setLongitude(position.coords.longitude)
                setLocating(false)
            },
            () => {
                setLocating(false)
                showToast('No se pudo obtener tu ubicación actual. Revisa permisos del navegador.', "error")
            },
            { enableHighAccuracy: true, timeout: 10000 }
        )
    }

    return (
        <main className="modern-page mobile-page max-w-3xl p-4 md:pt-10">
            {checkingSession ? (
                <Card className="glass-panel">
                    <CardContent className="py-10 text-center text-muted-foreground">Verificando sesión...</CardContent>
                </Card>
            ) : !hasSession ? (
                <Card className="glass-panel">
                    <CardHeader>
                        <CardTitle className="text-3xl text-center font-black">Necesitas iniciar sesión</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-center">
                        <p className="text-muted-foreground">Para registrar tu negocio, primero inicia sesión con tu cuenta.</p>
                        <Button onClick={() => router.push('/login')} className="w-full rounded-xl shadow-md">Ir a iniciar sesión</Button>
                    </CardContent>
                </Card>
            ) : (
            <Card className="glass-panel glow-ring shine-border reveal-in">
                <CardHeader>
                    <CardTitle className="text-3xl text-center font-black premium-title">Registro de negocio</CardTitle>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <section className="space-y-4 panel-muted p-5 reveal-in-delay-1">
                            <div className="flex items-center gap-2">
                                <span className="app-chip">Paso 1</span>
                                <h3 className="font-bold text-foreground">Información principal</h3>
                            </div>
                            <div className="grid md:grid-cols-2 gap-4">
                                <div className="field-group space-y-2">
                                    <Label htmlFor="category_id">Categoría</Label>
                                    <select id="category_id" name="category_id" title="Categoría del negocio" className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" required>
                                        <option value="">Selecciona una categoría</option>
                                        {categories.map((category) => (
                                            <option key={category.id} value={category.id}>
                                                {category.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="field-group space-y-2">
                                    <Label htmlFor="name">Nombre del Negocio</Label>
                                    <Input id="name" name="name" placeholder="Ej. Tacos El Barrio" required />
                                </div>
                            </div>

                            <div className="field-group space-y-2">
                                <Label htmlFor="description">Descripción</Label>
                                <Textarea id="description" name="description" placeholder="Describe qué vendes o qué servicio ofreces..." required />
                            </div>

                            <div className="grid md:grid-cols-2 gap-4">
                                <div className="field-group space-y-2">
                                    <Label htmlFor="whatsapp">WhatsApp</Label>
                                    <Input id="whatsapp" name="whatsapp" placeholder="521442..." required />
                                </div>

                                <div className="field-group space-y-2">
                                    <Label htmlFor="image_file">Foto principal del negocio</Label>
                                    <Input
                                        id="image_file"
                                        name="image_file"
                                        type="file"
                                        accept="image/*"
                                        onChange={(event) => setImageFile(event.target.files?.[0] || null)}
                                    />
                                    <p className="text-xs text-foreground/65">Opcional. Si no subes una foto, podrás agregarla después en Mis negocios.</p>
                                </div>
                            </div>

                            <div className="flex items-center space-x-2 border border-border/60 p-3 rounded-xl bg-background/80">
                                <input type="checkbox" id="delivery" name="delivery" className="h-4 w-4" title="¿Cuentas con envío a domicilio?" />
                                <Label htmlFor="delivery">¿Cuentas con envío a domicilio?</Label>
                            </div>
                        </section>

                        <section className="space-y-4 panel-muted p-5 reveal-in-delay-2">
                            <div className="flex items-center gap-2">
                                <span className="app-chip">Paso 2</span>
                                <h3 className="font-bold text-foreground">Ubicación del negocio</h3>
                            </div>
                            <p className="text-sm text-foreground/75">Puedes escribir la dirección manualmente y/o seleccionar la ubicación exacta en el mapa.</p>

                            <div className="field-group space-y-2">
                                <Label htmlFor="address">Dirección escrita (opcional)</Label>
                                <Input id="address" name="address" placeholder="Calle, colonia y referencias" />
                            </div>

                            <div className="field-group space-y-2">
                                <Label htmlFor="visual_reference">Referencia visual</Label>
                                <Input id="visual_reference" name="visual_reference" placeholder="Frente al parque, junto a la farmacia..." />
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <Button type="button" variant="outline" onClick={useCurrentLocation} disabled={locating}>
                                    {locating ? 'Obteniendo ubicación...' : 'Usar mi ubicación actual'}
                                </Button>
                                <span className="text-xs text-foreground/65 self-center">Tip: también puedes hacer click en el mapa para ajustar el pin.</span>
                            </div>

                            <LocationPicker
                                latitude={latitude}
                                longitude={longitude}
                                onChange={(lat, lng) => {
                                    setLatitude(lat)
                                    setLongitude(lng)
                                }}
                            />

                            <div className="grid grid-cols-2 gap-4">
                                <div className="field-group space-y-2">
                                    <Label htmlFor="latitude">Latitud</Label>
                                    <Input
                                        id="latitude"
                                        name="latitude"
                                        type="number"
                                        step="any"
                                        value={latitude}
                                        onChange={(event) => {
                                            const nextValue = Number(event.target.value)
                                            if (!Number.isNaN(nextValue)) {
                                                setLatitude(nextValue)
                                            }
                                        }}
                                    />
                                </div>

                                <div className="field-group space-y-2">
                                    <Label htmlFor="longitude">Longitud</Label>
                                    <Input
                                        id="longitude"
                                        name="longitude"
                                        type="number"
                                        step="any"
                                        value={longitude}
                                        onChange={(event) => {
                                            const nextValue = Number(event.target.value)
                                            if (!Number.isNaN(nextValue)) {
                                                setLongitude(nextValue)
                                            }
                                        }}
                                    />
                                </div>
                            </div>
                        </section>

                        <Button type="submit" className="w-full h-12 text-base rounded-xl shadow-md tap-item" disabled={loading}>
                            {loading ? "Guardando negocio..." : "Registrar negocio"}
                        </Button>
                    </form>
                </CardContent>
            </Card>
            )}
        </main>
    )
}