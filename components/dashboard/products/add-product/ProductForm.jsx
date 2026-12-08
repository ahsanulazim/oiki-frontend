"use client";

import { useState, useEffect, useContext, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  LuArrowLeft,
  LuArrowRight,
  LuCheck,
  LuCircleAlert,
  LuCloudUpload,
  LuGripVertical,
  LuLock,
  LuLockOpen,
  LuRefreshCw,
  LuStar,
  LuX,
} from "react-icons/lu";
import Variations from "./Variations";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  checkProductSlug,
  createProduct,
  getCloudinaryUploadSignature,
  updateProduct,
  uploadImageToCloudinary,
} from "@/api/productApi";
import { toast } from "react-toastify";
import Editor from "./Editor";
import { MyContext } from "@/context/MyProvider";
import { useRouter } from "next/navigation";
import { normalizeProductVariants } from "@/lib/variantUtils";

const sanitizeSlug = (val = "") =>
  String(val)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const parseOptionalNumber = (value) => {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  return Number.isFinite(num) ? num : "";
};

const isPendingUpload = (item) =>
  Boolean(item && typeof item === "object" && item.file instanceof File);

const getImagePreviewSrc = (item) => {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") return item.preview || "";
  return "";
};

const revokeImagePreview = (item) => {
  if (
    item &&
    typeof item === "object" &&
    typeof item.preview === "string" &&
    item.preview.startsWith("blob:")
  ) {
    URL.revokeObjectURL(item.preview);
  }
};

