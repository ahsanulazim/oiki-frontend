export const sanitizeSlug = (raw = "") =>
  String(raw)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const capitalizeLabel = (slug = "") =>
  String(slug)
    .split("-")
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");

/**
 * Deterministic canonical variant key from an attribute map.
 * Example: { size: "M", color: "Red" } -> "color:Red|size:M"
 */
export const buildVariantKey = (attributes = {}) => {
  if (!attributes || typeof attributes !== "object") return "";
  return Object.entries(attributes)
    .map(([slug, val]) => [sanitizeSlug(slug), String(val ?? "").trim()])
    .filter(([slug, val]) => Boolean(slug) && Boolean(val))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slug, val]) => `${slug}:${val}`)
    .join("|");
};

export const normalizeVariantKeyLower = (key = "") =>
  String(key || "")
    .trim()
    .toLowerCase();

/**
 * Converts legacy `variantDetails` (`color -> sizes[]`) into the canonical
 * `{ variantAttributes, variants }` shape for seamless UI consumption.
 */
export const legacyToCanonicalVariants = (variantDetails = []) => {
  if (!Array.isArray(variantDetails) || variantDetails.length === 0) {
    return { variantAttributes: [], variants: [] };
  }

  const colorOptions = [];
  const sizeMap = new Map();
  const variants = [];

  for (const v of variantDetails) {
    const colorName = String(v?.color || "").trim();
    if (!colorName) continue;

    colorOptions.push({
      name: colorName,
      slug: sanitizeSlug(colorName),
      value: v.hex || "#000000",
      swatchImage: v.swatchImage ?? null,
      imageGallery: Array.isArray(v.imageGallery)
        ? v.imageGallery.filter(Boolean)
        : [],
    });

    const sizes = Array.isArray(v.sizes) ? v.sizes : [];
    if (sizes.length === 0) {
      const attrs = { color: colorName };
      variants.push({
        variantKey: buildVariantKey(attrs),
        attributes: attrs,
        price: Number(v.price || 0),
        discount:
          Number(v.discount) > 0 && Number(v.discount) < Number(v.price || 0)
            ? Number(v.discount)
            : null,
        stock: Math.max(0, Math.floor(Number(v.stock || 0))),
        sku: v.sku || "",
        image: v.swatchImage || v.imageGallery?.[0] || null,
      });
    } else {
      for (const s of sizes) {
        const sizeName = String(s?.size || "").trim();
        if (!sizeName) continue;
        if (!sizeMap.has(sizeName.toLowerCase())) {
          sizeMap.set(sizeName.toLowerCase(), {
            name: sizeName,
            slug: sanitizeSlug(sizeName),
            value: sizeName,
            swatchImage: null,
            imageGallery: [],
          });
        }
        const attrs = { color: colorName, size: sizeName };
        const priceNum = Number(s.price || 0);
        const discNum = Number(s.discount || 0);
        variants.push({
          variantKey: buildVariantKey(attrs),
          attributes: attrs,
          price: priceNum,
          discount:
            discNum > 0 && (priceNum <= 0 || discNum < priceNum)
              ? discNum
              : null,
          stock: Math.max(0, Math.floor(Number(s.stock || 0))),
          sku: s.sku || "",
          image: v.swatchImage || v.imageGallery?.[0] || null,
        });
      }
    }
  }

  const variantAttributes = [];
  if (colorOptions.length > 0) {
    variantAttributes.push({
      slug: "color",
      name: "Color",
      displayType: "color",
      hasMedia: true,
      options: colorOptions,
    });
  }
  if (sizeMap.size > 0) {
    variantAttributes.push({
      slug: "size",
      name: "Size",
      displayType: "button",
      hasMedia: false,
      options: Array.from(sizeMap.values()),
    });
  }

  return { variantAttributes, variants };
};

/**
 * Normalizes any product (canonical `variants`, legacy `variantDetails`, or simple)
 * into a single consistent structure.
 */
