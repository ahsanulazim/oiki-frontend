"use client";

import {
  LuBox,
  LuChevronLeft,
  LuChevronRight,
  LuCircleAlert,
  LuCircleCheck,
  LuCopy,
  LuDownload,
  LuExternalLink,
  LuPencil,
  LuPlus,
  LuRotateCcw,
  LuSearch,
  LuSquarePen,
  LuStar,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from "react-icons/lu";
import { FaStar } from "react-icons/fa6";
import ProductDeleteModal from "./ProductDeleteModal";
import QuickStockModal from "./QuickStockModal";
import { useContext, useEffect, useRef, useState } from "react";
import { MyContext } from "@/context/MyProvider";
import Link from "next/link";
import TakaSymbol from "@/components/ui/TakaSymbol";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  bulkProductAction,
  duplicateProduct,
  exportProductsCsv,
  getAdminProducts,
  toggleProductFeatured,
  updateProductStatus,
} from "@/api/productApi";
import { toast } from "react-toastify";
import {
  getProductTotalStock,
  normalizeProductVariants,
} from "@/lib/variantUtils";

const STATUS_BADGE_STYLES = {
  published: "select-success text-success",
  draft: "select-warning text-warning",
  archived: "select-neutral opacity-70",
};

const ProductData = () => {
  const productRef = useRef();
  const stockModalRef = useRef();
  const bulkDeleteRef = useRef();
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [stockEditProduct, setStockEditProduct] = useState(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const { categories } = useContext(MyContext);
  const queryClient = useQueryClient();

  // Filter, search, sort & pagination state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [featuredFilter, setFeaturedFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkCategory, setBulkCategory] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryParams = {
    search: debouncedSearch,
    category: categoryFilter,
    stock: stockFilter,
    status: statusFilter,
    featured: featuredFilter,
    type: typeFilter,
    sort: sortBy,
    page,
    limit,
  };

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["adminProducts", queryParams],
    queryFn: () => getAdminProducts(queryParams),
    placeholderData: keepPreviousData,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["adminProducts"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  const featuredMutation = useMutation({
    mutationFn: toggleProductFeatured,
    onSuccess: (res) => {
      invalidateAll();
      toast.success(res?.message || "Featured status updated");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to update featured");
    },
  });

  const statusMutation = useMutation({
    mutationFn: updateProductStatus,
    onSuccess: (res) => {
      invalidateAll();
      toast.success(res?.message || "Product status updated");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to update status");
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: duplicateProduct,
    onSuccess: (res) => {
      invalidateAll();
      toast.success(res?.message || "Product duplicated as Draft");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to duplicate product");
    },
  });

  const bulkMutation = useMutation({
    mutationFn: bulkProductAction,
    onSuccess: (res) => {
      invalidateAll();
      setSelectedIds([]);
      setBulkCategory("");
      bulkDeleteRef.current?.close();
      toast.success(res?.message || "Bulk action completed");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Bulk action failed");
    },
  });

  const productList = Array.isArray(data?.products) ? data.products : [];
  const stats = data?.stats || {
    total: 0,
    inStock: 0,
    lowStock: 0,
    outOfStock: 0,
    drafts: 0,
  };
  const totalProducts = data?.totalProducts || 0;
  const totalPages = data?.totalPages || 1;
  const start = data?.start || 0;
  const end = data?.end || 0;

  const visibleIds = productList.map((p) => p._id).filter(Boolean);
  const activeSelectedIds = selectedIds.filter((id) => visibleIds.includes(id));
  const allVisibleSelected =
    visibleIds.length > 0 &&
    visibleIds.every((id) => activeSelectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    categoryFilter !== "all" ||
    stockFilter !== "all" ||
    statusFilter !== "all" ||
    featuredFilter !== "all" ||
    typeFilter !== "all" ||
    sortBy !== "newest";

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setCategoryFilter("all");
    setStockFilter("all");
    setStatusFilter("all");
    setFeaturedFilter("all");
    setTypeFilter("all");
    setSortBy("newest");
    setPage(1);
    setSelectedIds([]);
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const blob = await exportProductsCsv({
        search: debouncedSearch,
        category: categoryFilter,
        stock: stockFilter,
        status: statusFilter,
        featured: featuredFilter,
        type: typeFilter,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const dateStamp = new Date().toISOString().split("T")[0];
      a.href = url;
      a.download = `oiki-products-${dateStamp}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Products exported to CSV");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to export CSV");
    } finally {
      setExportingCsv(false);
    }
  };

  const getTotalStock = (product) => getProductTotalStock(product);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    let startPage = Math.max(1, page - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
    if (endPage - startPage + 1 < maxVisible) {
      startPage = Math.max(1, endPage - maxVisible + 1);
    }
    for (let i = startPage; i <= endPage; i += 1) {
      pages.push(i);
    }
    return pages;
  };

  const kpiCards = [
    {
      key: "all",
      label: "Total Products",
      value: stats.total,
      icon: LuBox,
      color: "text-base-content",
      iconBg: "bg-base-200",
    },
    {
      key: "in",
      label: "In Stock",
      value: stats.inStock,
      icon: LuCircleCheck,
      color: "text-success",
      iconBg: "bg-success/10 text-success",
    },
    {
      key: "low",
      label: "Low Stock (≤5)",
      value: stats.lowStock,
      icon: LuTriangleAlert,
      color: "text-warning",
      iconBg: "bg-warning/10 text-warning",
    },
    {
      key: "out",
      label: "Out of Stock",
      value: stats.outOfStock,
      icon: LuCircleAlert,
      color: "text-error",
      iconBg: "bg-error/10 text-error",
    },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Quick-Filter Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isActive = stockFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setStockFilter(card.key);
                setPage(1);
                setSelectedIds([]);
              }}
              className={`bg-base-100 p-4 rounded-box border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isActive
                  ? "border-main ring-1 ring-main/30"
                  : "border-base-content/10 hover:border-base-content/30"
              }`}
            >
              <div>
                <p className="text-xs font-medium opacity-60">{card.label}</p>
                <p className={`text-2xl font-bold mt-0.5 ${card.color}`}>
                  {card.value}
                </p>
              </div>
              <div className={`p-2.5 rounded-full ${card.iconBg}`}>
                <Icon className="size-5" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-base-100 p-4 rounded-box border border-base-content/5 space-y-3">
        <div className="flex flex-col xl:flex-row gap-3">
          <label className="input input-sm sm:input-md flex-1 w-full">
            <LuSearch className="h-[1em] opacity-50 shrink-0" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by product name, SKU, or slug..."
              aria-label="Search products"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedSearch("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="btn btn-ghost btn-xs btn-circle"
              >
                <LuX />
              </button>
            )}
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 xl:flex gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
                setSelectedIds([]);
              }}
              aria-label="Filter by category"
              className="select select-sm sm:select-md w-full xl:w-40"
            >
              <option value="all">All Categories</option>
              {Array.isArray(categories) &&
                categories.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
                setSelectedIds([]);
              }}
              aria-label="Filter by status"
              className="select select-sm sm:select-md w-full xl:w-36"
            >
              <option value="all">All Status</option>
              <option value="published">Published</option>
              <option value="draft">
                Draft{stats.drafts > 0 ? ` (${stats.drafts})` : ""}
              </option>
              <option value="archived">Archived</option>
            </select>

            <select
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value);
                setPage(1);
                setSelectedIds([]);
              }}
              aria-label="Filter by stock status"
              className="select select-sm sm:select-md w-full xl:w-36"
            >
              <option value="all">All Stock</option>
              <option value="in">In Stock</option>
              <option value="low">Low Stock (≤5)</option>
              <option value="out">Out of Stock</option>
            </select>

            <select
              value={featuredFilter}
              onChange={(e) => {
                setFeaturedFilter(e.target.value);
                setPage(1);
                setSelectedIds([]);
              }}
              aria-label="Filter by featured"
              className="select select-sm sm:select-md w-full xl:w-32"
            >
              <option value="all">Featured: All</option>
              <option value="true">Featured Only</option>
              <option value="false">Not Featured</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
                setSelectedIds([]);
              }}
              aria-label="Filter by product type"
              className="select select-sm sm:select-md w-full xl:w-32"
            >
              <option value="all">All Types</option>
              <option value="variant">Variants</option>
              <option value="simple">Simple</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              aria-label="Sort products"
              className="select select-sm sm:select-md w-full xl:w-40"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="stock-asc">Stock: Low to High</option>
              <option value="stock-desc">Stock: High to Low</option>
              <option value="name-asc">Name: A → Z</option>
              <option value="name-desc">Name: Z → A</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex items-center gap-2">
            {hasActiveFilters ? (
              <>
                <span className="opacity-70">
                  Showing <strong>{totalProducts}</strong> matching product
                  {totalProducts === 1 ? "" : "s"}
                  {isFetching && (
                    <span className="loading loading-spinner loading-xs ml-2 align-middle"></span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn btn-ghost btn-xs gap-1 text-main"
                >
                  <LuRotateCcw className="size-3.5" /> Reset Filters
                </button>
              </>
            ) : (
              <span className="opacity-60">
                Tip: Click any stock badge to quick-update inventory.
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={exportingCsv || totalProducts === 0}
            onClick={handleExportCsv}
            className="btn btn-xs btn-outline gap-1.5"
          >
            {exportingCsv ? (
              <span className="loading loading-spinner loading-xs"></span>
            ) : (
              <LuDownload className="size-3.5" />
            )}
            Export CSV
          </button>
        </div>
      </div>

      {/* Contextual Bulk Actions Bar */}
      {activeSelectedIds.length > 0 && (
        <div className="bg-base-100 border border-main/40 rounded-box px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="badge badge-neutral">
              {activeSelectedIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="btn btn-ghost btn-xs"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({
                  ids: activeSelectedIds,
                  action: "setStatus",
                  value: "published",
                })
              }
              className="btn btn-xs btn-success btn-soft"
            >
              Publish
            </button>
            <button
              type="button"
              disabled={bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({
                  ids: activeSelectedIds,
                  action: "setStatus",
                  value: "draft",
                })
              }
              className="btn btn-xs btn-warning btn-soft"
            >
              Set Draft
            </button>
            <button
              type="button"
              disabled={bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({
                  ids: activeSelectedIds,
                  action: "setStatus",
                  value: "archived",
                })
              }
              className="btn btn-xs btn-ghost border border-base-300"
            >
              Archive
            </button>
            <button
              type="button"
              disabled={bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({
                  ids: activeSelectedIds,
                  action: "setFeatured",
                  value: true,
                })
              }
              className="btn btn-xs btn-warning btn-outline"
            >
              Feature
            </button>
            <button
              type="button"
              disabled={bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({
                  ids: activeSelectedIds,
                  action: "setFeatured",
                  value: false,
                })
              }
              className="btn btn-xs btn-ghost border border-base-300"
            >
              Unfeature
            </button>

            <div className="join">
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                aria-label="Bulk move category"
                className="select select-xs join-item w-36"
              >
                <option value="">Move Category...</option>
                {Array.isArray(categories) &&
                  categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={!bulkCategory || bulkMutation.isPending}
                onClick={() =>
                  bulkMutation.mutate({
                    ids: activeSelectedIds,
                    action: "setCategory",
                    value: bulkCategory,
                  })
                }
                className="btn btn-xs btn-neutral join-item"
              >
                Apply
              </button>
            </div>

            <button
              type="button"
              disabled={bulkMutation.isPending}
              onClick={() => bulkDeleteRef.current?.showModal()}
              className="btn btn-xs btn-error"
            >
              <LuTrash2 className="size-3.5" /> Delete ({activeSelectedIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Product Table */}
      <div className="overflow-x-auto rounded-box border border-base-content/5 bg-base-100">
        <table className="table">
          <thead>
            <tr>
              <th>
                <label>
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible products"
                  />
                </label>
              </th>
              <th>Name</th>
              <th>SKU</th>
              <th>Price</th>
              <th>Category</th>
              <th>Status</th>
              <th>Featured</th>
              <th>Stock</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan="9">
                    <div className="skeleton h-12 w-full"></div>
                  </td>
                </tr>
              ))
            ) : isError ? (
              <tr>
                <td colSpan="9" className="text-center py-10 space-y-2">
                  <p className="text-error font-semibold">
                    Failed to load products.
                  </p>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="btn btn-sm btn-outline"
                  >
                    Try Again
                  </button>
                </td>
              </tr>
            ) : productList.length <= 0 ? (
              <tr>
                <td colSpan="9" className="text-center py-12">
                  <div className="flex flex-col items-center gap-2">
                    <LuBox className="size-10 opacity-30" />
                    <p className="font-semibold opacity-70">
                      {hasActiveFilters
                        ? "No products match your current filters"
                        : "No products found yet"}
                    </p>
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="btn btn-sm btn-outline mt-1"
                      >
                        Reset Filters
                      </button>
                    ) : (
                      <Link
                        href="/dashboard/products/add-product"
                        className="btn btn-sm btn-main mt-1"
                      >
                        <LuPlus /> Add Your First Product
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              productList.map((product) => {
                const totalStock = getTotalStock(product);
                const regularPrice = Number(product.price || 0);
                const salePrice = Number(product.discount || 0);
                const hasSalePrice = salePrice > 0 && salePrice < regularPrice;
                const { hasVariants, variants: normalizedVariants } =
                  normalizeProductVariants(product);
                const variantCount = hasVariants
                  ? normalizedVariants.length
                  : 0;
                const currentStatus =
                  product.resolvedStatus || product.status || "published";
                const isSelected = activeSelectedIds.includes(product._id);

                return (
                  <tr
                    key={product._id || product.slug}
                    className={`${isFetching ? "opacity-70 transition-opacity" : ""} ${
                      isSelected ? "bg-main/5" : ""
                    }`}
                  >
                    <th>
                      <label>
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(product._id)}
                          aria-label={`Select ${product.productName}`}
                        />
                      </label>
                    </th>
                    <td>
                      <Link
                        href={`/dashboard/products/edit-product?slug=${encodeURIComponent(product.slug)}`}
                        className="flex items-center gap-3 hover:text-main transition-colors"
                      >
                        <div className="avatar">
                          <div className="mask mask-squircle h-12 w-12">
                            <img
                              src={
                                product.productImages?.[0] ||
                                product.variantDetails?.[0]?.swatchImage ||
                                "/assets/oiki-logo.svg"
                              }
                              alt={product.productName}
                            />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold truncate max-w-56">
                            {product.productName}
                          </div>
                          <div className="text-xs opacity-50">
                            {variantCount > 0
                              ? `${variantCount} variant${variantCount > 1 ? "s" : ""}`
                              : "Simple product"}
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="font-mono text-xs">
                      {product.sku || "N/A"}
                    </td>
                    <td>
                      {hasSalePrice ? (
                        <div className="flex flex-col">
                          <span className="font-semibold text-main">
                            <TakaSymbol />
                            {salePrice}
                          </span>
                          <span className="text-xs line-through opacity-50">
                            <TakaSymbol />
                            {regularPrice}
                          </span>
                        </div>
                      ) : (
                        <span className="font-semibold">
                          <TakaSymbol />
                          {regularPrice}
                        </span>
                      )}
                    </td>
                    <td className="capitalize">
                      {product.category?.replace(/-/g, " ")}
                    </td>
                    <td>
                      <select
                        value={currentStatus}
                        disabled={statusMutation.isPending}
                        onChange={(e) =>
                          statusMutation.mutate({
                            id: product._id,
                            status: e.target.value,
                          })
                        }
                        aria-label={`Status for ${product.productName}`}
                        className={`select select-xs font-semibold w-28 ${
                          STATUS_BADGE_STYLES[currentStatus] || ""
                        }`}
                      >
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                        <option value="archived">Archived</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={featuredMutation.isPending}
                        onClick={() =>
                          featuredMutation.mutate({
                            id: product._id,
                            isFeatured: !product.isFeatured,
                          })
                        }
                        className={`btn btn-circle btn-sm ${
                          product.isFeatured
                            ? "btn-warning text-white"
                            : "btn-ghost opacity-50 hover:opacity-100"
                        }`}
                        title={
                          product.isFeatured
                            ? "Remove from Featured"
                            : "Mark as Featured"
                        }
                        aria-label={`Toggle featured for ${product.productName}`}
                      >
                        {product.isFeatured ? <FaStar /> : <LuStar />}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => {
                          setStockEditProduct(product);
                          stockModalRef.current?.showModal();
                        }}
                        title="Click to quick-update stock"
                        className={`badge badge-sm gap-1 cursor-pointer hover:opacity-80 transition-opacity ${
                          totalStock <= 0
                            ? "badge-error"
                            : totalStock <= 5
                              ? "badge-warning"
                              : "badge-success"
                        }`}
                      >
                        {totalStock <= 0
                          ? "Out of Stock"
                          : totalStock <= 5
                            ? `Low (${totalStock})`
                            : `In Stock (${totalStock})`}
                        <LuPencil className="size-2.5 opacity-70" />
                      </button>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        {currentStatus === "published" && (
                          <Link
                            href={`/products/${encodeURIComponent(product.category || "all")}/${encodeURIComponent(product.slug)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-soft btn-sm btn-circle"
                            title="View on Storefront"
                            aria-label={`View ${product.productName} on storefront`}
                          >
                            <LuExternalLink />
                          </Link>
                        )}
                        <button
                          type="button"
                          disabled={duplicateMutation.isPending}
                          onClick={() => duplicateMutation.mutate(product._id)}
                          className="btn btn-soft btn-sm btn-circle"
                          title="Duplicate Product as Draft"
                          aria-label={`Duplicate ${product.productName}`}
                        >
                          <LuCopy />
                        </button>
                        <Link
                          href={`/dashboard/products/edit-product?slug=${encodeURIComponent(product.slug)}`}
                          className="btn btn-soft btn-info btn-sm btn-circle"
                          title="Edit Product"
                          aria-label={`Edit ${product.productName}`}
                        >
                          <LuSquarePen />
                        </Link>
                        <button
                          type="button"
                          className="btn btn-soft btn-error btn-sm btn-circle"
                          onClick={() => {
                            setSelectedProduct(product);
                            productRef.current?.showModal();
                          }}
                          title="Delete Product"
                          aria-label={`Delete ${product.productName}`}
                        >
                          <LuTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination Footer */}
        {totalProducts > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-base-content/10 text-sm">
            <div className="flex items-center gap-3 text-xs opacity-70">
              <span>
                Showing <strong>{start}</strong>–<strong>{end}</strong> of{" "}
                <strong>{totalProducts}</strong> products
              </span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                  setSelectedIds([]);
                }}
                aria-label="Items per page"
                className="select select-xs w-24"
              >
                <option value={12}>12 / page</option>
                <option value={24}>24 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>

            <div className="join">
              <button
                type="button"
                className="join-item btn btn-sm"
                disabled={!data?.hasPrev}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  setSelectedIds([]);
                }}
                aria-label="Previous page"
              >
                <LuChevronLeft />
              </button>
              {getPageNumbers().map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => {
                    setPage(pageNum);
                    setSelectedIds([]);
                  }}
                  className={`join-item btn btn-sm ${
                    pageNum === page ? "btn-main" : ""
                  }`}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                className="join-item btn btn-sm"
                disabled={!data?.hasNext}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  setSelectedIds([]);
                }}
                aria-label="Next page"
              >
                <LuChevronRight />
              </button>
            </div>
          </div>
        )}

        <ProductDeleteModal
          ref={productRef}
          product={selectedProduct}
          onDeleted={() => setSelectedProduct(null)}
        />

        <QuickStockModal
          ref={stockModalRef}
          product={stockEditProduct}
          onSaved={() => setStockEditProduct(null)}
        />

        {/* Bulk Delete Confirmation Modal */}
        <dialog ref={bulkDeleteRef} className="modal">
          <div className="modal-box">
            <h3 className="font-bold text-lg">
              Delete {activeSelectedIds.length} Selected Product
              {activeSelectedIds.length === 1 ? "" : "s"}?
            </h3>
            <p className="py-4 text-sm opacity-80">
              This will permanently delete the selected products and any
              unreferenced images from Cloudinary. This action cannot be undone.
            </p>
            <div className="modal-action">
              <form method="dialog" className="w-full flex gap-3">
                <button
                  type="button"
                  disabled={bulkMutation.isPending}
                  onClick={() =>
                    bulkMutation.mutate({
                      ids: activeSelectedIds,
                      action: "delete",
                    })
                  }
                  className="btn btn-error flex-1"
                >
                  {bulkMutation.isPending ? (
                    <span className="loading loading-spinner"></span>
                  ) : (
                    `Delete (${activeSelectedIds.length})`
                  )}
                </button>
                <button className="btn flex-1" disabled={bulkMutation.isPending}>
                  Cancel
                </button>
              </form>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop">
            <button>close</button>
          </form>
        </dialog>
      </div>
    </div>
  );
};

export default ProductData;