const ProductForm = ({ ref, setIsPending, initialData }) => {
  const isEditMode = Boolean(initialData?._id);
  const router = useRouter();
  const pendingBlobsRef = useRef([]);

  const initialNormalized = normalizeProductVariants(initialData);
  const [variantErrors, setVariantErrors] = useState({});

  const {
    register,
    reset,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    getValues,
    formState,
  } = useForm({
    defaultValues: {
      productName: initialData?.productName || "",
      slug: initialData?.slug || "",
      productDescription: initialData?.productDescription || "",
      price: initialData?.price ?? "",
      discount: initialData?.discount ?? "",
      sku: initialData?.sku || "",
      stock: initialData?.stock ?? "",
      category: initialData?.category || "",
      status: initialData?.status || "published",
      isFeatured: Boolean(initialData?.isFeatured),
      isBestSeller: Boolean(initialData?.isBestSeller),
      returnPolicy: initialData?.returnPolicy || "",
      fabricCare: initialData?.fabricCare || "",
      metaTitle: initialData?.metaTitle || "",
      metaDescription: initialData?.metaDescription || "",
      tags: Array.isArray(initialData?.tags) ? initialData.tags : [],
      productImages: initialData?.productImages || [],
      variantAttributes: initialNormalized.variantAttributes,
      variants: initialNormalized.variants,
    },
  });
  const { errors, isSubmitted, isDirty } = formState;

  const queryClient = useQueryClient();
  const [variationKey, setVariationKey] = useState(0);
  const { categories, categoriesLoading, categoriesError } =
    useContext(MyContext);

  const [images, setImages] = useState(initialData?.productImages || []);
  const [tags, setTags] = useState(
    Array.isArray(initialData?.tags) ? initialData.tags : [],
  );
  const [tagInput, setTagInput] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [draggedImageIdx, setDraggedImageIdx] = useState(null);

  // Slug auto-generation & edit lock state
  const [slugAutoMode, setSlugAutoMode] = useState(!isEditMode);
  const [slugLocked, setSlugLocked] = useState(isEditMode);
  const [slugCheckResult, setSlugCheckResult] = useState({
    state: "idle", // idle | available | taken | error
    checkedSlug: "",
  });

  // Upload progress state for direct Cloudinary uploads
  const [uploadState, setUploadState] = useState({
    uploading: false,
    completed: 0,
    total: 0,
  });

  const [
    watchedName,
    watchedSlug,
    watchedPrice,
    watchedSalePrice,
    watchedVariants,
    watchedCategory,
    watchedMetaTitle,
    watchedMetaDescription,
  ] = useWatch({
    control,
    name: [
      "productName",
      "slug",
      "price",
      "discount",
      "variants",
      "category",
      "metaTitle",
      "metaDescription",
    ],
  });

  const regularPriceNum = Number(watchedPrice);
  const salePriceNum = Number(watchedSalePrice);
  const hasValidSale =
    regularPriceNum > 0 && salePriceNum > 0 && salePriceNum < regularPriceNum;
  const discountPercent = hasValidSale
    ? Math.round(((regularPriceNum - salePriceNum) / regularPriceNum) * 100)
    : 0;

  const hasVariants =
    Array.isArray(watchedVariants) && watchedVariants.length > 0;
  const totalVariantStock = hasVariants
    ? watchedVariants.reduce((sum, v) => sum + Number(v?.stock || 0), 0)
    : 0;

  const cleanWatchedSlug = sanitizeSlug(watchedSlug || "");
  const shouldCheckSlug =
    Boolean(cleanWatchedSlug) &&
    (!isEditMode || cleanWatchedSlug !== initialData?.slug);

  const slugStatus = !shouldCheckSlug
    ? { state: "idle", checkedSlug: cleanWatchedSlug }
    : slugCheckResult.checkedSlug === cleanWatchedSlug
      ? slugCheckResult
      : { state: "checking", checkedSlug: cleanWatchedSlug };

  // Revoke any object URLs created by this form when unmounting
  useEffect(() => {
    const blobs = pendingBlobsRef.current;
    return () => {
      blobs.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Auto-generate slug from Product Name while auto mode is active
  useEffect(() => {
    if (!slugAutoMode || slugLocked) return;
    const generated = sanitizeSlug(watchedName || "");
    if (generated !== (watchedSlug || "")) {
      setValue("slug", generated, { shouldValidate: isSubmitted });
    }
  }, [watchedName, slugAutoMode, slugLocked, watchedSlug, setValue, isSubmitted]);

  // Debounced live slug availability check
  useEffect(() => {
    if (!shouldCheckSlug) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await checkProductSlug({
          slug: cleanWatchedSlug,
          excludeId: initialData?._id,
        });
        if (cancelled) return;
        if (res.available) {
          setSlugCheckResult({
            state: "available",
            checkedSlug: cleanWatchedSlug,
          });
          if (errors.slug?.type === "manual") {
            clearErrors("slug");
          }
        } else {
          setSlugCheckResult({
            state: "taken",
            checkedSlug: cleanWatchedSlug,
          });
        }
      } catch {
        if (!cancelled) {
          setSlugCheckResult({
            state: "error",
            checkedSlug: cleanWatchedSlug,
          });
        }
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    shouldCheckSlug,
    cleanWatchedSlug,
    initialData?._id,
    clearErrors,
    errors.slug?.type,
  ]);

  const mutation = useMutation({
    mutationFn: (data) =>
      isEditMode
        ? updateProduct({ id: initialData._id, productData: data })
        : createProduct(data),
    onSuccess: (response, submittedData) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["adminProducts"] });

      // Revoke any local preview URLs after save succeeds
      pendingBlobsRef.current.forEach((url) => URL.revokeObjectURL(url));
      pendingBlobsRef.current = [];

      if (isEditMode) {
        queryClient.invalidateQueries({
          queryKey: ["product", initialData.slug],
        });
        if (submittedData?.slug && submittedData.slug !== initialData.slug) {
          queryClient.invalidateQueries({
            queryKey: ["product", submittedData.slug],
          });
        }
        toast.success(response?.message || "Product updated successfully");
        router.push("/dashboard/products");
      } else {
        toast.success(response?.message || "Product created successfully");
        reset({
          productName: "",
          slug: "",
          productDescription: "",
          price: "",
          discount: "",
          sku: "",
          stock: "",
          category: "",
          status: "published",
          isFeatured: false,
          isBestSeller: false,
          returnPolicy: "",
          fabricCare: "",
          metaTitle: "",
          metaDescription: "",
          tags: [],
          productImages: [],
          variantAttributes: [],
          variants: [],
        });
        setImages([]);
        setTags([]);
        setTagInput("");
        setVariantErrors({});
        setSlugAutoMode(true);
        setSlugCheckResult({ state: "idle", checkedSlug: "" });
        setVariationKey((prev) => prev + 1);
      }
    },
    onError: (error) => {
      const serverMsg = error?.response?.data?.message || error?.message;
      toast.error(
        serverMsg ||
          (isEditMode
            ? "Failed to update product"
            : "Failed to create product"),
      );
    },
  });

  const isBusy = uploadState.uploading || mutation.isPending;

  useEffect(() => {
    if (setIsPending) {
      setIsPending(isBusy);
    }
  }, [isBusy, setIsPending]);

  // Warn admin before leaving page with unsaved edits
  useEffect(() => {
    if (!isDirty || isBusy) return;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, isBusy]);

  const clearVariantError = (variantKey, field) => {
    setVariantErrors((prev) => {
      if (!prev[variantKey]?.[field]) return prev;
      const nextRow = { ...prev[variantKey] };
      delete nextRow[field];
      const next = { ...prev };
      if (Object.keys(nextRow).length === 0) {
        delete next[variantKey];
      } else {
        next[variantKey] = nextRow;
      }
      return next;
    });
  };

  const validateCanonicalVariants = (rawAttrs = [], rawVariants = []) => {
    if (rawAttrs.length === 0 && rawVariants.length === 0) {
      setVariantErrors({});
      return true;
    }

    for (const attr of rawAttrs) {
      if (!Array.isArray(attr.options) || attr.options.length === 0) {
        toast.warning(
          `Select at least one option for "${attr.name}" or remove the attribute.`,
        );
        return false;
      }
    }

    if (rawVariants.length === 0) {
      toast.warning(
        "Add at least one variant combination (or remove all attributes for a simple product).",
      );
      return false;
    }

    const nextErrors = {};
    for (const v of rawVariants) {
      const rowErr = {};
      const reg = Number(v.price);
      if (v.price === "" || v.price === null || v.price === undefined || !Number.isFinite(reg) || reg <= 0) {
        rowErr.price = "Must be > 0";
      }
      if (v.discount !== "" && v.discount !== null && v.discount !== undefined) {
        const sale = Number(v.discount);
        if (!Number.isFinite(sale) || sale < 0) {
          rowErr.discount = "Cannot be negative";
        } else if (sale > 0 && reg > 0 && sale >= reg) {
          rowErr.discount = "Must be < Regular Price";
        }
      }
      if (v.stock !== "" && v.stock !== null && v.stock !== undefined) {
        const st = Number(v.stock);
        if (!Number.isFinite(st) || st < 0 || !Number.isInteger(st)) {
          rowErr.stock = "Whole number >= 0";
        }
      }
      if (Object.keys(rowErr).length > 0) {
        nextErrors[v.variantKey] = rowErr;
      }
    }

    setVariantErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.warning("Please fix the highlighted variant pricing/stock errors.");
      setTimeout(() => {
        const el = document.querySelector(".input-error, [aria-invalid='true']");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return false;
    }
    return true;
  };

  const onSubmit = async (data) => {
    const cleanSlug = sanitizeSlug(data.slug);
    if (!cleanSlug) {
      setError("slug", {
        type: "manual",
        message: "Slug must contain letters or numbers",
      });
      return;
    }

    const rawVariantAttributes = Array.isArray(data.variantAttributes)
      ? data.variantAttributes
      : [];
    const rawVariants = Array.isArray(data.variants) ? data.variants : [];

    // Validate variants BEFORE uploading images to Cloudinary
    if (!validateCanonicalVariants(rawVariantAttributes, rawVariants)) {
      return;
    }

    // Verify slug availability BEFORE uploading images to Cloudinary
    if (!isEditMode || cleanSlug !== initialData?.slug) {
      try {
        const slugCheck = await checkProductSlug({
          slug: cleanSlug,
          excludeId: initialData?._id,
        });
        if (!slugCheck.available) {
          setError("slug", {
            type: "manual",
            message: `Slug "${cleanSlug}" is already in use by another product`,
          });
          setSlugCheckResult({ state: "taken", checkedSlug: cleanSlug });
          toast.error(`Slug "${cleanSlug}" is already taken.`);
          return;
        }
      } catch {
        // Proceed and let backend validate uniqueness
      }
    }

    // Count all pending direct-to-Cloudinary File uploads
    const productImageItems = Array.isArray(images) ? images : [];
    let pendingCount = productImageItems.filter(isPendingUpload).length;
    rawVariantAttributes.forEach((attr) => {
      (attr.options || []).forEach((opt) => {
        if (isPendingUpload(opt.swatchImage)) pendingCount += 1;
        if (Array.isArray(opt.imageGallery)) {
          pendingCount += opt.imageGallery.filter(isPendingUpload).length;
        }
      });
    });
    rawVariants.forEach((v) => {
      if (isPendingUpload(v.image)) pendingCount += 1;
    });

    let uploadedProductImages = [];
    let uploadedVariantAttributes = rawVariantAttributes;
    let uploadedVariants = rawVariants;

    try {
      let signatureData = null;
      if (pendingCount > 0) {
        setUploadState({ uploading: true, completed: 0, total: pendingCount });
        signatureData = await getCloudinaryUploadSignature();
      }

      const resolveImage = async (item) => {
        if (!item) return "";
        if (typeof item === "string") return item;
        if (isPendingUpload(item)) {
          const url = await uploadImageToCloudinary(item.file, signatureData);
          setUploadState((prev) => ({
            ...prev,
            completed: prev.completed + 1,
          }));
          return url;
        }
        return "";
      };

      uploadedProductImages = (
        await Promise.all(productImageItems.map(resolveImage))
      ).filter(Boolean);

      uploadedVariantAttributes = await Promise.all(
        rawVariantAttributes.map(async (attr) => ({
          slug: attr.slug,
          name: attr.name,
          displayType: attr.displayType || (attr.slug === "color" ? "color" : "button"),
          hasMedia: Boolean(attr.hasMedia || attr.slug === "color"),
          options: await Promise.all(
            (attr.options || []).map(async (opt) => {
              const swatchUrl = opt.swatchImage
                ? (await resolveImage(opt.swatchImage)) || null
                : null;
              const galleryUrls = Array.isArray(opt.imageGallery)
                ? (await Promise.all(opt.imageGallery.map(resolveImage))).filter(
                    Boolean,
                  )
                : [];
              return {
                name: opt.name,
                slug: opt.slug || sanitizeSlug(opt.name),
                value: opt.value || opt.name,
                swatchImage: swatchUrl,
                imageGallery: galleryUrls,
              };
            }),
          ),
        })),
      );

      uploadedVariants = await Promise.all(
        rawVariants.map(async (v) => ({
          variantKey: v.variantKey,
          attributes: v.attributes,
          price: Number(v.price),
          discount:
            v.discount === "" ||
            v.discount === null ||
            v.discount === undefined ||
            Number(v.discount) <= 0
              ? null
              : Number(v.discount),
          stock:
            v.stock === "" || v.stock === null || v.stock === undefined
              ? 0
              : Math.floor(Number(v.stock)),
          sku: (v.sku || "").trim(),
          image: v.image ? (await resolveImage(v.image)) || null : null,
        })),
      );

      // Persist uploaded URLs back into form state immediately so retrying after a save error won't re-upload duplicates
      if (pendingCount > 0) {
        setImages(uploadedProductImages);
        setValue("productImages", uploadedProductImages);
        setValue("variantAttributes", uploadedVariantAttributes);
        setValue("variants", uploadedVariants);
      }
    } catch (uploadErr) {
      setUploadState({ uploading: false, completed: 0, total: 0 });
      toast.error(
        uploadErr?.message || "Failed to upload images. Please try again.",
      );
      return;
    } finally {
      setUploadState({ uploading: false, completed: 0, total: 0 });
    }

    const normalizedPrice = Number(data.price);
    const normalizedDiscount =
      data.discount === "" ||
      data.discount === null ||
      Number(data.discount) <= 0
        ? null
        : Number(data.discount);
    const normalizedStock =
      data.stock === "" || data.stock === null || data.stock === undefined
        ? 0
        : Math.floor(Number(data.stock));

    mutation.mutate({
      productName: data.productName.trim(),
      slug: cleanSlug,
      productDescription: data.productDescription,
      category: data.category,
      sku: (data.sku || "").trim(),
      price: normalizedPrice,
      discount: normalizedDiscount,
      stock: normalizedStock,
      status: data.status || "published",
      isFeatured: Boolean(data.isFeatured),
      isBestSeller: Boolean(data.isBestSeller),
      returnPolicy: (data.returnPolicy || "").trim(),
      fabricCare: (data.fabricCare || "").trim(),
      metaTitle: (data.metaTitle || "").trim(),
      metaDescription: (data.metaDescription || "").trim(),
      tags,
      productImages: uploadedProductImages,
      variantAttributes: uploadedVariantAttributes,
      variants: uploadedVariants,
    });
  };

  const onInvalid = () => {
    toast.warning("Please fix the highlighted errors before saving.");
    const firstErrorEl = document.querySelector(
      ".input-error, .select-error, [aria-invalid='true']",
    );
    if (firstErrorEl) {
      firstErrorEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const addImageFiles = (fileList) => {
    const files = Array.from(fileList || []);
    const validImages = files.filter((file) => file.type?.startsWith("image/"));
    if (validImages.length < files.length) {
      toast.warning("Only image files are supported.");
    }
    if (!validImages.length) return;

    const newEntries = validImages.map((file) => {
      const preview = URL.createObjectURL(file);
      pendingBlobsRef.current.push(preview);
      return { file, preview };
    });

    setImages((prev) => [...prev, ...newEntries]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    addImageFiles(e.dataTransfer.files);
  };

  const handleImageUpload = (e) => {
    addImageFiles(e.target.files);
    e.target.value = "";
  };

  const removeImage = (index) => {
    setImages((prev) => {
      const target = prev[index];
      revokeImagePreview(target);
      return prev.filter((_, i) => i !== index);
    });
  };

  const moveImage = (fromIndex, toIndex) => {
    setImages((prev) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const makeCoverImage = (index) => {
    if (index === 0) return;
    moveImage(index, 0);
  };

  const addTagFromInput = () => {
    const raw = tagInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (!raw.length) return;
    setTags((prev) => {
      const existingLower = new Set(prev.map((t) => t.toLowerCase()));
      const next = [...prev];
      raw.forEach((t) => {
        if (!existingLower.has(t.toLowerCase()) && next.length < 20) {
          existingLower.add(t.toLowerCase());
          next.push(t.slice(0, 40));
        }
      });
      setValue("tags", next, { shouldDirty: true });
      return next;
    });
    setTagInput("");
  };

  const removeTag = (index) => {
    setTags((prev) => {
      const next = prev.filter((_, i) => i !== index);
      setValue("tags", next, { shouldDirty: true });
      return next;
    });
  };

  useEffect(() => {
    register("productImages", {
      validate: (value) =>
        (value && value.length > 0) || "Upload at least one product image",
    });
    register("variantAttributes");
    register("variants");
  }, [register]);

  useEffect(() => {
    setValue("productImages", images, { shouldValidate: isSubmitted });
  }, [images, setValue, isSubmitted]);

  const slugRegistration = register("slug", {
    required: "Product slug is required",
    validate: (v) =>
      sanitizeSlug(v).length > 0 || "Slug must contain letters or numbers",
    onChange: () => {
      if (slugAutoMode) setSlugAutoMode(false);
    },
    onBlur: (e) => {
      const cleaned = sanitizeSlug(e.target.value);
      if (cleaned !== e.target.value) {
        setValue("slug", cleaned, { shouldValidate: true });
      }
    },
  });

  return (
    <form
      ref={ref}
      onSubmit={handleSubmit(onSubmit, onInvalid)}
      className="grid grid-cols-1 lg:grid-cols-3 gap-5"
    >
      {uploadState.uploading && (
        <div className="lg:col-span-3 alert alert-info shadow-sm">
          <span className="loading loading-spinner loading-sm"></span>
          <span>
            Uploading images directly to Cloudinary ({uploadState.completed}/
            {uploadState.total})...
          </span>
        </div>
      )}

      <div className="lg:col-span-2">
        <div className="fieldset bg-base-100 p-5 rounded-box">
          <h2 className="font-bold text-xl">Basic Information</h2>
          <label htmlFor="productName" className="label">
            Product Name<span className="text-red-600">*</span>
          </label>
          <input
            id="productName"
            type="text"
            aria-invalid={Boolean(errors.productName)}
            className={`input w-full ${errors.productName ? "input-error" : ""}`}
            placeholder="Women's Fashionable Kurti"
            {...register("productName", {
              required: "Product name is required",
              validate: (v) =>
                v.trim().length > 0 || "Product name cannot be empty",
            })}
          />
          {errors.productName && (
            <p className="text-red-600 text-sm">{errors.productName.message}</p>
          )}

          <div className="flex items-center justify-between gap-2 mt-1">
            <label htmlFor="slug" className="label p-0">
              Slug<span className="text-red-600">*</span>
            </label>
            <div className="flex items-center gap-2">
              {!slugLocked && (
                <button
                  type="button"
                  onClick={() => {
                    const generated = sanitizeSlug(getValues("productName"));
                    setValue("slug", generated, { shouldValidate: true });
                    setSlugAutoMode(true);
                  }}
                  className="btn btn-ghost btn-xs gap-1 text-xs"
                  title="Generate slug from product name"
                >
                  <LuRefreshCw className="size-3" /> Auto-generate
                </button>
              )}
              {isEditMode && (
                <button
                  type="button"
                  onClick={() => setSlugLocked((prev) => !prev)}
                  className="btn btn-ghost btn-xs gap-1 text-xs"
                  title={
                    slugLocked
                      ? "Unlock to edit URL slug"
                      : "Lock slug to avoid breaking live links"
                  }
                >
                  {slugLocked ? (
                    <>
                      <LuLock className="size-3" /> Unlock
                    </>
                  ) : (
                    <>
                      <LuLockOpen className="size-3" /> Lock
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <label
            className={`input w-full ${errors.slug || slugStatus.state === "taken" ? "input-error" : ""}`}
          >
            <span className="label text-xs sm:text-sm">
              https://oiki.store/products/
            </span>
            <input
              id="slug"
              type="text"
              readOnly={slugLocked}
              aria-invalid={Boolean(errors.slug || slugStatus.state === "taken")}
              placeholder="womens-fashionable-kurti"
              className={slugLocked ? "opacity-60 cursor-not-allowed" : ""}
              {...slugRegistration}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="opacity-60">
              {slugLocked
                ? "Slug is locked to preserve existing storefront URLs."
                : "Auto-formatted to lowercase with hyphens."}
            </span>
            {slugStatus.state === "checking" && (
              <span className="inline-flex items-center gap-1 opacity-70">
                <span className="loading loading-spinner loading-xs"></span>
                Checking availability...
              </span>
            )}
            {slugStatus.state === "available" && (
              <span className="inline-flex items-center gap-1 text-success font-medium">
                <LuCheck className="size-3.5" /> Slug available
              </span>
            )}
            {slugStatus.state === "taken" && (
              <span className="inline-flex items-center gap-1 text-error font-medium">
                <LuCircleAlert className="size-3.5" /> Slug already in use
              </span>
            )}
          </div>
          {errors.slug && (
            <p className="text-red-600 text-sm">{errors.slug.message}</p>
          )}

          <label htmlFor="productDescription" className="label mt-2">
            Product Description<span className="text-red-600">*</span>
          </label>
          <Editor control={control} errors={errors} />
        </div>

        <div className="fieldset bg-base-100 p-5 rounded-box mt-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-bold text-xl">Pricing</h2>
            {hasValidSale && (
              <span className="badge badge-success badge-soft font-semibold">
                Save ৳{regularPriceNum - salePriceNum} ({discountPercent}% OFF)
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
            <div>
              <label htmlFor="price" className="label">
                Regular Price (৳)<span className="text-red-600">*</span>
              </label>
              <input
                id="price"
                type="number"
                min="1"
                step="any"
                aria-invalid={Boolean(errors.price)}
                className={`input w-full ${errors.price ? "input-error" : ""}`}
                placeholder="1500"
                {...register("price", {
                  required: "Regular price is required",
                  setValueAs: parseOptionalNumber,
                  validate: (value) =>
                    (value !== "" && Number(value) > 0) ||
                    "Regular price must be greater than 0",
                })}
              />
              {errors.price && (
                <p className="text-red-600 text-sm mt-1">
                  {errors.price.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="discount" className="label">
                Sale Price (৳){" "}
                <span className="text-xs opacity-60 font-normal">
                  (Optional)
                </span>
              </label>
              <input
                id="discount"
                type="number"
                min="0"
                step="any"
                aria-invalid={Boolean(errors.discount)}
                className={`input w-full ${errors.discount ? "input-error" : ""}`}
                placeholder="1200"
                {...register("discount", {
                  required: false,
                  setValueAs: parseOptionalNumber,
                  validate: (value) => {
                    if (value === "" || value === null || value === undefined) {
                      return true;
                    }
                    const sale = Number(value);
                    const regular = Number(getValues("price"));
                    if (sale < 0) return "Sale price cannot be negative";
                    if (sale > 0 && regular > 0 && sale >= regular) {
                      return "Sale price must be lower than Regular Price";
                    }
                    return true;
                  },
                })}
              />
              <p className="text-xs opacity-60 mt-1">
                Final discounted selling price (not percentage). Leave blank if
                no offer.
              </p>
              {errors.discount && (
                <p className="text-red-600 text-sm mt-1">
                  {errors.discount.message}
                </p>
              )}
            </div>
          </div>
        </div>

        <Variations
          key={variationKey}
          control={control}
          setValue={setValue}
          getValues={getValues}
          variantErrors={variantErrors}
          onClearVariantError={clearVariantError}
          registerBlobUrl={(url) => pendingBlobsRef.current.push(url)}
        />

        <div className="fieldset bg-base-100 p-5 rounded-box mt-5">
          <h2 className="font-bold text-xl">Additional Storefront Details</h2>

          <label htmlFor="fabricCare" className="label">
            Fabric &amp; Wash Care Instructions{" "}
            <span className="text-xs opacity-60 font-normal">(Optional)</span>
          </label>
          <textarea
            id="fabricCare"
            rows={3}
            className="textarea textarea-bordered w-full"
            placeholder="Leave blank to show Oiki's default craftsmanship & wash care guidelines."
            {...register("fabricCare")}
          />

          <label htmlFor="returnPolicy" className="label mt-2">
            Custom Return &amp; Exchange Policy{" "}
            <span className="text-xs opacity-60 font-normal">(Optional)</span>
          </label>
          <textarea
            id="returnPolicy"
            rows={3}
            className="textarea textarea-bordered w-full"
            placeholder="Leave blank to use Oiki's default 3-day size exchange & return policy."
            {...register("returnPolicy")}
          />
        </div>

        <div className="fieldset bg-base-100 p-5 rounded-box mt-5">
          <h2 className="font-bold text-xl">SEO &amp; Search Tags</h2>

          <div className="flex items-center justify-between">
            <label htmlFor="metaTitle" className="label">
              Meta Title{" "}
              <span className="text-xs opacity-60 font-normal">(Optional)</span>
            </label>
            <span
              className={`text-xs ${
                (watchedMetaTitle || "").length > 60
                  ? "text-warning font-semibold"
                  : "opacity-60"
              }`}
            >
              {(watchedMetaTitle || "").length} / 60
            </span>
          </div>
          <input
            id="metaTitle"
            type="text"
            maxLength={120}
            className="input w-full"
            placeholder={
              watchedName
                ? `${watchedName} | Oiki Lifestyle`
                : "Women's Embroidered Cotton Kurti | Oiki Lifestyle"
            }
            {...register("metaTitle")}
          />

          <div className="flex items-center justify-between mt-2">
            <label htmlFor="metaDescription" className="label">
              Meta Description{" "}
              <span className="text-xs opacity-60 font-normal">(Optional)</span>
            </label>
            <span
              className={`text-xs ${
                (watchedMetaDescription || "").length > 160
                  ? "text-warning font-semibold"
                  : "opacity-60"
              }`}
            >
              {(watchedMetaDescription || "").length} / 160
            </span>
          </div>
          <textarea
            id="metaDescription"
            rows={2}
            maxLength={320}
            className="textarea textarea-bordered w-full"
            placeholder="Short compelling summary shown in Google search results..."
            {...register("metaDescription")}
          />

          {/* Live Google Search Snippet Preview */}
          <div className="mt-3 p-3.5 rounded-box bg-base-200/70 border border-base-300 space-y-0.5">
            <p className="text-[11px] uppercase tracking-wide opacity-50 font-semibold mb-1">
              Search Preview
            </p>
            <p className="text-xs text-success truncate">
              https://oiki.store/products/{watchedCategory || "category"}/
              {cleanWatchedSlug || "product-slug"}
            </p>
            <p className="text-sm font-semibold text-info truncate">
              {watchedMetaTitle?.trim() ||
                (watchedName
                  ? `${watchedName} | Oiki Lifestyle`
                  : "Product Title | Oiki Lifestyle")}
            </p>
            <p className="text-xs opacity-70 line-clamp-2">
              {watchedMetaDescription?.trim() ||
                `Buy ${watchedName || "this outfit"} at the best price online on Oiki Lifestyle.`}
            </p>
          </div>

          <label htmlFor="productTags" className="label mt-3">
            Search Tags{" "}
            <span className="text-xs opacity-60 font-normal">
              (Press Enter or comma to add, max 20)
            </span>
          </label>
          <div className="flex gap-2">
            <input
              id="productTags"
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTagFromInput();
                }
              }}
              onBlur={addTagFromInput}
              placeholder="e.g. eid collection, cotton kurti, summer wear"
              className="input w-full"
            />
            <button
              type="button"
              onClick={addTagFromInput}
              className="btn btn-outline"
            >
              Add
            </button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {tags.map((tag, idx) => (
                <span
                  key={`${tag}-${idx}`}
                  className="badge badge-neutral gap-1.5 py-2.5"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(idx)}
                    aria-label={`Remove tag ${tag}`}
                    className="cursor-pointer opacity-75 hover:opacity-100"
                  >
                    <LuX size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div>
        <div className="fieldset bg-base-100 p-5 rounded-box">
          <h2 className="font-bold text-xl">Status &amp; Visibility</h2>
          <label htmlFor="status" className="label">
            Product Status
          </label>
          <select
            id="status"
            className="select w-full"
            {...register("status")}
          >
            <option value="published">Published (Visible on store)</option>
            <option value="draft">Draft (Hidden from store)</option>
            <option value="archived">Archived (Discontinued)</option>
          </select>

          <div className="mt-3 space-y-2.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer p-2.5 rounded-box bg-base-200/70">
              <div>
                <p className="text-sm font-medium">Featured Product</p>
                <p className="text-xs opacity-60">
                  Highlight in featured collections
                </p>
              </div>
              <input
                type="checkbox"
                className="toggle toggle-warning toggle-sm"
                {...register("isFeatured")}
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer p-2.5 rounded-box bg-base-200/70">
              <div>
                <p className="text-sm font-medium">Best Seller Badge</p>
                <p className="text-xs opacity-60">
                  Display Best Seller badge on product page
                </p>
              </div>
              <input
                type="checkbox"
                className="toggle toggle-success toggle-sm"
                {...register("isBestSeller")}
              />
            </label>
          </div>
        </div>

        <div className="fieldset bg-base-100 p-5 rounded-box mt-5">
          <h2 className="font-bold text-xl">Product Images</h2>
          <label className="label">
            Upload Images<span className="text-red-600">*</span>
          </label>
          <label
            className={`border border-dashed rounded-box p-5 cursor-pointer transition-colors ${
              isDragging
                ? "border-main bg-main/15"
                : "border-main bg-main/5 hover:bg-main/10"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <div className="flex flex-col items-center">
              <LuCloudUpload className="text-main size-20" />
              <h3 className="text-sm font-medium text-center max-w-55 mt-1">
                Drag &amp; Drop or click to Upload Images
              </h3>
              <p className="text-xs opacity-60 mt-1 text-center">
                Uploaded directly to Cloudinary on save (JPG, PNG, WebP)
              </p>
            </div>
            <input
              className="hidden"
              type="file"
              multiple
              accept="image/*"
              onChange={handleImageUpload}
            />
          </label>
          {images.length > 0 && (
            <>
              <p className="text-xs opacity-60 mt-3">
                Drag thumbnails or use arrows to reorder. The first image is the
                Cover image.
              </p>
              <div className="grid grid-cols-3 gap-3 mt-2">
                {images.map((item, i) => (
                  <div
                    key={`${getImagePreviewSrc(item)}-${i}`}
                    draggable
                    onDragStart={() => setDraggedImageIdx(i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedImageIdx !== null && draggedImageIdx !== i) {
                        moveImage(draggedImageIdx, i);
                      }
                      setDraggedImageIdx(null);
                    }}
                    onDragEnd={() => setDraggedImageIdx(null)}
                    className={`relative group rounded-box border overflow-hidden bg-base-200 cursor-grab active:cursor-grabbing ${
                      i === 0 ? "border-main ring-1 ring-main/40" : "border-base-300"
                    } ${draggedImageIdx === i ? "opacity-40" : ""}`}
                  >
                    <img
                      src={getImagePreviewSrc(item)}
                      alt={`preview-${i}`}
                      className="w-full aspect-square object-cover"
                    />
                    <span className="absolute top-1 left-1 bg-black/50 text-white rounded p-0.5 pointer-events-none">
                      <LuGripVertical size={12} />
                    </span>
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      aria-label={`Remove image ${i + 1}`}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 cursor-pointer"
                    >
                      <LuX size={12} />
                    </button>

                    {i === 0 ? (
                      <span className="badge badge-xs badge-neutral absolute bottom-1 left-1">
                        Cover
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => makeCoverImage(i)}
                        title="Set as Cover Image"
                        aria-label={`Set image ${i + 1} as cover`}
                        className="btn btn-xs btn-neutral opacity-85 hover:opacity-100 absolute bottom-1 left-1 h-5 min-h-0 px-1.5 text-[10px] gap-0.5"
                      >
                        <LuStar size={10} /> Cover
                      </button>
                    )}

                    <div className="absolute bottom-1 right-1 flex gap-0.5">
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => moveImage(i, i - 1)}
                          aria-label={`Move image ${i + 1} left`}
                          className="btn btn-xs btn-square bg-black/60 text-white border-none h-5 w-5 min-h-0"
                        >
                          <LuArrowLeft size={10} />
                        </button>
                      )}
                      {i < images.length - 1 && (
                        <button
                          type="button"
                          onClick={() => moveImage(i, i + 1)}
                          aria-label={`Move image ${i + 1} right`}
                          className="btn btn-xs btn-square bg-black/60 text-white border-none h-5 w-5 min-h-0"
                        >
                          <LuArrowRight size={10} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {errors.productImages && (
            <p className="text-red-600 text-sm mt-2">
              {errors.productImages.message}
            </p>
          )}
        </div>

        <div className="fieldset bg-base-100 p-5 rounded-box mt-5">
          <h2 className="font-bold text-xl">Inventory</h2>
          <label htmlFor="sku" className="label">
            SKU
          </label>
          <input
            id="sku"
            type="text"
            className="input w-full"
            placeholder="OIKIXYZ"
            {...register("sku", { required: false })}
          />

          <label htmlFor="stock" className="label">
            Stock
          </label>
          <input
            id="stock"
            type="number"
            min="0"
            step="1"
            aria-invalid={Boolean(errors.stock)}
            placeholder="10"
            className={`input w-full ${errors.stock ? "input-error" : ""}`}
            {...register("stock", {
              required: false,
              setValueAs: parseOptionalNumber,
              validate: (value) => {
                if (value === "" || value === null || value === undefined) {
                  return true;
                }
                return Number(value) >= 0 || "Stock cannot be negative";
              },
            })}
          />
          <p className="text-xs opacity-60">
            {hasVariants
              ? `Variants active — storefront tracks per-variant stock (Total: ${totalVariantStock}).`
              : "Used for simple products without variants."}
          </p>
          {errors.stock && (
            <p className="text-red-600 text-sm">{errors.stock.message}</p>
          )}
        </div>

        <div className="fieldset bg-base-100 p-5 rounded-box mt-5">
          <h2 className="font-bold text-xl">Categories</h2>
          <label htmlFor="category" className="label">
            Select Category<span className="text-red-600">*</span>
          </label>
          <select
            id="category"
            aria-invalid={Boolean(errors.category)}
            className={`select w-full ${errors.category ? "select-error" : ""}`}
            {...register("category", { required: "Category is required" })}
          >
            <option value="" disabled={true}>
              Select a Category
            </option>
            {categoriesLoading ? (
              <option value="" disabled={true}>
                Loading Categories...
              </option>
            ) : categoriesError ? (
              <option value="" disabled={true}>
                Error Loading Categories
              </option>
            ) : (
              categories?.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))
            )}
          </select>
          {errors.category && (
            <p className="text-red-600 text-sm">{errors.category.message}</p>
          )}
        </div>
      </div>
    </form>
  );
};

export default ProductForm;
