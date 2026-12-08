import { api } from "@/axios/axiosInstance";

export const getAdminProducts = async (params = {}) => {
  const res = await api.get("/products/admin", { params });
  return res.data;
};

export const checkProductSlug = async ({ slug, excludeId }) => {
  const res = await api.get("/products/checkSlug", {
    params: {
      slug,
      ...(excludeId ? { excludeId } : {}),
    },
  });
  return res.data;
};

export const getCloudinaryUploadSignature = async () => {
  const res = await api.post("/products/uploadSignature");
  return res.data;
};

export const uploadImageToCloudinary = async (file, sigData) => {
  const signaturePayload = sigData || (await getCloudinaryUploadSignature());
  const { signature, timestamp, folder, apiKey, cloudName } = signaturePayload;

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);
  formData.append("folder", folder);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || "Failed to upload image to Cloudinary",
    );
  }

  const data = await res.json();
  return data.secure_url;
};

export const createProduct = async (productData) => {
  const res = await api.post("/products/createProduct", productData);
  return res.data;
};

export const updateProduct = async ({ id, productData }) => {
  const res = await api.put(`/products/updateProduct?id=${id}`, productData);
  return res.data;
};

export const getProductBySlug = async (slug) => {
  const res = await api.get(
    `/products/getProductBySlug?slug=${encodeURIComponent(slug)}`,
  );
  return res.data;
};

export const getAllProducts = async () => {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SERVER_URL}/products/getAllProducts`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    },
  );
  if (!res.ok) {
    throw new Error("Failed to fetch products");
  }
  return res.json();
};

export const getNewArrivals = async () => {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SERVER_URL}/products/getNewArrivals`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    },
  );
  if (!res.ok) {
    throw new Error("Failed to fetch new arrivals");
  }
  return res.json();
};

export const deleteProduct = async (id) => {
  const res = await api.delete(`/products/deleteProduct/?id=${id}`);
  return res.data;
};

export const toggleProductFeatured = async ({ id, isFeatured }) => {
  const res = await api.patch(`/products/toggleFeatured?id=${id}`, {
    isFeatured,
  });
  return res.data;
};

export const updateProductStatus = async ({ id, status }) => {
  const res = await api.patch(`/products/updateStatus?id=${id}`, { status });
  return res.data;
};

export const duplicateProduct = async (id) => {
  const res = await api.post(`/products/duplicate?id=${id}`);
  return res.data;
};

export const bulkProductAction = async ({ ids, action, value }) => {
  const res = await api.post("/products/bulk", { ids, action, value });
  return res.data;
};

export const updateProductStock = async ({ id, stock, variantStocks }) => {
  const res = await api.patch(`/products/updateStock?id=${id}`, {
    ...(stock !== undefined ? { stock } : {}),
    ...(variantStocks !== undefined ? { variantStocks } : {}),
  });
  return res.data;
};

export const exportProductsCsv = async (params = {}) => {
  const res = await api.get("/products/exportCsv", {
    params,
    responseType: "blob",
  });
  return res.data;
};

// lib/api/filters.js
export async function fetchFilters(category) {
  const cat = category || "all";
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SERVER_URL}/products/getCategoryFilters/?category=${cat}`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new Error("Failed to fetch filters");
  }

  return res.json();
}

// get products by filters
export const getProductsByFilters = async (
  category,
  page,
  limit,
  filters = {},
) => {
  const query = new URLSearchParams({
    category: category || "all",
    page: page || 1,
    limit: limit || 12,
  });

  if (filters.minPrice !== null && filters.minPrice !== undefined && filters.minPrice !== "") {
    query.set("minPrice", filters.minPrice);
  }
  if (filters.maxPrice !== null && filters.maxPrice !== undefined && filters.maxPrice !== "") {
    query.set("maxPrice", filters.maxPrice);
  }
  if (filters.sizes) query.set("sizes", filters.sizes);
  if (filters.colors) query.set("colors", filters.colors);
  if (filters.stock) query.set("stock", filters.stock);
  if (filters.sort) query.set("sort", filters.sort);
  if (filters.search) query.set("search", filters.search);
  if (filters.extraAttrs && typeof filters.extraAttrs === "object") {
    Object.entries(filters.extraAttrs).forEach(([slug, val]) => {
      if (val) query.set(`attr_${slug}`, val);
    });
  }

  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SERVER_URL}/products/getProductsByFilters/?${query.toString()}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    },
  );

  if (!res.ok) {
    throw new Error("Failed to fetch products");
  }

  return res.json();
};

// Live search products
export const searchProductsApi = async (query) => {
  if (!query || !query.trim()) return [];
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SERVER_URL}/products/search?q=${encodeURIComponent(query.trim())}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    },
  );
  if (!res.ok) return [];
  return res.json();
};
