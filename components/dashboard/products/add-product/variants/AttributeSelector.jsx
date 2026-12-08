"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Select from "react-select";
import {
  LuCheck,
  LuCheckCheck,
  LuImage,
  LuPlus,
  LuSettings2,
  LuTrash2,
} from "react-icons/lu";
import { sanitizeSlug } from "@/lib/variantUtils";

const selectStyles = {
  menu: (base) => ({
    ...base,
    zIndex: 50,
  }),
};

const normalizeCatalogOpts = (catalogMatch, isColor) => {
  if (!catalogMatch) return [];
  const raw =
    Array.isArray(catalogMatch.options) && catalogMatch.options.length > 0
      ? catalogMatch.options
      : Array.isArray(catalogMatch.variations)
        ? catalogMatch.variations
        : typeof catalogMatch.variations === "string"
          ? catalogMatch.variations
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean)
          : [];

  return raw
    .map((item) => {
      if (item && typeof item === "object") {
        const name = String(
          item.name || item.label || item.value || "",
        ).trim();
        if (!name) return null;
        return {
          name,
          slug: item.slug || sanitizeSlug(name) || name.toLowerCase(),
          value: item.value || (isColor ? "#000000" : name),
        };
      }
      const name = String(item || "").trim();
      if (!name) return null;
      return {
        name,
        slug: sanitizeSlug(name) || name.toLowerCase(),
        value: isColor ? "#000000" : name,
      };
    })
    .filter(Boolean);
};

