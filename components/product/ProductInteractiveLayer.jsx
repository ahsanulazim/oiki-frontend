"use client";

import { useState, useMemo, useContext, useRef, useEffect } from "react";
import ProductImages from "./ProductImages";
import { FaHeart, FaRegHeart, FaStar } from "react-icons/fa6";
import { LuRuler } from "react-icons/lu";
import TrustBadges from "./TrustBadges";
import SizeGuideModal from "./SizeGuideModal";
import { MyContext } from "@/context/MyProvider";
import { toast } from "react-toastify";
import { useRouter } from "next/navigation";
import { extractMetaUserData, trackViewContent } from "@/lib/metaPixel";
import {
  buildVariantKey,
  getVariantPricing,
  normalizeProductVariants,
  normalizeVariantKeyLower,
  resolveGalleryForSelection,
  resolveVariantThumbnail,
} from "@/lib/variantUtils";

const ProductInteractiveLayer = ({ product }) => {
  const router = useRouter();
  const sizeGuideRef = useRef(null);

  const { hasVariants, variantAttributes, variants } = useMemo(
    () => normalizeProductVariants(product),
    [product],
  );

  const initialVariant = useMemo(() => {
    if (!hasVariants) return null;
    return variants.find((v) => Number(v.stock || 0) > 0) || variants[0];
  }, [hasVariants, variants]);

  const [selectionState, setSelectionState] = useState({
    productId: product?._id || null,
    attributes: initialVariant?.attributes || {},
    quantity: 1,
  });

  const selectedAttributes = useMemo(
    () =>
      selectionState.productId === (product?._id || null)
        ? selectionState.attributes
        : initialVariant?.attributes || {},
    [selectionState.productId, selectionState.attributes, product?._id, initialVariant?.attributes],
  );

  const rawQuantity =
    selectionState.productId === (product?._id || null)
      ? selectionState.quantity
      : 1;

  const setSelectedAttributes = (nextAttrs) => {
    setSelectionState((prev) => ({
      ...prev,
      productId: product?._id || null,
      attributes: nextAttrs,
    }));
  };

  const setQuantity = (nextQty) => {
    setSelectionState((prev) => ({
      ...prev,
      productId: product?._id || null,
      quantity: nextQty,
    }));
  };

  const activeVariant = useMemo(() => {
    if (!hasVariants) return null;
    const key = normalizeVariantKeyLower(buildVariantKey(selectedAttributes));
    return (
      variants.find((v) => normalizeVariantKeyLower(v.variantKey) === key) ||
      null
    );
  }, [hasVariants, variants, selectedAttributes]);

  const currentStock = hasVariants
    ? Number(activeVariant?.stock || 0)
    : Number(product?.stock || 0);

  const quantity =
    currentStock > 0
      ? Math.min(Math.max(rawQuantity, 1), currentStock)
      : 1;

  const {
    regularPrice: displayRegularPrice,
    discountPrice: displaySalePrice,
    effectivePrice,
  } = useMemo(
    () => getVariantPricing(hasVariants ? activeVariant || variants[0] : null, product),
    [hasVariants, activeVariant, variants, product],
  );

  const activeGallery = useMemo(
    () =>
      resolveGalleryForSelection(
        product,
        variantAttributes,
        selectedAttributes,
        activeVariant,
      ),
    [product, variantAttributes, selectedAttributes, activeVariant],
  );

  const galleryKey = useMemo(
    () => `${product?._id || "p"}-${activeGallery.join("|")}`,
    [product?._id, activeGallery],
  );

  /**
   * Smart option selection: if choosing `optionName` for `attrSlug` makes the
   * exact current combo unavailable or out-of-stock, automatically pivots to
   * the best matching in-stock (or existing) variant for that chosen option.
   */
  const handleSelectOption = (attrSlug, optionName) => {
    const candidate = { ...selectedAttributes, [attrSlug]: optionName };
    const candidateKey = normalizeVariantKeyLower(buildVariantKey(candidate));
    const exactMatch = variants.find(
      (v) => normalizeVariantKeyLower(v.variantKey) === candidateKey,
    );

    if (exactMatch && Number(exactMatch.stock || 0) > 0) {
      setSelectedAttributes(exactMatch.attributes);
      setQuantity(1);
      return;
    }

    // Look for any in-stock variant that includes the newly clicked option
    const matchingVariants = variants.filter(
      (v) =>
        String(v.attributes?.[attrSlug] || "").toLowerCase() ===
        String(optionName || "").toLowerCase(),
    );
    const inStockFallback = matchingVariants.find(
      (v) => Number(v.stock || 0) > 0,
    );

    if (inStockFallback) {
      setSelectedAttributes(inStockFallback.attributes);
    } else if (exactMatch) {
      setSelectedAttributes(exactMatch.attributes);
    } else if (matchingVariants[0]) {
      setSelectedAttributes(matchingVariants[0].attributes);
    } else {
      setSelectedAttributes(candidate);
    }
    setQuantity(1);
  };

  /**
   * Checks whether an option for `attrSlug` has any available stock (either
   * combined with other currently selected attributes, or overall for the primary attribute).
   */
  const getOptionAvailability = (attrIndex, attrSlug, optionName) => {
    const lowerOpt = String(optionName || "").toLowerCase();

    if (attrIndex === 0) {
      // Primary attribute: check if ANY variant with this option has stock
      const matching = variants.filter(
        (v) => String(v.attributes?.[attrSlug] || "").toLowerCase() === lowerOpt,
      );
      return {
        exists: matching.length > 0,
        inStock: matching.some((v) => Number(v.stock || 0) > 0),
      };
    }

    // Secondary attributes: check matching against previously selected attributes
    const priorAttrs = variantAttributes.slice(0, attrIndex);
    const matching = variants.filter((v) => {
      if (String(v.attributes?.[attrSlug] || "").toLowerCase() !== lowerOpt) {
        return false;
      }
      return priorAttrs.every((prior) => {
        const chosen = selectedAttributes?.[prior.slug];
        if (!chosen) return true;
        return (
          String(v.attributes?.[prior.slug] || "").toLowerCase() ===
          String(chosen).toLowerCase()
        );
      });
    });

    return {
      exists: matching.length > 0,
      inStock: matching.some((v) => Number(v.stock || 0) > 0),
    };
  };

  const handleQtyChange = (val) => {
    if (val < 1) setQuantity(1);
    else if (currentStock > 0 && val > currentStock) setQuantity(currentStock);
    else setQuantity(val);
  };

  const { addToCart, isInWishlist, toggleWishlist, newUser } =
    useContext(MyContext);
  const wishlisted = isInWishlist ? isInWishlist(product?._id) : false;

  const viewedProductIdRef = useRef(null);
  useEffect(() => {
    if (!product?._id || viewedProductIdRef.current === product._id) return;
    viewedProductIdRef.current = product._id;

    trackViewContent(product, {
      price: effectivePrice,
      userData: extractMetaUserData(newUser),
    });
  }, [product, effectivePrice, newUser]);

  const validateCartSelection = () => {
    if (hasVariants) {
      for (const attr of variantAttributes) {
        if (!selectedAttributes?.[attr.slug]) {
          toast.error(`Please select a ${attr.name.toLowerCase()}`);
          return false;
        }
      }
      if (!activeVariant) {
        toast.error("This combination is not available");
        return false;
      }
    }
    if (currentStock <= 0 || quantity > currentStock) {
      toast.error("Out of stock");
      return false;
    }
    return true;
  };

  const buildCartVariantArg = () => {
    if (!hasVariants || !activeVariant) return null;
    const thumbnail = resolveVariantThumbnail(
      product,
      variantAttributes,
      selectedAttributes,
      activeVariant,
    );
    return {
      variantKey: activeVariant.variantKey,
      attributes: activeVariant.attributes,
      color: activeVariant.attributes?.color || null,
      size: activeVariant.attributes?.size || null,
      price: effectivePrice,
      stock: currentStock,
      image: thumbnail,
    };
  };

  const handleAddToCart = () => {
    if (!validateCartSelection()) return;
    const result = addToCart(product, buildCartVariantArg(), quantity);
    if (result) {
      toast.success("Added to cart");
    }
  };

  const handleBuyNow = () => {
    if (!validateCartSelection()) return;
    const result = addToCart(product, buildCartVariantArg(), quantity);
    if (result) {
      toast.success("Added to cart");
      router.push("/cart/checkout");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 w-full mt-6">
      {/* LEFT BLOCK: Dynamic Product Image Slider */}
      <div className="lg:col-span-5 w-full">
        <ProductImages
          product={product}
          images={activeGallery}
          galleryKey={galleryKey}
        />
      </div>

      {/* RIGHT BLOCK: Dynamic Interactive Control Panel */}
      <div className="lg:col-span-7">
        {(product?.isBestSeller || product?.isFeatured) && (
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {product?.isBestSeller && (
              <div className="badge badge-success badge-soft">
                <FaStar /> Best Seller
              </div>
            )}
            {product?.isFeatured && (
              <div className="badge badge-warning badge-soft">
                <FaStar /> Featured
              </div>
            )}
          </div>
        )}
        <h1 className="font-bold text-2xl lg:text-4xl">
          {product?.productName}
        </h1>

        {/* PRICE DISPLAY BLOCK */}
        <div>
          {displaySalePrice > 0 ? (
            <div className="flex items-baseline gap-3">
              <span className="font-bold text-2xl lg:text-3xl text-main">
                <span className="font-hind-siliguri">৳</span>
                {displaySalePrice}
              </span>
              <span className="line-through text-sm opacity-50">
                <span className="font-hind-siliguri">৳</span>
                {displayRegularPrice}
              </span>
            </div>
          ) : (
            <span className="font-bold text-2xl lg:text-3xl text-main">
              <span className="font-hind-siliguri">৳</span>
              {displayRegularPrice}
            </span>
          )}
        </div>

        <div className="bg-base-100 p-4 xs:p-5 rounded-box shadow-xs h-fit my-5">
          {hasVariants && (
            <div className="space-y-4">
              {variantAttributes.map((attr, attrIndex) => {
                const isVisualSwatch =
                  attr.displayType === "color" ||
                  attr.slug === "color" ||
                  (attr.options || []).some((o) => Boolean(o.swatchImage));
                const isSizeAttr = attr.slug === "size";
                const currentChoice = selectedAttributes?.[attr.slug] || "";

                return (
                  <div key={attr.slug}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm flex items-center gap-1">
                        {attr.name}:{" "}
                        <span className="text-neutral-400 font-normal">
                          {currentChoice || "Select"}
                        </span>
                      </h3>
                      {isSizeAttr && (
                        <button
                          type="button"
                          onClick={() => sizeGuideRef.current?.showModal()}
                          className="btn btn-ghost btn-xs text-main gap-1 hover:underline"
                        >
                          <LuRuler className="text-sm" /> Size Guide
                        </button>
                      )}
                    </div>

                    {isVisualSwatch ? (
                      <div className="flex flex-wrap items-center gap-3 mt-2">
                        {(attr.options || []).map((opt) => {
                          const isSelected =
                            currentChoice.toLowerCase() ===
                            opt.name.toLowerCase();
                          const { inStock } = getOptionAvailability(
                            attrIndex,
                            attr.slug,
                            opt.name,
                          );

                          return (
                            <button
                              key={opt.name}
                              type="button"
                              onClick={() =>
                                handleSelectOption(attr.slug, opt.name)
                              }
                              title={`${opt.name}${inStock ? "" : " (Out of Stock)"}`}
                              className="cursor-pointer relative"
                            >
                              <div
                                className={`size-12 rounded-lg overflow-hidden border-2 transition-all ${
                                  isSelected
                                    ? "border-main ring-2 ring-main/25"
                                    : "border-base-300 hover:border-base-content/40"
                                } ${!inStock ? "opacity-45" : ""}`}
                              >
                                {opt.swatchImage ? (
                                  <img
                                    src={opt.swatchImage}
                                    alt={opt.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div
                                    className="w-full h-full"
                                    style={{
                                      backgroundColor: opt.value || "#000000",
                                    }}
                                  />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        {(attr.options || []).map((opt) => {
                          const isSelected =
                            currentChoice.toLowerCase() ===
                            opt.name.toLowerCase();
                          const { exists, inStock } = getOptionAvailability(
                            attrIndex,
                            attr.slug,
                            opt.name,
                          );
                          const isDisabled = !exists || !inStock;

                          return (
                            <button
                              key={opt.name}
                              type="button"
                              disabled={isDisabled}
                              onClick={() =>
                                handleSelectOption(attr.slug, opt.name)
                              }
                              className={`btn btn-sm min-w-10 px-3 rounded-box transition-all ${
                                isDisabled
                                  ? "btn-disabled line-through opacity-50"
                                  : isSelected
                                    ? "btn-main"
                                    : "btn-outline"
                              }`}
                            >
                              {opt.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* STOCK & QUANTITY CONTROLS */}
          <div
            className={
              hasVariants ? "my-4 pt-3 border-t border-base-300" : "my-2"
            }
          >
            <p className="text-sm">
              Availability:{" "}
              {currentStock > 0 ? (
                <span className="badge badge-success badge-sm font-bold text-white">
                  {currentStock} Items In Stock
                </span>
              ) : (
                <span className="badge badge-error badge-sm font-bold text-white">
                  Out of Stock
                </span>
              )}
            </p>

            {currentStock > 0 && (
              <div className="my-4 flex items-center gap-3">
                <span className="text-sm font-bold">Quantity:</span>
                <div className="join border border-base-300 rounded-box bg-base-100">
                  <button
                    type="button"
                    disabled={quantity <= 1}
                    onClick={() => handleQtyChange(quantity - 1)}
                    className="btn btn-sm btn-ghost join-item"
                  >
                    -
                  </button>
                  <span className="px-4 py-1 flex items-center font-semibold text-sm">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= currentStock}
                    onClick={() => handleQtyChange(quantity + 1)}
                    className="btn btn-sm btn-ghost join-item"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ACTION TRIGGER BUNDLES */}
          <div className="flex gap-3 mt-5">
            <button
              type="button"
              disabled={currentStock === 0}
              onClick={handleAddToCart}
              className={`btn ${
                currentStock === 0 ? "btn-disabled" : "btn-neutral"
              } flex-1`}
            >
              Add to Cart
            </button>
            <button
              type="button"
              disabled={currentStock === 0}
              className={`btn ${currentStock === 0 ? "btn-disabled" : "btn-main"} flex-1`}
              onClick={handleBuyNow}
            >
              Buy Now
            </button>
            <button
              type="button"
              onClick={() => toggleWishlist?.(product)}
              className={`btn btn-square ${
                wishlisted ? "btn-error btn-soft" : "btn-outline"
              }`}
              title={wishlisted ? "Remove from Wishlist" : "Save to Wishlist"}
            >
              {wishlisted ? (
                <FaHeart className="text-error size-5" />
              ) : (
                <FaRegHeart className="size-5" />
              )}
            </button>
          </div>
        </div>
        <TrustBadges />
      </div>

      {/* Size Guide Modal */}
      <SizeGuideModal ref={sizeGuideRef} category={product?.category} />
    </div>
  );
};

export default ProductInteractiveLayer;
