"use client";

import { useMemo } from "react";
import { useController } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { getAllAttribute } from "@/api/attributeApi";
import { getAllVariations } from "@/api/typeApi";
import {
  capitalizeLabel,
  generateVariantCombinations,
  sanitizeSlug,
} from "@/lib/variantUtils";
import AttributeSelector from "./variants/AttributeSelector";
import OptionMediaManager from "./variants/OptionMediaManager";
import VariantMatrixTable from "./variants/VariantMatrixTable";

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

const normalizeRawOptionsList = (rawList, isColor) => {
  let items = [];
  if (Array.isArray(rawList)) {
    items = rawList;
  } else if (typeof rawList === "string" && rawList.trim()) {
    items = rawList
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  return items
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

/**
 * Merges `/attributes/getAllAttributes` and `/variations/getAllVariations` into a
 * single reliable catalog so options always appear regardless of legacy schema,
 * singular/plural slug differences (`colors` vs `color`), or un-restarted servers.
 */
const mergeCatalogAttributes = (rawAttributes = [], rawVariations = []) => {
  const variationsBySlug = new Map();
  for (const v of Array.isArray(rawVariations) ? rawVariations : []) {
    const slug = sanitizeSlug(v?.attributeSlug || "");
    const name = String(v?.name || "").trim();
    if (!slug || !name) continue;
    if (!variationsBySlug.has(slug)) variationsBySlug.set(slug, []);
    variationsBySlug.get(slug).push({
      name,
      slug: v.slug || sanitizeSlug(name) || name.toLowerCase(),
      value: v.value || (slug === "color" ? "#000000" : name),
    });
  }

  const getMatchingVariations = (slug) => {
    if (!slug) return [];
    if (variationsBySlug.has(slug)) return variationsBySlug.get(slug);
    if (slug.endsWith("s") && variationsBySlug.has(slug.slice(0, -1))) {
      return variationsBySlug.get(slug.slice(0, -1));
    }
    if (variationsBySlug.has(`${slug}s`)) {
      return variationsBySlug.get(`${slug}s`);
    }
    return [];
  };

  const mergedBySlug = new Map();

  for (const attr of Array.isArray(rawAttributes) ? rawAttributes : []) {
    const slug = sanitizeSlug(attr?.slug || attr?.name || "");
    if (!slug) continue;
    const isColor =
      attr?.displayType === "color" || slug === "color" || slug === "colors";

    const optionMap = new Map();
    const childVars = getMatchingVariations(slug);
    for (const cv of childVars) {
      optionMap.set(cv.name.toLowerCase(), cv);
    }

    const fromOptions = normalizeRawOptionsList(attr?.options, isColor);
    const fromVariations = normalizeRawOptionsList(attr?.variations, isColor);
    for (const opt of [...fromOptions, ...fromVariations]) {
      if (!optionMap.has(opt.name.toLowerCase())) {
        optionMap.set(opt.name.toLowerCase(), opt);
      }
    }

    mergedBySlug.set(slug, {
      ...attr,
      name: String(attr?.name || capitalizeLabel(slug)).trim(),
      slug,
      displayType: isColor ? "color" : "button",
      options: Array.from(optionMap.values()),
    });
  }

  // Also include any variation groups (like legacy color/size) not yet present in attributes
  for (const [slug, varList] of variationsBySlug.entries()) {
    const pluralExists = mergedBySlug.has(`${slug}s`);
    const singularExists =
      slug.endsWith("s") && mergedBySlug.has(slug.slice(0, -1));
    if (mergedBySlug.has(slug) || pluralExists || singularExists) continue;

    mergedBySlug.set(slug, {
      name: capitalizeLabel(slug),
      slug,
      displayType: slug === "color" ? "color" : "button",
      options: varList,
    });
  }

  return Array.from(mergedBySlug.values());
};

const Variations = ({
  control,
  getValues,
  variantErrors = {},
  onClearVariantError,
  registerBlobUrl,
}) => {
  const { data: rawAttributes = [], isLoading: attrsLoading } = useQuery({
    queryKey: ["attributes"],
    queryFn: getAllAttribute,
  });

  const { data: rawVariations = [], isLoading: varsLoading } = useQuery({
    queryKey: ["variations"],
    queryFn: getAllVariations,
  });

  const catalogAttributes = useMemo(
    () => mergeCatalogAttributes(rawAttributes, rawVariations),
    [rawAttributes, rawVariations],
  );
  const catalogLoading = attrsLoading || varsLoading;

  const { field: variantAttributesField } = useController({
    name: "variantAttributes",
    control,
    defaultValue: [],
  });

  const { field: variantsField } = useController({
    name: "variants",
    control,
    defaultValue: [],
  });

  const variantAttributes = useMemo(
    () =>
      Array.isArray(variantAttributesField.value)
        ? variantAttributesField.value
        : [],
    [variantAttributesField.value],
  );

  const variants = useMemo(
    () => (Array.isArray(variantsField.value) ? variantsField.value : []),
    [variantsField.value],
  );

  const syncVariantsFromAttributes = (
    nextAttrs,
    existingVariants = variants,
  ) => {
    const basePrice = getValues("price") ?? "";
    const baseDiscount = getValues("discount") ?? "";
    const nextCombos = generateVariantCombinations(
      nextAttrs,
      existingVariants,
      {
        price: basePrice,
        discount: baseDiscount,
        stock: "",
      },
    );
    variantAttributesField.onChange(nextAttrs);
    variantsField.onChange(nextCombos);
  };

  const handleAddAttribute = (catalogAttr) => {
    const slug = sanitizeSlug(catalogAttr.slug || catalogAttr.name || "");
    if (!slug) return;
    const isColor =
      catalogAttr.displayType === "color" ||
      slug === "color" ||
      slug === "colors";
    const nextAttr = {
      slug,
      name: catalogAttr.name || capitalizeLabel(slug),
      displayType: isColor ? "color" : "button",
      hasMedia: isColor,
      options: [],
    };
    variantAttributesField.onChange([...variantAttributes, nextAttr]);
  };

  const handleRemoveAttribute = (attrSlug) => {
    const targetAttr = variantAttributes.find((a) => a.slug === attrSlug);
    if (targetAttr) {
      (targetAttr.options || []).forEach((opt) => {
        revokePreview(opt.swatchImage);
        (opt.imageGallery || []).forEach(revokePreview);
      });
    }
    const nextAttrs = variantAttributes.filter((a) => a.slug !== attrSlug);
    syncVariantsFromAttributes(nextAttrs, variants);
  };

  const handleUpdateAttributeOptions = (attrSlug, nextOptions) => {
    const prevAttr = variantAttributes.find((a) => a.slug === attrSlug);
    if (prevAttr) {
      const nextNames = new Set(nextOptions.map((o) => o.name.toLowerCase()));
      (prevAttr.options || []).forEach((opt) => {
        if (!nextNames.has(opt.name.toLowerCase())) {
          revokePreview(opt.swatchImage);
          (opt.imageGallery || []).forEach(revokePreview);
        }
      });
    }

    const nextAttrs = variantAttributes.map((attr) =>
      attr.slug === attrSlug ? { ...attr, options: nextOptions } : attr,
    );
    syncVariantsFromAttributes(nextAttrs, variants);
  };

  const handleToggleAttributeMedia = (attrSlug, enabled) => {
    const nextAttrs = variantAttributes.map((attr) =>
      attr.slug === attrSlug ? { ...attr, hasMedia: enabled } : attr,
    );
    variantAttributesField.onChange(nextAttrs);
  };

  const handleUpdateOptionMedia = (attrSlug, optionName, mediaPatch) => {
    const nextAttrs = variantAttributes.map((attr) => {
      if (attr.slug !== attrSlug) return attr;
      return {
        ...attr,
        options: (attr.options || []).map((opt) =>
          opt.name === optionName ? { ...opt, ...mediaPatch } : opt,
        ),
      };
    });
    variantAttributesField.onChange(nextAttrs);
  };

  const handleUpdateVariantField = (idx, field, val) => {
    const target = variants[idx];
    const next = variants.map((v, i) =>
      i === idx ? { ...v, [field]: val } : v,
    );
    variantsField.onChange(next);
    if (target?.variantKey) {
      onClearVariantError?.(target.variantKey, field);
    }
  };

  const handleRemoveVariant = (variantKey) => {
    const next = variants.filter((v) => v.variantKey !== variantKey);
    variantsField.onChange(next);
  };

  const handleBulkUpdateVariants = (updater) => {
    const next = variants.map(updater);
    variantsField.onChange(next);
  };

  const handleRegenerateCombinations = () => {
    syncVariantsFromAttributes(variantAttributes, variants);
  };

  return (
    <div className="fieldset bg-base-100 p-5 rounded-box mt-5 space-y-4">
      <div>
        <h2 className="font-bold text-xl">Product Variants</h2>
        <p className="text-xs opacity-60 mt-0.5">
          Optional. Leave empty for a simple product using the base price and
          stock above, or add any combination of attributes (Size only, Color
          only, Color + Size, Fabric, etc.).
        </p>
      </div>

      <AttributeSelector
        catalogAttributes={catalogAttributes}
        catalogLoading={catalogLoading}
        variantAttributes={variantAttributes}
        onAddAttribute={handleAddAttribute}
        onRemoveAttribute={handleRemoveAttribute}
        onUpdateAttributeOptions={handleUpdateAttributeOptions}
        onToggleAttributeMedia={handleToggleAttributeMedia}
      />

      <OptionMediaManager
        variantAttributes={variantAttributes}
        onUpdateOptionMedia={handleUpdateOptionMedia}
        registerBlobUrl={registerBlobUrl}
      />

      <VariantMatrixTable
        variantAttributes={variantAttributes}
        variants={variants}
        variantErrors={variantErrors}
        getValues={getValues}
        onUpdateVariantField={handleUpdateVariantField}
        onRemoveVariant={handleRemoveVariant}
        onBulkUpdateVariants={handleBulkUpdateVariants}
        onRegenerateCombinations={handleRegenerateCombinations}
      />
    </div>
  );
};

export default Variations;
