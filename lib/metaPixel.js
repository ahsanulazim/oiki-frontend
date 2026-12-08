"use client";

import { getProductCardSummary } from "./variantUtils";

export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "1548903970576355";

const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL;

export const generateEventId = (prefix = "evt") => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const getCookie = (name) => {
  if (typeof document === "undefined") return undefined;
  const escaped = name.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
};

const getFbcValue = () => {
  const existing = getCookie("_fbc");
  if (existing) return existing;

  if (typeof window === "undefined") return undefined;
  try {
    const params = new URLSearchParams(window.location.search);
    const fbclid = params.get("fbclid");
    if (fbclid) {
      return `fb.1.${Date.now()}.${fbclid}`;
    }
  } catch {
    // ignore URL parsing errors
  }
  return undefined;
};

export const getMetaBrowserContext = () => {
  if (typeof window === "undefined") {
    return {};
  }
  return {
    fbp: getCookie("_fbp"),
    fbc: getFbcValue(),
    eventSourceUrl: window.location.href,
  };
};

export const extractMetaUserData = (newUser, customer = null) => {
  const user = newUser?.user || (newUser && newUser._id ? newUser : null);
  const savedAddr = user?.shippingAddress || {};
  const nameParts = (user?.name || "").trim().split(/\s+/).filter(Boolean);

  const firstName =
    customer?.firstName || savedAddr.firstName || nameParts[0] || undefined;
  const lastName =
    customer?.lastName ||
    savedAddr.lastName ||
    (nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined);

  return {
    email: customer?.email || savedAddr.email || user?.email || undefined,
    phone: customer?.phone || savedAddr.phone || user?.phone || undefined,
    firstName,
    lastName,
    city: customer?.districtName || customer?.district || savedAddr.district || undefined,
    state: customer?.thana || savedAddr.thana || undefined,
    country: "bd",
    externalId: user?._id ? String(user._id) : undefined,
  };
};

const fireBrowserPixel = (eventName, customData, eventId, attempt = 0) => {
  if (typeof window === "undefined" || !META_PIXEL_ID) return;

  if (typeof window.fbq === "function") {
    try {
      const payload =
        customData && Object.keys(customData).length > 0 ? customData : {};
      window.fbq("track", eventName, payload, eventId ? { eventID: eventId } : undefined);
    } catch (error) {
      console.error("[Meta Pixel] fbq error:", error);
    }
    return;
  }

  // Wait briefly if next/script hasn't initialized window.fbq yet
  if (attempt < 30) {
    setTimeout(() => {
      fireBrowserPixel(eventName, customData, eventId, attempt + 1);
    }, 100);
  }
};

