"use client";

import { useState } from "react";
import {
  LuCopyCheck,
  LuPackageCheck,
  LuRefreshCw,
  LuSparkles,
  LuTrash2,
} from "react-icons/lu";
import { toast } from "react-toastify";
import { capitalizeLabel, sanitizeSlug } from "@/lib/variantUtils";

const VariantMatrixTable = ({
  variantAttributes = [],
  variants = [],
  variantErrors = {},
  getValues,
  onUpdateVariantField,
  onRemoveVariant,
  onBulkUpdateVariants,
  onRegenerateCombinations,
}) => {
  const [bulkStockInput, setBulkStockInput] = useState("");

  if (variantAttributes.length === 0) return null;

  const hasAnyOptions = variantAttributes.some(
    (a) => Array.isArray(a.options) && a.options.length > 0,
  );
  if (!hasAnyOptions) return null;

  const colorOptionHexMap = new Map();
  const colorAttr = variantAttributes.find((a) => a.slug === "color");
  if (colorAttr) {
    (colorAttr.options || []).forEach((opt) => {
      colorOptionHexMap.set(opt.name.toLowerCase(), opt.value || "#000000");
    });
  }

  const totalStock = variants.reduce(
    (sum, v) => sum + Math.max(0, Number(v?.stock || 0)),
    0,
  );

  const applyBasePricingToAll = () => {
    const basePrice = getValues("price");
    const baseDiscount = getValues("discount") ?? "";
    if (!basePrice || Number(basePrice) <= 0) {
      toast.info("Enter a valid base Regular Price above first.");
      return;
    }
    onBulkUpdateVariants((v) => ({
      ...v,
      price: Number(basePrice),
      discount:
        baseDiscount === "" || baseDiscount === null ? "" : Number(baseDiscount),
    }));
    toast.success(`Applied base pricing to all ${variants.length} variant(s)`);
  };

  const applyBulkStock = () => {
    if (bulkStockInput === "") {
      toast.info("Enter a stock quantity first.");
      return;
    }
    const parsed = Math.max(0, parseInt(bulkStockInput, 10) || 0);
    onBulkUpdateVariants((v) => ({ ...v, stock: parsed }));
    setBulkStockInput("");
    toast.success(`Set stock to ${parsed} for all ${variants.length} variant(s)`);
  };

  const autoGenerateSkus = () => {
    const baseSku = String(
      getValues("sku") || getValues("slug") || getValues("productName") || "SKU",
    )
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 18);

    onBulkUpdateVariants((v) => {
      const suffix = variantAttributes
        .map((attr) =>
          sanitizeSlug(v.attributes?.[attr.slug] || "")
            .toUpperCase()
            .slice(0, 6),
        )
        .filter(Boolean)
        .join("-");
      return {
        ...v,
        sku: suffix ? `${baseSku}-${suffix}` : baseSku,
      };
    });
    toast.success("Generated SKUs for all variants");
  };

  return (
    <div className="space-y-3 pt-2">
      {/* Header & Bulk Actions Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-sm">
            Variant Combinations ({variants.length})
          </h3>
          <span
            className={`badge badge-xs ${
              totalStock > 0
                ? "badge-success badge-soft"
                : "badge-error badge-soft"
            }`}
          >
            Total Stock: {totalStock}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={applyBasePricingToAll}
            disabled={variants.length === 0}
            className="btn btn-xs btn-ghost text-main gap-1"
            title="Copy Regular Price & Sale Price from above to all variants"
          >
            <LuCopyCheck className="size-3.5" /> Apply Base Price
          </button>

          <div className="join">
            <input
              type="number"
              min="0"
              step="1"
              value={bulkStockInput}
              onChange={(e) => setBulkStockInput(e.target.value)}
              placeholder="Stock"
              aria-label="Bulk stock value"
              className="input input-xs input-bordered join-item w-16"
            />
            <button
              type="button"
              onClick={applyBulkStock}
              disabled={variants.length === 0}
              className="btn btn-xs btn-outline join-item gap-1"
            >
              <LuPackageCheck className="size-3.5" /> Set All
            </button>
          </div>

          <button
            type="button"
            onClick={autoGenerateSkus}
            disabled={variants.length === 0}
            className="btn btn-xs btn-outline gap-1"
            title="Generate SKU codes from product SKU/slug + variant options"
          >
            <LuSparkles className="size-3.5" /> Auto SKUs
          </button>

          <button
            type="button"
            onClick={onRegenerateCombinations}
            className="btn btn-xs btn-ghost gap-1"
            title="Restore any removed attribute combinations"
          >
            <LuRefreshCw className="size-3.5" /> Sync All
          </button>
        </div>
      </div>

      {variants.length === 0 ? (
        <div className="p-4 rounded-box border border-warning/40 bg-warning/10 text-xs flex items-center justify-between gap-2">
          <span>
            No variant combinations remaining. Click &ldquo;Sync All&rdquo; to
            regenerate combinations or remove the attributes above to make this
            a simple product.
          </span>
          <button
            type="button"
            onClick={onRegenerateCombinations}
            className="btn btn-xs btn-warning"
          >
            Sync All
          </button>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[34rem] overflow-y-auto pr-0.5">
          {variants.map((variant, idx) => {
            const rowErr = variantErrors?.[variant.variantKey] || {};
            const hasRowErr = Object.keys(rowErr).length > 0;

            return (
              <div
                key={variant.variantKey}
                className={`rounded-box border p-3.5 bg-base-200/40 transition-colors ${
                  hasRowErr ? "border-error bg-error/5" : "border-base-300"
                }`}
              >
                {/* Variant Label Row */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {variantAttributes.map((attr) => {
                      const val = variant.attributes?.[attr.slug];
                      if (!val) return null;
                      const isColor = attr.slug === "color";
                      const hex = isColor
                        ? colorOptionHexMap.get(val.toLowerCase()) || "#000000"
                        : null;
                      return (
                        <span
                          key={attr.slug}
                          className="badge badge-sm bg-base-100 border border-base-300 gap-1.5 font-medium"
                        >
                          {isColor && (
                            <span
                              className="inline-block size-2.5 rounded-full border border-base-content/20 shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                          )}
                          <span className="opacity-60 font-normal">
                            {attr.name || capitalizeLabel(attr.slug)}:
                          </span>
                          <span>{val}</span>
                        </span>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveVariant(variant.variantKey)}
                    className="btn btn-ghost btn-xs btn-square text-error"
                    aria-label={`Remove variant ${variant.variantKey}`}
                    title="Remove this combination"
                  >
                    <LuTrash2 className="size-3.5" />
                  </button>
                </div>

                {/* Per-Variant Inputs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="label text-[11px] p-0 mb-1">
                      Regular Price (৳)<span className="text-error">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={variant.price ?? ""}
                      aria-invalid={Boolean(rowErr.price)}
                      onChange={(e) =>
                        onUpdateVariantField(
                          idx,
                          "price",
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                      placeholder="1500"
                      className={`input input-sm w-full bg-base-100 ${
                        rowErr.price ? "input-error" : ""
                      }`}
                    />
                    {rowErr.price && (
                      <p className="text-error text-[11px] mt-0.5">
                        {rowErr.price}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="label text-[11px] p-0 mb-1">
                      Sale Price (৳)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={variant.discount ?? ""}
                      aria-invalid={Boolean(rowErr.discount)}
                      onChange={(e) =>
                        onUpdateVariantField(
                          idx,
                          "discount",
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                      placeholder="Optional"
                      className={`input input-sm w-full bg-base-100 ${
                        rowErr.discount ? "input-error" : ""
                      }`}
                    />
                    {rowErr.discount && (
                      <p className="text-error text-[11px] mt-0.5">
                        {rowErr.discount}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="label text-[11px] p-0 mb-1">Stock</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={variant.stock ?? ""}
                      aria-invalid={Boolean(rowErr.stock)}
                      onChange={(e) =>
                        onUpdateVariantField(
                          idx,
                          "stock",
                          e.target.value === ""
                            ? ""
                            : Math.max(0, parseInt(e.target.value, 10) || 0),
                        )
                      }
                      placeholder="0"
                      className={`input input-sm w-full bg-base-100 ${
                        rowErr.stock ? "input-error" : ""
                      }`}
                    />
                    {rowErr.stock && (
                      <p className="text-error text-[11px] mt-0.5">
                        {rowErr.stock}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="label text-[11px] p-0 mb-1">SKU</label>
                    <input
                      type="text"
                      value={variant.sku || ""}
                      onChange={(e) =>
                        onUpdateVariantField(idx, "sku", e.target.value)
                      }
                      placeholder="OPTIONAL"
                      className="input input-sm w-full bg-base-100 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default VariantMatrixTable;
