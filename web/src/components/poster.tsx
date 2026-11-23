"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, Share2, Trash2, X } from "lucide-react";
import { POSTER_PHOTO_MAX_PX, posterFileName, type PosterRequest } from "@shared/poster";
import { fetchPoster } from "@/lib/data";
import { Button, Spinner } from "@/components/ui";
import { useI18n } from "@/i18n";

export type PosterDetails = Omit<PosterRequest, "photo" | "language">;

// Shrinks a picked photo to a square-ish JPEG data URL small enough to send.
async function resizePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, POSTER_PHOTO_MAX_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

// Shows the thank-you poster for a logged donation, with an optional photo
// that is only sent to the server for rendering.
export function PosterDialog({ details, onClose }: { details: PosterDetails; onClose: () => void }) {
  const { t, language } = useI18n();
  const [photo, setPhoto] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The poster is up to date once the last finished render matches the inputs.
  const key = `${language}|${photo ?? ""}`;
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const loading = doneKey !== key;
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPoster({ ...details, photo: photo ?? undefined, language })
      .then(png => {
        if (cancelled) return;
        setBlob(png);
        setUrl(URL.createObjectURL(png));
        setError(null);
      })
      .catch(err => {
        console.error("Error making poster:", err);
        if (!cancelled) setError(t("poster.couldNotMake"));
      })
      .finally(() => !cancelled && setDoneKey(key));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const fileName = posterFileName(details.name);
  const file = blob ? new File([blob], fileName, { type: "image/png" }) : null;
  const canShare = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });

  const pickPhoto = async (picked?: File) => {
    if (!picked) return;
    try {
      setPhoto(await resizePhoto(picked));
    } catch (err) {
      console.error("Could not read photo:", err);
      setError(t("poster.couldNotMake"));
    }
  };

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      if ((err as Error).name !== "AbortError") console.error("Share failed:", err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="poster-title"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-surface p-5 shadow-xl"
        onClick={event => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <h2 id="poster-title" className="text-lg font-semibold">{t("poster.title")}</h2>
            <p className="text-sm text-ink-muted">{t("poster.subtitle")}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("poster.close")} className="rounded-lg p-1 text-ink-muted hover:bg-muted-tint hover:text-ink">
            <X className="size-5" />
          </button>
        </div>

        <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-blood-tint">
          {/* A local blob URL, so next/image has nothing to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url && <img src={url} alt={t("poster.title")} className={loading ? "size-full opacity-40" : "size-full"} />}
          {loading && <div className="absolute inset-0 flex items-center justify-center"><Spinner label={t("poster.making")} /></div>}
        </div>

        {error && <p role="alert" className="mt-3 rounded-lg bg-blood-tint px-3 py-2 text-sm text-blood">{error}</p>}

        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          className="hidden"
          onChange={event => {
            pickPhoto(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" icon={ImagePlus} onClick={() => fileInput.current?.click()} disabled={loading}>
            {photo ? t("poster.changePhoto") : t("poster.addPhoto")}
          </Button>
          {photo && (
            <Button variant="quiet" icon={Trash2} onClick={() => setPhoto(null)} disabled={loading}>
              {t("poster.removePhoto")}
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs text-ink-muted">{t("poster.photoPrivacy")}</p>

        <div className="mt-4 flex gap-2">
          {canShare && (
            <Button icon={Share2} className="flex-1" onClick={share} disabled={loading}>{t("poster.share")}</Button>
          )}
          {url && (
            <a
              href={url}
              download={fileName}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border-[1.5px] border-line bg-surface px-4 text-[15px] font-semibold text-ink hover:border-ink-faint"
            >
              <Download className="size-4" />
              {t("poster.download")}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
