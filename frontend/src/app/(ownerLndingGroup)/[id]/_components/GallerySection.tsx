"use client";

import { Image as ImageIcon } from "lucide-react";
import { LayoutGrid } from "@/components/ui/layout-grid";
import { getFileUrl } from "@/lib/utils";

type GalleryItem = {
  id: string;
  imageUrl: string;
  title?: string | null;
  description?: string | null;
};

const SPANS = ["md:col-span-2", "col-span-1", "col-span-1", "md:col-span-2"];

export default function GallerySection({ items }: { items: GalleryItem[] }) {
  // Items whose stored path cannot be resolved have nothing to render.
  const cards = items.flatMap((item, i) => {
    const thumbnail = getFileUrl(item.imageUrl);
    if (!thumbnail) return [];
    return [
      {
        id: item.id,
        thumbnail,
        className: `${SPANS[i % SPANS.length]} h-60 sm:h-72`,
        content: (
          <div>
            <p className="text-xl font-bold text-white md:text-3xl">
              {item.title || "Gallery image"}
            </p>
            {item.description && (
              <p className="my-4 max-w-lg text-base text-neutral-200">
                {item.description}
              </p>
            )}
          </div>
        ),
      },
    ];
  });

  if (!cards.length) return null;

  return (
    <div >
      <div className="flex items-center gap-2">
        <ImageIcon className="size-4 text-primary" />
        <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          Gallery
        </h2>
      </div>

      <div className="mt-4 max-h-[32rem] overflow-y-auto overflow-x-hidden">
        <LayoutGrid cards={cards} />
      </div>
    </div>
  );
}
