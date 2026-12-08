"use client";

import { updateProductStock } from "@/api/productApi";
import {
  getVariantDisplayPairs,
  normalizeProductVariants,
} from "@/lib/variantUtils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LuPackagePlus, LuSave } from "react-icons/lu";
import { toast } from "react-toastify";

const QuickStockEditorContent = ({ product, onClose, onSaved }) => {
  const queryClient = useQueryClient();
  const normalized = normalizeProductVariants(product);
  const hasVariants = normalized.hasVariants;

  const colorHexMap = new Map();
  const colorAttr = normalized.variantAttributes.find((a) => a.slug === "color");
  if (colorAttr) {
    (colorAttr.options || []).forEach((opt) => {
      colorHexMap.set(opt.name.toLowerCase(), opt.value || "#000000");
    });
  }

  const [simpleStock, setSimpleStock] = useState(Number(product?.stock || 0));
  const [variantEntries, setVariantEntries] = useState(() => {
    if (!hasVariants) return [];
    return normalized.variants.map((v) => ({
      variantKey: v.variantKey,
      attributes: v.attributes || {},
      color: v.attributes?.color || null,
      size: v.attributes?.size || null,
      hex: v.attributes?.color
        ? colorHexMap.get(v.attributes.color.toLowerCase()) || "#000000"
        : null,
      sku: v.sku || "",
      stock: Number(v.stock || 0),
    }));
  });

  const mutation = useMutation({
    mutationFn: updateProductStock,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["adminProducts"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      if (product?.slug) {
        queryClient.invalidateQueries({ queryKey: ["product", product.slug] });
      }
      toast.success(res?.message || "Inventory updated");
      onSaved?.();
      onClose?.();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to update inventory");
    },
  });

  const handleVariantStockChange = (idx, nextVal) => {
    const parsed = nextVal === "" ? "" : Math.max(0, parseInt(nextVal, 10) || 0);
    setVariantEntries((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, stock: parsed } : item)),
    );
  };

  const incrementAllVariants = (delta) => {
    setVariantEntries((prev) =>
      prev.map((item) => ({
        ...item,
        stock: Math.max(0, Number(item.stock || 0) + delta),
      })),
    );
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!product?._id) return;

    if (!hasVariants) {
      const next = Math.max(0, Number(simpleStock || 0));
      mutation.mutate({ id: product._id, stock: next });
    } else {
      const payload = variantEntries.map((item) => ({
        variantKey: item.variantKey,
        color: item.color,
        size: item.size,
        stock: Math.max(0, Number(item.stock || 0)),
      }));
      mutation.mutate({ id: product._id, variantStocks: payload });
    }
  };

  const computedTotal = hasVariants
    ? variantEntries.reduce((sum, item) => sum + Number(item.stock || 0), 0)
    : Number(simpleStock || 0);

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between gap-3 p-3 rounded-box bg-base-200">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={
              product.productImages?.[0] ||
              product.variantDetails?.[0]?.swatchImage ||
              "/assets/oiki-logo.svg"
            }
            alt={product.productName}
            className="w-11 h-11 rounded-lg object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate">
              {product.productName}
            </p>
            <p className="text-xs opacity-60">
              {hasVariants
                ? `${variantEntries.length} variant SKU${variantEntries.length === 1 ? "" : "s"}`
                : "Simple product"}
            </p>
          </div>
        </div>
        <div className="badge badge-neutral font-semibold shrink-0">
          Total: {computedTotal}
        </div>
      </div>

      {!hasVariants ? (
        <div className="space-y-3">
          <label className="label text-sm font-medium">Available Stock</label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              step="1"
              value={simpleStock}
              onChange={(e) =>
                setSimpleStock(
                  e.target.value === ""
                    ? ""
                    : Math.max(0, parseInt(e.target.value, 10) || 0),
                )
              }
              className="input input-bordered w-full"
            />
            <button
              type="button"
              onClick={() => setSimpleStock((s) => Number(s || 0) + 5)}
              className="btn btn-sm btn-outline"
            >
              +5
            </button>
            <button
              type="button"
              onClick={() => setSimpleStock((s) => Number(s || 0) + 10)}
              className="btn btn-sm btn-outline"
            >
              +10
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold opacity-70">
              Update stock per variant
            </span>
            <button
              type="button"
              onClick={() => incrementAllVariants(5)}
              className="btn btn-xs btn-ghost text-main gap-1"
            >
              <LuPackagePlus className="size-3.5" /> +5 to all
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto border border-base-300 rounded-box divide-y divide-base-200">
            {variantEntries.map((entry, idx) => {
              const pairs = getVariantDisplayPairs({
                variantAttributes: entry.attributes,
                color: entry.color,
                size: entry.size,
              });
              return (
                <div
                  key={entry.variantKey || idx}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    {entry.hex && (
                      <span
                        className="size-3.5 rounded-full border border-base-content/20 shrink-0"
                        style={{ backgroundColor: entry.hex }}
                      />
                    )}
                    {pairs.map((p) => (
                      <span
                        key={p.slug}
                        className="badge badge-xs badge-ghost font-medium"
                      >
                        {p.value}
                      </span>
                    ))}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={entry.stock}
                    onChange={(e) =>
                      handleVariantStockChange(idx, e.target.value)
                    }
                    aria-label={`Stock for ${entry.variantKey}`}
                    className="input input-xs input-bordered w-24 text-right font-semibold"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="modal-action mt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={mutation.isPending}
          className="btn btn-sm"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={mutation.isPending}
          className="btn btn-sm btn-main gap-1"
        >
          {mutation.isPending ? (
            <span className="loading loading-spinner loading-xs"></span>
          ) : (
            <>
              <LuSave /> Save Stock
            </>
          )}
        </button>
      </div>
    </form>
  );
};

const QuickStockModal = ({ ref, product, onSaved }) => {
  const closeModal = () => ref?.current?.close();

  return (
    <dialog ref={ref} className="modal">
      <div className="modal-box max-w-md">
        <h3 className="font-bold text-lg mb-3">Quick Stock Update</h3>
        {product && (
          <QuickStockEditorContent
            key={`${product._id}-${product.updatedAt || ""}`}
            product={product}
            onClose={closeModal}
            onSaved={onSaved}
          />
        )}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button>close</button>
      </form>
    </dialog>
  );
};

export default QuickStockModal;
