"use client";

import { useState } from "react";
import { LuChevronDown, LuChevronUp, LuPlus, LuX } from "react-icons/lu";
import { toast } from "react-toastify";

const getPreviewSrc = (item) => {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") return item.preview || "";
  return "";
};

const revokePreview = (item) => {
  if (
    item &&
    typeof item === "object" &&
    typeof item.preview === "string" &&
    item.preview.startsWith("blob:")
  ) {
    URL.revokeObjectURL(item.preview);
  }
};

const OptionMediaCard = ({
  attr,
  option,
  onUpdateOptionMedia,
  registerBlobUrl,
}) => {
  const [expanded, setExpanded] = useState(false);
  const isColor = attr.displayType === "color" || attr.slug === "color";
  const swatchPreview = getPreviewSrc(option.swatchImage);
  const galleryItems = Array.isArray(option.imageGallery)
    ? option.imageGallery
    : [];

  const handleSwatchUpload = (file) => {
    if (!file) return;
    if (!file.type?.startsWith("image/")) {
      toast.warning("Only image files are supported.");
      return;
    }
    revokePreview(option.swatchImage);
    const preview = URL.createObjectURL(file);
    registerBlobUrl?.(preview);
    onUpdateOptionMedia(attr.slug, option.name, {
      swatchImage: { file, preview },
    });
  };

  const removeSwatch = () => {
    revokePreview(option.swatchImage);
    onUpdateOptionMedia(attr.slug, option.name, { swatchImage: null });
  };

  const handleGalleryUpload = (files) => {
    const fileArr = Array.from(files || []);
    const valid = fileArr.filter((f) => f.type?.startsWith("image/"));
    if (valid.length < fileArr.length) {
      toast.warning("Only image files are supported.");
    }
    if (!valid.length) return;

    const added = valid.map((file) => {
      const preview = URL.createObjectURL(file);
      registerBlobUrl?.(preview);
      return { file, preview };
    });
    onUpdateOptionMedia(attr.slug, option.name, {
      imageGallery: [...galleryItems, ...added],
    });
  };

  const removeGalleryImage = (idx) => {
    revokePreview(galleryItems[idx]);
    onUpdateOptionMedia(attr.slug, option.name, {
      imageGallery: galleryItems.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="border border-base-300 rounded-box bg-base-100 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-base-200/50 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {swatchPreview ? (
            <img
              src={swatchPreview}
              alt={option.name}
              className="size-7 rounded-full object-cover border border-base-content/15 shrink-0"
            />
          ) : isColor ? (
            <span
              className="size-7 rounded-full border border-base-content/15 shrink-0"
              style={{ backgroundColor: option.value || "#000000" }}
            />
          ) : null}
          <div className="min-w-0">
            <span className="font-medium text-sm truncate block">
              {attr.name}: {option.name}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-xs opacity-70">
          <span>
            {swatchPreview ? "Swatch ✓" : "No swatch"} &bull;{" "}
            {galleryItems.length} gallery photo
            {galleryItems.length === 1 ? "" : "s"}
          </span>
          {expanded ? <LuChevronUp /> : <LuChevronDown />}
        </div>
      </button>

      {expanded && (
        <div className="p-3.5 pt-2 border-t border-base-200 grid gap-4 md:grid-cols-[140px_1fr]">
          <div>
            <p className="label text-xs p-0 mb-1.5">Swatch Image</p>
            {swatchPreview ? (
              <div className="relative size-24 rounded-box overflow-hidden border border-base-content/10">
                <img
                  src={swatchPreview}
                  alt={`${option.name} swatch`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={removeSwatch}
                  aria-label={`Remove ${option.name} swatch`}
                  className="absolute right-1 top-1 btn btn-circle btn-error btn-xs"
                >
                  <LuX />
                </button>
              </div>
            ) : (
              <label className="flex size-24 cursor-pointer flex-col items-center justify-center rounded-box border border-dashed border-base-content/35 bg-base-100 text-xs text-base-content/60 hover:border-main hover:text-main transition">
                <LuPlus className="size-5 mb-0.5" />
                <span>Swatch</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleSwatchUpload(f);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>

          <div>
            <p className="label text-xs p-0 mb-1.5">Option Gallery Images</p>
            <div className="flex flex-wrap gap-2.5">
              {galleryItems.map((imgItem, imgIdx) => {
                const src = getPreviewSrc(imgItem);
                return (
                  <div
                    key={`${option.name}-gal-${src}-${imgIdx}`}
                    className="relative size-24 rounded-box overflow-hidden border border-base-content/10"
                  >
                    <img
                      src={src}
                      alt={`${option.name} gallery ${imgIdx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeGalleryImage(imgIdx)}
                      aria-label={`Remove gallery image ${imgIdx + 1}`}
                      className="absolute right-1 top-1 btn btn-circle btn-error btn-xs"
                    >
                      <LuX />
                    </button>
                  </div>
                );
              })}

              <label className="flex size-24 cursor-pointer flex-col items-center justify-center rounded-box border border-dashed border-base-content/35 bg-base-100 text-xs text-base-content/60 hover:border-main hover:text-main transition">
                <LuPlus className="size-5 mb-0.5" />
                <span>Add photos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleGalleryUpload(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const OptionMediaManager = ({
  variantAttributes = [],
  onUpdateOptionMedia,
  registerBlobUrl,
}) => {
  const mediaAttrs = variantAttributes.filter(
    (attr) => attr.hasMedia && Array.isArray(attr.options) && attr.options.length > 0,
  );

  if (mediaAttrs.length === 0) return null;

  return (
    <div className="space-y-2.5 pt-2">
      <div>
        <h3 className="font-semibold text-sm">Option Swatches &amp; Galleries</h3>
        <p className="text-xs opacity-60">
          Optional. Attach swatch thumbnails and product galleries that switch
          when customers select an option.
        </p>
      </div>
      <div className="space-y-2">
        {mediaAttrs.map((attr) =>
          attr.options.map((opt) => (
            <OptionMediaCard
              key={`${attr.slug}-${opt.name}`}
              attr={attr}
              option={opt}
              onUpdateOptionMedia={onUpdateOptionMedia}
              registerBlobUrl={registerBlobUrl}
            />
          )),
        )}
      </div>
    </div>
  );
};

export default OptionMediaManager;