const AttributeSelector = ({
  catalogAttributes = [],
  catalogLoading = false,
  variantAttributes = [],
  onAddAttribute,
  onRemoveAttribute,
  onUpdateAttributeOptions,
  onToggleAttributeMedia,
}) => {
  const [selectedCatalogAttr, setSelectedCatalogAttr] = useState(null);
  const [customDrafts, setCustomDrafts] = useState({});

  const activeSlugSet = useMemo(
    () => new Set(variantAttributes.map((a) => sanitizeSlug(a.slug || a.name))),
    [variantAttributes],
  );

  const availableCatalogOptions = useMemo(
    () =>
      catalogAttributes
        .filter((attr) => !activeSlugSet.has(sanitizeSlug(attr.slug || attr.name)))
        .map((attr) => {
          const optCount = normalizeCatalogOpts(
            attr,
            attr.displayType === "color" || attr.slug === "color",
          ).length;
          return {
            value: sanitizeSlug(attr.slug || attr.name),
            label: `${attr.name}${optCount > 0 ? ` (${optCount})` : ""}`,
            attribute: attr,
          };
        }),
    [catalogAttributes, activeSlugSet],
  );

  const handleAddSelectedAttribute = (option) => {
    if (!option?.attribute) return;
    onAddAttribute(option.attribute);
    setSelectedCatalogAttr(null);
  };

  const handleAddCustomOption = (attr) => {
    const draft = customDrafts[attr.slug] || { name: "", hex: "#1f2937" };
    const cleanName = String(draft.name || "").trim();
    if (!cleanName) return;

    const exists = (attr.options || []).some(
      (o) => o.name.toLowerCase() === cleanName.toLowerCase(),
    );
    if (exists) {
      setCustomDrafts((prev) => ({
        ...prev,
        [attr.slug]: { name: "", hex: draft.hex || "#1f2937" },
      }));
      return;
    }

    const isColor =
      attr.displayType === "color" ||
      attr.slug === "color" ||
      attr.slug === "colors";
    const newOpt = {
      name: cleanName,
      slug: sanitizeSlug(cleanName) || cleanName.toLowerCase(),
      value: isColor ? draft.hex || "#1f2937" : cleanName,
      swatchImage: null,
      imageGallery: [],
    };

    onUpdateAttributeOptions(attr.slug, [...(attr.options || []), newOpt]);
    setCustomDrafts((prev) => ({
      ...prev,
      [attr.slug]: { name: "", hex: draft.hex || "#1f2937" },
    }));
  };

  return (
    <div className="space-y-4">
      {/* Add Attribute Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <label
            htmlFor="add-variant-attribute"
            className="label text-xs font-medium"
          >
            Add Variant Attribute (Color is optional — pick any attribute)
          </label>
          <Select
            instanceId="add-variant-attribute-select"
            inputId="add-variant-attribute"
            value={selectedCatalogAttr}
            onChange={handleAddSelectedAttribute}
            options={availableCatalogOptions}
            isLoading={catalogLoading}
            isClearable
            styles={selectStyles}
            placeholder={
              catalogLoading
                ? "Loading attributes..."
                : availableCatalogOptions.length === 0
                  ? catalogAttributes.length === 0
                    ? "No attributes configured yet"
                    : "All catalog attributes added"
                  : "Choose attribute (e.g. Size, Color, Fabric)..."
            }
            noOptionsMessage={() => "No more attributes available"}
          />
        </div>
        <Link
          href="/dashboard/attributes"
          target="_blank"
          rel="noreferrer"
          className="btn btn-outline btn-sm h-[38px] gap-1.5 shrink-0"
          title="Manage Attributes in a new tab"
        >
          <LuSettings2 className="size-4" /> Manage Attributes
        </Link>
      </div>

      {/* Selected Attributes Cards */}
      {variantAttributes.length > 0 && (
        <div className="space-y-3">
          {variantAttributes.map((attr) => {
            const attrSlug = sanitizeSlug(attr.slug || attr.name);
            const isColor =
              attr.displayType === "color" ||
              attrSlug === "color" ||
              attrSlug === "colors";

            const catalogMatch = catalogAttributes.find((c) => {
              const cSlug = sanitizeSlug(c.slug || c.name);
              return (
                cSlug === attrSlug ||
                cSlug === `${attrSlug}s` ||
                `${cSlug}s` === attrSlug
              );
            });

            const catalogOpts = normalizeCatalogOpts(catalogMatch, isColor);

            // Merge catalog options with any custom/legacy options already on this product
            const optionMap = new Map();
            for (const cOpt of catalogOpts) {
              const key = cOpt.name.toLowerCase();
              optionMap.set(key, {
                value: key,
                label: cOpt.name,
                slug: cOpt.slug,
                rawValue: cOpt.value || (isColor ? "#000000" : cOpt.name),
              });
            }
            for (const pOpt of attr.options || []) {
              const key = String(pOpt.name || "").toLowerCase();
              if (!key || optionMap.has(key)) continue;
              optionMap.set(key, {
                value: key,
                label: pOpt.name,
                slug: pOpt.slug || sanitizeSlug(pOpt.name),
                rawValue: pOpt.value || (isColor ? "#000000" : pOpt.name),
              });
            }

            const selectOptions = Array.from(optionMap.values());
            const selectedKeySet = new Set(
              (attr.options || []).map((o) => String(o.name || "").toLowerCase()),
            );
            const selectedValues = (attr.options || []).map((opt) => ({
              value: String(opt.name || "").toLowerCase(),
              label: opt.name,
              slug: opt.slug || sanitizeSlug(opt.name),
              rawValue: opt.value || (isColor ? "#000000" : opt.name),
            }));

            const toggleOptionChip = (opt) => {
              const isSelected = selectedKeySet.has(opt.value);
              if (isSelected) {
                onUpdateAttributeOptions(
                  attr.slug,
                  (attr.options || []).filter(
                    (o) => o.name.toLowerCase() !== opt.value,
                  ),
                );
              } else {
                onUpdateAttributeOptions(attr.slug, [
                  ...(attr.options || []),
                  {
                    name: opt.label,
                    slug: opt.slug || sanitizeSlug(opt.label),
                    value: opt.rawValue || (isColor ? "#000000" : opt.label),
                    swatchImage: null,
                    imageGallery: [],
                  },
                ]);
              }
            };

            const selectAllOptions = () => {
              const existingMap = new Map(
                (attr.options || []).map((o) => [o.name.toLowerCase(), o]),
              );
              const allOpts = selectOptions.map(
                (opt) =>
                  existingMap.get(opt.value) || {
                    name: opt.label,
                    slug: opt.slug || sanitizeSlug(opt.label),
                    value: opt.rawValue || (isColor ? "#000000" : opt.label),
                    swatchImage: null,
                    imageGallery: [],
                  },
              );
              onUpdateAttributeOptions(attr.slug, allOpts);
            };

            const draft = customDrafts[attr.slug] || {
              name: "",
              hex: "#1f2937",
            };

            return (
              <div
                key={attr.slug}
                className="rounded-box border border-base-300 bg-base-200/50 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{attr.name}</span>
                    <span className="badge badge-xs badge-ghost font-mono">
                      {attr.slug}
                    </span>
                    <span className="badge badge-xs badge-neutral badge-soft">
                      {(attr.options || []).length} selected
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {selectOptions.length > 0 &&
                      selectedKeySet.size < selectOptions.length && (
                        <button
                          type="button"
                          onClick={selectAllOptions}
                          className="btn btn-ghost btn-xs text-main gap-1"
                        >
                          <LuCheckCheck className="size-3.5" /> Select All
                        </button>
                      )}
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none">
                      <input
                        type="checkbox"
                        className="toggle toggle-xs toggle-primary"
                        checked={Boolean(attr.hasMedia)}
                        onChange={(e) =>
                          onToggleAttributeMedia(attr.slug, e.target.checked)
                        }
                      />
                      <LuImage className="size-3.5 opacity-70" />
                      <span>Option images</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => onRemoveAttribute(attr.slug)}
                      className="btn btn-error btn-soft btn-xs gap-1"
                      title={`Remove ${attr.name} attribute`}
                    >
                      <LuTrash2 className="size-3.5" /> Remove
                    </button>
                  </div>
                </div>

                {/* Quick-pick catalog option chips */}
                {selectOptions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectOptions.map((opt) => {
                      const active = selectedKeySet.has(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleOptionChip(opt)}
                          className={`btn btn-xs gap-1.5 ${
                            active
                              ? "btn-main"
                              : "bg-base-100 border border-base-300 hover:border-main"
                          }`}
                        >
                          {isColor && (
                            <span
                              className="inline-block size-3 rounded-full border border-base-content/25 shrink-0"
                              style={{
                                backgroundColor: opt.rawValue || "#000000",
                              }}
                            />
                          )}
                          <span>{opt.label}</span>
                          {active && <LuCheck className="size-3" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Searchable multi-select from catalog options */}
                <Select
                  instanceId={`attr-options-${attr.slug}`}
                  value={selectedValues}
                  options={selectOptions}
                  isMulti
                  styles={selectStyles}
                  placeholder={`Search or select ${attr.name.toLowerCase()} options...`}
                  noOptionsMessage={() =>
                    `No saved ${attr.name.toLowerCase()} options yet — add one below`
                  }
                  onChange={(nextSelected) => {
                    const existingMap = new Map(
                      (attr.options || []).map((o) => [
                        o.name.toLowerCase(),
                        o,
                      ]),
                    );
                    const nextOptions = (nextSelected || []).map((sel) => {
                      const prev = existingMap.get(sel.value);
                      if (prev) return prev;
                      return {
                        name: sel.label,
                        slug: sel.slug || sanitizeSlug(sel.label),
                        value:
                          sel.rawValue || (isColor ? "#000000" : sel.label),
                        swatchImage: null,
                        imageGallery: [],
                      };
                    });
                    onUpdateAttributeOptions(attr.slug, nextOptions);
                  }}
                  formatOptionLabel={(option) => (
                    <div className="flex items-center gap-2">
                      {isColor && (
                        <span
                          className="inline-block size-3.5 rounded-full border border-base-content/20 shrink-0"
                          style={{
                            backgroundColor: option.rawValue || "#000000",
                          }}
                        />
                      )}
                      <span>{option.label}</span>
                    </div>
                  )}
                />

                {/* Inline quick-add custom value */}
                <div className="flex items-center gap-2">
                  {isColor && (
                    <input
                      type="color"
                      value={draft.hex || "#1f2937"}
                      onChange={(e) =>
                        setCustomDrafts((prev) => ({
                          ...prev,
                          [attr.slug]: { ...draft, hex: e.target.value },
                        }))
                      }
                      className="size-8 rounded border border-base-300 cursor-pointer p-0.5 bg-base-100 shrink-0"
                      aria-label={`Custom color hex for ${attr.name}`}
                    />
                  )}
                  <input
                    type="text"
                    value={draft.name || ""}
                    onChange={(e) =>
                      setCustomDrafts((prev) => ({
                        ...prev,
                        [attr.slug]: { ...draft, name: e.target.value },
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomOption(attr);
                      }
                    }}
                    placeholder={`Or type a custom ${attr.name.toLowerCase()} option & press Add...`}
                    className="input input-xs sm:input-sm input-bordered flex-1 bg-base-100"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCustomOption(attr)}
                    className="btn btn-xs sm:btn-sm btn-outline gap-1 shrink-0"
                  >
                    <LuPlus className="size-3.5" /> Add
                  </button>
                </div>

                {(attr.options || []).length === 0 && (
                  <p className="text-warning text-xs">
                    Select or add at least one {attr.name.toLowerCase()} option
                    to generate variants.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AttributeSelector;
