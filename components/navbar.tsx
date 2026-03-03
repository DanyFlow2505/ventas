import Link from "next/link"
import { LayoutGrid, PlusCircle, Store } from "lucide-react"
import { Button } from "@/components/ui/button"
import AuthActions from "@/components/auth-actions"

export default function Navbar() {
    return (
        <nav className="sticky top-0 z-50 px-3 pt-3">
            <div className="max-w-7xl mx-auto min-h-16 rounded-3xl border border-border bg-card/95 backdrop-blur-md shadow-lg px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                    <Link href="/" className="text-xl md:text-2xl font-black tracking-tight block leading-none">
                        <span className="text-primary">MiComunidad</span>
                        <span className="text-foreground"> App</span>
                    </Link>
                    <p className="section-subtitle hidden lg:block truncate">Directorio local de tu zona</p>
                </div>
                <div className="hidden md:flex gap-2 items-center">
                    <Link href="/">
                        <Button variant="ghost" className="font-semibold rounded-2xl hover:bg-secondary gap-1.5 px-3 tap-item">
                            <LayoutGrid className="h-4 w-4" />
                            <span className="hidden md:inline">Directorio</span>
                        </Button>
                    </Link>
                    <Link href="/dashboard">
                            <Button variant="ghost" className="font-semibold rounded-2xl hover:bg-secondary gap-1.5 px-3 tap-item">
                                <Store className="h-4 w-4" />
                                <span className="hidden md:inline">Mis negocios</span>
                            </Button>
                    </Link>
                    <Link href="/registro">
                        <Button className="font-semibold rounded-2xl px-4 bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5 tap-item">
                            <PlusCircle className="h-4 w-4" />
                            <span className="hidden md:inline">Registrar</span>
                        </Button>
                    </Link>
                    <AuthActions />
                </div>
                <div className="md:hidden flex items-center">
                    <AuthActions />
                </div>
            </div>
        </nav>
    )
}