"use client"

import { useMemo } from "react"

type SafeImageProps = {
  src?: string | null
  alt: string
  className?: string
  fallbackText?: string
}

const DEFAULT_FALLBACK =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 360'>
      <rect width='600' height='360' fill='#e2e8f0' />
      <text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#64748b' font-family='Arial' font-size='24'>Sin imagen</text>
    </svg>`
  )

export default function SafeImage({ src, alt, className, fallbackText }: SafeImageProps) {
  const fallbackSrc = useMemo(() => {
    if (!fallbackText) return DEFAULT_FALLBACK
    return (
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 360'>
          <rect width='600' height='360' fill='#e2e8f0' />
          <text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#64748b' font-family='Arial' font-size='24'>${fallbackText}</text>
        </svg>`
      )
    )
  }, [fallbackText])

  const resolvedSrc = src || fallbackSrc

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      loading="lazy"
      onError={(event) => {
        if (event.currentTarget.src !== fallbackSrc) {
          event.currentTarget.src = fallbackSrc
        }
      }}
    />
  )
}