const sendCapiEvent = ({ eventName, eventId, customData, userData }) => {
  if (typeof window === "undefined" || !SERVER_URL) return;

  const { fbp, fbc, eventSourceUrl } = getMetaBrowserContext();

  fetch(`${SERVER_URL}/meta/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify({
      eventName,
      eventId,
      eventSourceUrl,
      customData,
      userData,
      fbp,
      fbc,
    }),
  }).catch(() => {
    // Non-blocking analytics call; fail silently
  });
};

export const trackMetaEvent = (
  eventName,
  customData = {},
  {
    eventId = generateEventId(eventName.toLowerCase()),
    userData = {},
    sendPixel = true,
    sendCapi = true,
  } = {},
) => {
  if (typeof window === "undefined") return eventId;

  if (sendPixel) {
    fireBrowserPixel(eventName, customData, eventId);
  }

  if (sendCapi) {
    sendCapiEvent({ eventName, eventId, customData, userData });
  }

  return eventId;
};

export const trackPageView = (userData = {}) => {
  return trackMetaEvent("PageView", {}, { userData });
};

export const trackViewContent = (product, { price, userData = {} } = {}) => {
  if (!product?._id) return null;

  const summary = getProductCardSummary(product);
  const resolvedPrice = Number(price) || summary.effectivePrice || 0;

  return trackMetaEvent(
    "ViewContent",
    {
      content_ids: [String(product._id)],
      content_name: product.productName,
      content_category: product.category || undefined,
      content_type: "product",
      contents: [
        {
          id: String(product._id),
          quantity: 1,
          item_price: resolvedPrice,
        },
      ],
      value: resolvedPrice,
      currency: "BDT",
    },
    { userData },
  );
};

export const trackAddToCart = ({
  product,
  quantity = 1,
  unitPrice,
  userData = {},
}) => {
  if (!product?._id) return null;
  const qty = Number(quantity) || 1;
  const price = Number(unitPrice) || 0;

  return trackMetaEvent(
    "AddToCart",
    {
      content_ids: [String(product._id)],
      content_name: product.productName,
      content_category: product.category || undefined,
      content_type: "product",
      contents: [
        {
          id: String(product._id),
          quantity: qty,
          item_price: price,
        },
      ],
      value: Number((price * qty).toFixed(2)),
      currency: "BDT",
    },
    { userData },
  );
};

export const trackAddToWishlist = (product, userData = {}) => {
  if (!product?._id) return null;
  const price = getProductCardSummary(product).effectivePrice || 0;

  return trackMetaEvent(
    "AddToWishlist",
    {
      content_ids: [String(product._id)],
      content_name: product.productName,
      content_category: product.category || undefined,
      content_type: "product",
      contents: [
        {
          id: String(product._id),
          quantity: 1,
          item_price: price,
        },
      ],
      value: price,
      currency: "BDT",
    },
    { userData },
  );
};

export const trackSearch = (searchString, results = [], userData = {}) => {
  const cleaned = String(searchString || "").trim();
  if (!cleaned) return null;

  const contentIds = Array.isArray(results)
    ? results.slice(0, 20).map((item) => String(item._id)).filter(Boolean)
    : [];

  return trackMetaEvent(
    "Search",
    {
      search_string: cleaned,
      ...(contentIds.length > 0
        ? { content_ids: contentIds, content_type: "product" }
        : {}),
    },
    { userData },
  );
};

export const trackInitiateCheckout = ({
  cartItems = [],
  totalValue,
  userData = {},
}) => {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return null;

  const contents = cartItems.map((item) => ({
    id: String(item.productId || item._id || ""),
    quantity: Number(item.quantity) || 1,
    item_price: Number(item.price) || 0,
  }));

  const contentIds = contents.map((c) => c.id).filter(Boolean);
  const numItems = contents.reduce((sum, c) => sum + c.quantity, 0);
  const computedValue =
    totalValue !== undefined
      ? Number(totalValue)
      : contents.reduce((sum, c) => sum + c.item_price * c.quantity, 0);

  return trackMetaEvent(
    "InitiateCheckout",
    {
      content_ids: contentIds,
      content_type: "product",
      contents,
      num_items: numItems,
      value: Number(computedValue.toFixed(2)),
      currency: "BDT",
    },
    { userData },
  );
};

export const trackAddPaymentInfo = ({
  cartItems = [],
  totalValue,
  userData = {},
}) => {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return null;

  const contents = cartItems.map((item) => ({
    id: String(item.productId || item._id || ""),
    quantity: Number(item.quantity) || 1,
    item_price: Number(item.price) || 0,
  }));

  const contentIds = contents.map((c) => c.id).filter(Boolean);
  const computedValue =
    totalValue !== undefined
      ? Number(totalValue)
      : contents.reduce((sum, c) => sum + c.item_price * c.quantity, 0);

  return trackMetaEvent(
    "AddPaymentInfo",
    {
      content_ids: contentIds,
      content_type: "product",
      contents,
      value: Number(computedValue.toFixed(2)),
      currency: "BDT",
    },
    { userData },
  );
};

/**
 * Browser Pixel Purchase event deduplicated with server-side CAPI Purchase
 * via the deterministic eventID `purchase_${orderId}`.
 */
export const trackPurchasePixel = ({
  orderId,
  products = [],
  totalValue = 0,
}) => {
  if (!orderId || typeof window === "undefined") return null;

  const storageKey = `meta_purchase_tracked_${orderId}`;
  try {
    if (sessionStorage.getItem(storageKey)) {
      return null;
    }
    sessionStorage.setItem(storageKey, "1");
  } catch {
    // ignore storage errors
  }

  const contents = Array.isArray(products)
    ? products.map((item) => ({
        id: String(item.productId || item._id || ""),
        quantity: Number(item.quantity) || 1,
        item_price: Number(item.price) || 0,
      }))
    : [];

  const contentIds = contents.map((c) => c.id).filter(Boolean);
  const numItems = contents.reduce((sum, c) => sum + c.quantity, 0);

  return trackMetaEvent(
    "Purchase",
    {
      currency: "BDT",
      value: Number(Number(totalValue || 0).toFixed(2)),
      order_id: String(orderId),
      content_type: "product",
      content_ids: contentIds,
      contents,
      num_items: numItems,
    },
    {
      eventId: `purchase_${orderId}`,
      sendPixel: true,
      sendCapi: false, // Already sent reliably from oiki-server on order/payment confirmation
    },
  );
};

export const trackCompleteRegistration = (userData = {}) => {
  return trackMetaEvent(
    "CompleteRegistration",
    {
      status: true,
    },
    { userData },
  );
};
