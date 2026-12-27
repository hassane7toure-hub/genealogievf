export function ContentImage({ src, alt }: { src: string | null; alt: string }) {
  if (!src) return null;
  return <img src={src} alt={alt} className="max-h-80 w-full rounded-xl object-cover" />;
}
