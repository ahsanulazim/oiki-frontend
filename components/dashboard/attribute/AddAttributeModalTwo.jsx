"use client";

import { createAttribute, updateAttribute } from "@/api/attributeApi";
import { sanitizeSlug } from "@/lib/variantUtils";
import { attributeValidator } from "@/validators/attributeValidator";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LuPalette, LuPlus, LuSave, LuTag, LuX } from "react-icons/lu";
import { toast } from "react-toastify";

const extractInitialOptions = (attribute) => {
  if (!attribute) return [];
  const displayType =
    attribute.displayType === "color" || attribute.slug === "color"
      ? "color"
      : "button";

  if (Array.isArray(attribute.options) && attribute.options.length > 0) {
    return attribute.options.map((opt) => ({
      name: opt.name || "",
      slug: opt.slug || sanitizeSlug(opt.name || ""),
      value: opt.value || (displayType === "color" ? "#000000" : opt.name || ""),
    }));
  }

  if (Array.isArray(attribute.variations) && attribute.variations.length > 0) {
    return attribute.variations.map((v) => ({
      name: String(v),
      slug: sanitizeSlug(String(v)),
      value: displayType === "color" ? "#000000" : String(v),
    }));
  }

  return [];
};

const AttributeFormBody = ({ isEditing, attribute, onClose }) => {
  const queryClient = useQueryClient();

  const initialType =
    isEditing &&
    (attribute?.displayType === "color" || attribute?.slug === "color")
      ? "color"
      : "button";

  const [name, setName] = useState(isEditing ? attribute?.name || "" : "");
  const [slug, setSlug] = useState(isEditing ? attribute?.slug || "" : "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(isEditing);
  const [displayType, setDisplayType] = useState(initialType);
  const [options, setOptions] = useState(() =>
    isEditing ? extractInitialOptions(attribute) : [],
  );
  const [optionInput, setOptionInput] = useState("");
  const [colorHexInput, setColorHexInput] = useState("#1f2937");
  const [fieldErrors, setFieldErrors] = useState({});

  const addMutation = useMutation({
    mutationFn: createAttribute,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["attributes"] });
      queryClient.invalidateQueries({ queryKey: ["variations"] });
      toast.success(data?.message || "Attribute added successfully");
      onClose();
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to add attribute",
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: updateAttribute,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["attributes"] });
      queryClient.invalidateQueries({ queryKey: ["variations"] });
      toast.success(data?.message || "Attribute updated successfully");
      onClose();
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to update attribute",
      );
    },
  });

  const isPending = addMutation.isPending || updateMutation.isPending;

  const handleNameChange = (val) => {
    setName(val);
    if (!slugManuallyEdited) {
      const nextSlug = sanitizeSlug(val);
      setSlug(nextSlug);
      if (nextSlug === "color") {
        setDisplayType("color");
      }
    }
    if (fieldErrors.name) {
      setFieldErrors((prev) => ({ ...prev, name: undefined }));
    }
  };

  const addOptionEntries = (rawText = optionInput) => {
    const pieces =
      displayType === "color"
        ? [rawText.trim()].filter(Boolean)
        : rawText
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean);

    if (pieces.length === 0) return;

    setOptions((prev) => {
      const existingNames = new Set(prev.map((o) => o.name.toLowerCase()));
      const existingSlugs = new Set(prev.map((o) => o.slug.toLowerCase()));
      const next = [...prev];

      for (const label of pieces) {
        const optSlug = sanitizeSlug(label) || label.toLowerCase();
        if (
          existingNames.has(label.toLowerCase()) ||
          existingSlugs.has(optSlug)
        ) {
          continue;
        }
        existingNames.add(label.toLowerCase());
        existingSlugs.add(optSlug);
        next.push({
          name: label,
          slug: optSlug,
          value: displayType === "color" ? colorHexInput : label,
        });
      }
      return next;
    });

    setOptionInput("");
    if (fieldErrors.options) {
      setFieldErrors((prev) => ({ ...prev, options: undefined }));
    }
  };

  const removeOption = (index) => {
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateOptionColor = (index, nextHex) => {
    setOptions((prev) =>
      prev.map((opt, idx) => (idx === index ? { ...opt, value: nextHex } : opt)),
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    e.stopPropagation();

    let finalOptions = [...options];
    if (optionInput.trim()) {
      const pieces =
        displayType === "color"
          ? [optionInput.trim()]
          : optionInput
              .split(",")
              .map((p) => p.trim())
              .filter(Boolean);
      const existingNames = new Set(
        finalOptions.map((o) => o.name.toLowerCase()),
      );
      for (const label of pieces) {
        if (!label || existingNames.has(label.toLowerCase())) continue;
        existingNames.add(label.toLowerCase());
        finalOptions.push({
          name: label,
          slug: sanitizeSlug(label) || label.toLowerCase(),
          value: displayType === "color" ? colorHexInput : label,
        });
      }
      setOptions(finalOptions);
      setOptionInput("");
    }

    const payload = {
      name: name.trim(),
      slug: sanitizeSlug(slug || name),
      displayType,
      options: finalOptions,
      variations: finalOptions.map((o) => o.name),
    };

    const parsed = attributeValidator.safeParse(payload);
    if (!parsed.success) {
      const nextErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    if (isEditing && attribute?._id) {
      updateMutation.mutate({ attributeData: payload, id: attribute._id });
    } else {
      addMutation.mutate(payload);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="label text-xs font-medium">
            Attribute Name<span className="text-error">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="e.g. Color, Size, Fabric"
            className={`input input-bordered w-full ${fieldErrors.name ? "input-error" : ""}`}
          />
          {fieldErrors.name && (
            <p className="text-error text-xs mt-1">{fieldErrors.name}</p>
          )}
        </div>

        <div>
          <label className="label text-xs font-medium">
            Slug<span className="text-error">*</span>
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => {
              setSlugManuallyEdited(true);
              setSlug(e.target.value);
              if (fieldErrors.slug) {
                setFieldErrors((prev) => ({ ...prev, slug: undefined }));
              }
            }}
            onBlur={() => setSlug(sanitizeSlug(slug))}
            placeholder="e.g. fabric"
            className={`input input-bordered w-full font-mono text-sm ${fieldErrors.slug ? "input-error" : ""}`}
          />
          {fieldErrors.slug && (
            <p className="text-error text-xs mt-1">{fieldErrors.slug}</p>
          )}
        </div>
      </div>

      <div>
        <label className="label text-xs font-medium">Selector Style</label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDisplayType("button")}
            className={`btn btn-sm justify-start gap-2 ${
              displayType === "button" ? "btn-main" : "btn-outline"
            }`}
          >
            <LuTag className="size-4" /> Text / Pill Buttons
          </button>
          <button
            type="button"
            onClick={() => setDisplayType("color")}
            className={`btn btn-sm justify-start gap-2 ${
              displayType === "color" ? "btn-main" : "btn-outline"
            }`}
          >
            <LuPalette className="size-4" /> Color Swatches
          </button>
        </div>
      </div>

      <div>
        <label className="label text-xs font-medium">
          Option Values<span className="text-error">*</span>
          <span className="opacity-60 font-normal">
            {displayType === "color"
              ? " (Enter name + pick hex, then press Add)"
              : " (Type value(s) separated by comma or press Enter)"}
          </span>
        </label>
        <div className="flex items-center gap-2">
          {displayType === "color" && (
            <input
              type="color"
              value={colorHexInput}
              onChange={(e) => setColorHexInput(e.target.value)}
              className="size-10 rounded-lg border border-base-300 cursor-pointer shrink-0 p-0.5 bg-base-100"
              title="Pick swatch color"
              aria-label="Pick swatch color"
            />
          )}
          <input
            type="text"
            value={optionInput}
            onChange={(e) => setOptionInput(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" ||
                (displayType !== "color" && e.key === ",")
              ) {
                e.preventDefault();
                addOptionEntries();
              }
            }}
            placeholder={
              displayType === "color"
                ? "e.g. Emerald Green"
                : "e.g. S, M, L, XL or Free Size"
            }
            className={`input input-bordered flex-1 ${fieldErrors.options ? "input-error" : ""}`}
          />
          <button
            type="button"
            onClick={() => addOptionEntries()}
            className="btn btn-outline shrink-0"
          >
            <LuPlus /> Add
          </button>
        </div>
        {fieldErrors.options && (
          <p className="text-error text-xs mt-1">{fieldErrors.options}</p>
        )}

        {options.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3 p-3 rounded-box bg-base-200/60 border border-base-300 max-h-44 overflow-y-auto">
            {options.map((opt, idx) => (
              <div
                key={`${opt.slug}-${idx}`}
                className="badge badge-lg bg-base-100 border border-base-300 gap-1.5 py-3"
              >
                {displayType === "color" && (
                  <input
                    type="color"
                    value={
                      /^#[0-9a-fA-F]{3,8}$/.test(opt.value || "")
                        ? opt.value
                        : "#000000"
                    }
                    onChange={(e) => updateOptionColor(idx, e.target.value)}
                    className="size-4 rounded-full border-0 p-0 cursor-pointer bg-transparent"
                    title={`Change color hex for ${opt.name}`}
                  />
                )}
                <span className="text-xs font-medium">{opt.name}</span>
                <button
                  type="button"
                  onClick={() => removeOption(idx)}
                  className="opacity-60 hover:opacity-100 hover:text-error cursor-pointer"
                  aria-label={`Remove ${opt.name}`}
                >
                  <LuX className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2 justify-end pt-2 border-t border-base-200">
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          className="btn btn-sm"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-sm btn-main gap-1.5"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <span className="loading loading-spinner loading-xs"></span>
              {isEditing ? "Updating..." : "Saving..."}
            </>
          ) : isEditing ? (
            <>
              <LuSave /> Update Attribute
            </>
          ) : (
            <>
              <LuPlus /> Add Attribute
            </>
          )}
        </button>
      </div>
    </form>
  );
};

const AddAttributeModalTwo = ({ ref, isEditing = false, attribute = null }) => {
  const [formKey, setFormKey] = useState(0);

  const handleClose = () => {
    ref?.current?.close();
    setFormKey((k) => k + 1);
  };

  return (
    <dialog ref={ref} className="modal">
      <div className="modal-box max-w-xl">
        <div className="flex justify-between items-center mb-3">
          <div>
            <h4 className="font-bold text-base">
              {isEditing ? "Edit Product Attribute" : "Add Product Attribute"}
            </h4>
            <p className="text-xs opacity-60">
              Define reusable attributes (Color, Size, Fabric, Length, etc.) for
              product variants.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="btn btn-error btn-square btn-sm btn-soft"
            aria-label="Close modal"
          >
            <LuX />
          </button>
        </div>

        <AttributeFormBody
          key={`${isEditing ? attribute?._id || "edit" : "new"}-${attribute?.updatedAt || ""}-${formKey}`}
          isEditing={isEditing}
          attribute={attribute}
          onClose={handleClose}
        />
      </div>
      <form method="dialog" className="modal-backdrop">
        <button onClick={() => setFormKey((k) => k + 1)}>close</button>
      </form>
    </dialog>
  );
};

export default AddAttributeModalTwo;
