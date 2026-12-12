"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";

import { cn, getFileUrl } from "@/lib/utils";

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Single image picker. Shows a preview from the selected file or the existing
 * remote URL and calls `onChange(null)` when cleared.
 */
export function CardImageUpload({
  file,
  existingUrl,
  onChange,
  className,
}: {
  file: File | null;
  existingUrl?: string | null;
  onChange: (file: File | null) => void;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (incoming: File | undefined) => {
    if (!incoming) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(incoming.type)) {
      toast.error("Only JPG, PNG or WebP images are allowed");
      return;
    }
    if (incoming.size > MAX_UPLOAD_BYTES) {
      toast.error("Image is larger than 5MB");
      return;
    }
    onChange(incoming);
  };

  const remoteUrl = file ? null : getFileUrl(existingUrl);
  const displayUrl = preview ?? remoteUrl;

  return (
    <div className={cn("space-y-2", className)}>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          pick(event.dataTransfer.files[0]);
        }}
        className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-input/40 px-4 py-5 text-center transition-colors hover:border-primary/60 hover:bg-primary/5"
      >
        {displayUrl ? (
          <div className="relative aspect-[1.6/1] w-full overflow-hidden rounded-lg border border-border bg-muted">
            <img
              src={displayUrl}
              alt="Coupon card"
              className="size-full object-contain"
            />
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onChange(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              aria-label="Remove card image"
              className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-background/90 text-destructive"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : (
          <>
            <ImagePlus className="size-5 text-primary" />
            <p className="mt-2 text-xs font-medium">Tap to browse or drop an image</p>
            <p className="mt-0.5 text-2xs text-muted-foreground">JPG, PNG, WebP · max 5MB</p>
          </>
        )}
      </div>

      <p className="text-2xs text-muted-foreground">
        Recommended size: <span className="font-medium text-foreground">1200 × 750 px</span> (ratio{" "}
        <span className="font-medium text-foreground">1.6:1</span>) so it fills the offer card without
        cropping.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={(event) => {
          pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </div>
  );
}