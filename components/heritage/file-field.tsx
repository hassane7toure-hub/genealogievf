"use client";

import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { Label } from "@/components/ui/label";
import { FILE_RULES, localFileError, safeFileName, type HeritageFileKind } from "@/lib/heritage/files";

export function HeritageFileField({
  ownerId,
  kind,
  pathName,
  label,
}: {
  ownerId: string;
  kind: HeritageFileKind;
  pathName: string;
  label: string;
}) {
  const rule = FILE_RULES[kind];
  const [path, setPath] = useState("");
  const [mime, setMime] = useState("");
  const [size, setSize] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function onFile(file: File | undefined) {
    setError("");
    setMessage("");
    setPath("");
    setMime("");
    setSize("");
    if (!file) return;
    const localError = localFileError(file, kind);
    if (localError) {
      setError(localError);
      return;
    }
    setMessage("Envoi…");
    try {
      const blob = await upload(`heritage/${ownerId}/${kind}/${safeFileName(file.name)}`, file, {
        access: "private",
        handleUploadUrl: "/api/heritage/upload",
        clientPayload: kind,
      });
      setPath(blob.pathname);
      setMime(blob.contentType || file.type);
      setSize(String(file.size));
      setMessage(file.name);
    } catch {
      setError("L'envoi a échoué. Vérifiez le type, la taille, ou réessayez.");
    }
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor={pathName}>{label}</Label>
      <input
        id={pathName}
        type="file"
        accept={rule.accept}
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2"
        onChange={(event) => void onFile(event.target.files?.[0])}
      />
      <input type="hidden" name={pathName} value={path} />
      <input type="hidden" name={`${pathName}Mime`} value={mime} />
      <input type="hidden" name={`${pathName}Size`} value={size} />
      <p className="text-xs text-muted-foreground">{rule.hint} Le forfait gratuit conserve 1 Go au total.</p>
      {message ? <p className="text-sm">{message}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
