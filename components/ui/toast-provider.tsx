"use client"

import { createContext, useCallback, useContext, useMemo, useState } from "react"

type ToastVariant = "success" | "error" | "info"

type ToastItem = {
  id: string
  message: string
  variant: ToastVariant
}

type ToastContextValue = {
  showToast: (message: string, variant?: ToastVariant) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const removeToast = useCallback((id: string) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback((message: string, variant: ToastVariant = "info") => {
    const id = crypto.randomUUID()
    setToasts((previous) => [...previous, { id, message, variant }])

    setTimeout(() => {
      removeToast(id)
    }, 3200)
  }, [removeToast])

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-4 z-[9999] space-y-2 w-[92vw] max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={[
              "rounded-lg border px-4 py-3 text-sm shadow-lg bg-white",
              toast.variant === "success" && "border-green-200 text-green-700",
              toast.variant === "error" && "border-red-200 text-red-700",
              toast.variant === "info" && "border-slate-200 text-slate-700",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)

  if (!context) {
    throw new Error("useToast must be used inside ToastProvider")
  }

  return context
}
