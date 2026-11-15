export function StoredFile({
  href,
  mime,
  label,
}: {
  href: string | null;
  mime?: string | null;
  label: string;
}) {
  if (!href) return null;
  const external = href.startsWith("https://");
  return (
    <div className="grid gap-2">
      {mime?.startsWith("image/") ? (
        // The address is either our private route or an https link already checked by the caller.
        <img src={href} alt={label} className="max-h-64 w-auto rounded-lg" />
      ) : null}
      <a
        href={href}
        className="break-all text-primary underline-offset-4 hover:underline"
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {mime?.startsWith("image/") ? "Ouvrir l'image" : label}
      </a>
    </div>
  );
}
