"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, Store, PlusCircle } from "lucide-react"

const items = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/dashboard", label: "Mis negocios", icon: Store },
  { href: "/registro", label: "Registrar", icon: PlusCircle },
]

export default function MobileBottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-3 left-3 right-3 z-50 md:hidden pb-[env(safe-area-inset-bottom)]">
      <div className="rounded-3xl border border-border bg-card/95 backdrop-blur-md shadow-lg px-2 py-1.5 flex items-center justify-between">
        {items.map((item) => {
          const Icon = item.icon
          const active = pathname === item.href

          return (
            <Link
              key={item.href}
              href={item.href}
              className={[
                "tap-item relative flex-1 flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 transition-colors",
                active ? "bg-secondary text-primary" : "text-muted-foreground hover:bg-secondary/60",
              ].join(" ")}
            >
              <Icon className="h-4 w-4" />
              <span className="text-[11px] font-semibold">{item.label}</span>
              {active && <span className="absolute -top-0.5 h-1.5 w-8 rounded-full bg-primary/70" aria-hidden="true" />}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