export const normalizeProductVariants = (product) => {
  if (!product) {
    return {
      hasVariants: false,
      variantAttributes: [],
      variants: [],
      totalStock: 0,
    };
  }

  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const variantAttributes = Array.isArray(product.variantAttributes)
      ? product.variantAttributes
      : [];
    const totalStock = product.variants.reduce(
      (sum, v) => sum + Math.max(0, Number(v?.stock || 0)),
      0,
    );
    return {
      hasVariants: true,
      variantAttributes,
      variants: product.variants,
      totalStock,
    };
  }

  if (
    Array.isArray(product.variantDetails) &&
    product.variantDetails.length > 0
  ) {
    const { variantAttributes, variants } = legacyToCanonicalVariants(
      product.variantDetails,
    );
    const totalStock = variants.reduce(
      (sum, v) => sum + Math.max(0, Number(v?.stock || 0)),
      0,
    );
    return {
      hasVariants: variants.length > 0,
      variantAttributes,
      variants,
      totalStock,
    };
  }

  return {
    hasVariants: false,
    variantAttributes: [],
    variants: [],
    totalStock: Math.max(0, Number(product.stock || 0)),
  };
};

export const getProductTotalStock = (product) => {
  if (typeof product?.computedTotalStock === "number") {
    return product.computedTotalStock;
  }
  return normalizeProductVariants(product).totalStock;
};

/**
 * Computes consistent pricing for a specific variant or a simple product.
 * Never leaks base `product.discount` into a variant whose own `discount` is null.
 */
export const getVariantPricing = (variant, product) => {
  if (variant) {
    const regularPrice =
      Number(variant.price) > 0
        ? Number(variant.price)
        : Number(product?.price || 0);
    const rawDiscount = Number(variant.discount || 0);
    const hasDiscount = rawDiscount > 0 && rawDiscount < regularPrice;
    return {
      regularPrice,
      discountPrice: hasDiscount ? rawDiscount : 0,
      effectivePrice: hasDiscount ? rawDiscount : regularPrice,
      hasDiscount,
      discountPct: hasDiscount
        ? Math.round(((regularPrice - rawDiscount) / regularPrice) * 100)
        : 0,
    };
  }

  const regularPrice = Number(product?.price || 0);
  const rawDiscount = Number(product?.discount || 0);
  const hasDiscount = rawDiscount > 0 && rawDiscount < regularPrice;
  return {
    regularPrice,
    discountPrice: hasDiscount ? rawDiscount : 0,
    effectivePrice: hasDiscount ? rawDiscount : regularPrice,
    hasDiscount,
    discountPct: hasDiscount
      ? Math.round(((regularPrice - rawDiscount) / regularPrice) * 100)
      : 0,
  };
};

/**
 * Resolves representative display image, stock status, and pricing for cards & search.
 * Correctly handles simple products, Size-only, Color-only, Color+Size, and custom attributes.
 */
export const getProductCardSummary = (product) => {
  const { hasVariants, variantAttributes, variants, totalStock } =
    normalizeProductVariants(product);

  const isOutOfStock = totalStock <= 0;

  if (!hasVariants) {
    const pricing = getVariantPricing(null, product);
    return {
      hasVariants: false,
      isOutOfStock,
      totalStock,
      ...pricing,
      image: product?.productImages?.[0] || "/assets/oiki-logo.svg",
    };
  }

  const firstInStock = variants.find((v) => Number(v.stock || 0) > 0);
  const representative = firstInStock || variants[0];
  const pricing = getVariantPricing(representative, product);

  // Pick swatch or gallery image from representative variant's media-enabled attributes
  let image = representative?.image || null;
  if (!image && representative?.attributes) {
    for (const attr of variantAttributes) {
      const val = representative.attributes[attr.slug];
      if (!val) continue;
      const opt = (attr.options || []).find(
        (o) => o.name?.toLowerCase() === val.toLowerCase(),
      );
      if (opt?.swatchImage || opt?.imageGallery?.[0]) {
        image = opt.swatchImage || opt.imageGallery[0];
        break;
      }
    }
  }
  if (!image) {
    image = product?.productImages?.[0] || "/assets/oiki-logo.svg";
  }

  return {
    hasVariants: true,
    isOutOfStock,
    totalStock,
    ...pricing,
    image,
  };
};

/**
 * Resolves the active gallery image array for a selected attribute combination.
 */
