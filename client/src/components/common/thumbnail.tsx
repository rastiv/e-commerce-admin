import { Image } from 'lucide-react'

// A small picture of a product. The name next to it says what it shows, so it
// is not read out.
export function Thumbnail({ url }: { url: string | null | undefined }) {
  return url ? (
    <img
      src={url}
      alt=""
      loading="lazy"
      className="bg-muted size-10 shrink-0 rounded-md border object-contain"
    />
  ) : (
    <span className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-md border">
      <Image aria-hidden className="size-4 opacity-50" />
    </span>
  )
}