export const resolveGalleryForSelection = (
  product,
  variantAttributes = [],
  selectedAttributes = {},
  activeVariant = null,
) => {
  if (activeVariant?.image && typeof activeVariant.image === "string") {
    // Prefer full option gallery first, then fall back to variant image
  }

  // Prioritize color or any attribute that has media attached
  const mediaAttrs = [
    ...variantAttributes.filter((a) => a.slug === "color"),
    ...variantAttributes.filter((a) => a.slug !== "color" && a.hasMedia),
    ...variantAttributes.filter((a) => a.slug !== "color" && !a.hasMedia),
  ];

  for (const attr of mediaAttrs) {
    const chosen = selectedAttributes?.[attr.slug];
    if (!chosen) continue;
    const opt = (attr.options || []).find(
      (o) => o.name?.toLowerCase() === chosen.toLowerCase(),
    );
    if (Array.isArray(opt?.imageGallery) && opt.imageGallery.length > 0) {
      return opt.imageGallery;
    }
  }

  if (activeVariant?.image) {
    return [activeVariant.image, ...(product?.productImages || [])].filter(
      (url, idx, arr) => Boolean(url) && arr.indexOf(url) === idx,
    );
  }

  return Array.isArray(product?.productImages) ? product.productImages : [];
};

/**
 * Resolves a single thumbnail image for a selected variant (used when adding to cart).
 */
export const resolveVariantThumbnail = (
  product,
  variantAttributes = [],
  selectedAttributes = {},
  activeVariant = null,
) => {
  if (activeVariant?.image) return activeVariant.image;

  for (const attr of variantAttributes) {
    const chosen = selectedAttributes?.[attr.slug];
    if (!chosen) continue;
    const opt = (attr.options || []).find(
      (o) => o.name?.toLowerCase() === chosen.toLowerCase(),
    );
    if (opt?.swatchImage) return opt.swatchImage;
    if (opt?.imageGallery?.[0]) return opt.imageGallery[0];
  }

  return product?.productImages?.[0] || "/assets/oiki-logo.svg";
};

/**
 * Formats variant attributes into clean `{ label, value }` pairs for Cart, Orders,
 * Invoices, and Low Stock displays. Returns `[]` for simple products.
 */
export const getVariantDisplayPairs = (item = {}) => {
  if (item?.variantAttributes && typeof item.variantAttributes === "object") {
    const pairs = Object.entries(item.variantAttributes)
      .filter(([, val]) => Boolean(val))
      .map(([slug, val]) => ({
        slug,
        label: capitalizeLabel(slug),
        value: String(val),
      }));
    if (pairs.length > 0) return pairs;
  }

  const pairs = [];
  if (item?.color) {
    pairs.push({ slug: "color", label: "Color", value: String(item.color) });
  }
  if (item?.size) {
    pairs.push({ slug: "size", label: "Size", value: String(item.size) });
  }
  return pairs;
};

export const formatVariantSummaryText = (item = {}, separator = " · ") => {
  const pairs = getVariantDisplayPairs(item);
  return pairs.map((p) => `${p.label}: ${p.value}`).join(separator);
};

/**
 * Generates Cartesian product combinations for selected `variantAttributes`,
 * preserving any existing user-entered price, discount, stock, sku, and image.
 */
export const generateVariantCombinations = (
  variantAttributes = [],
  existingVariants = [],
  defaults = { price: "", discount: "", stock: "" },
) => {
  const activeAttrs = variantAttributes.filter(
    (attr) => Array.isArray(attr?.options) && attr.options.length > 0,
  );
  if (activeAttrs.length === 0) return [];

  const existingByKey = new Map();
  for (const v of existingVariants || []) {
    const key = normalizeVariantKeyLower(
      v?.variantKey || buildVariantKey(v?.attributes || {}),
    );
    if (key) existingByKey.set(key, v);
  }

  let combos = [{}];
  for (const attr of activeAttrs) {
    const nextCombos = [];
    for (const combo of combos) {
      for (const opt of attr.options) {
        nextCombos.push({ ...combo, [attr.slug]: opt.name });
      }
    }
    combos = nextCombos;
  }

  return combos.map((attributes) => {
    const variantKey = buildVariantKey(attributes);
    const prev = existingByKey.get(normalizeVariantKeyLower(variantKey));
    if (prev) {
      return {
        ...prev,
        variantKey,
        attributes,
      };
    }
    return {
      variantKey,
      attributes,
      price: defaults.price ?? "",
      discount: defaults.discount ?? "",
      stock: defaults.stock ?? "",
      sku: "",
      image: null,
    };
  });
};
