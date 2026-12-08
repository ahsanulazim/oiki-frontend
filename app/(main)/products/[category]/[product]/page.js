import ProductInfo from "@/components/product/ProductInfo";
import ProductTabs from "@/components/product/ProductTabs";
import ShopNav from "@/components/product/ShopNav";
import {
  getVariantPricing,
  normalizeProductVariants,
} from "@/lib/variantUtils";
import { notFound } from "next/navigation";

export const generateMetadata = async ({ params }) => {
  const { product } = await params;

  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/products/getProductBySlug/?slug=${encodeURIComponent(product)}`,
    );

    if (!res.ok) return { title: "Product Not Found | Oiki Lifestyle" };
    const productData = await res.json();
    if (
      !productData ||
      productData.status === "draft" ||
      productData.status === "archived"
    ) {
      return { title: "Product Not Found | Oiki Lifestyle" };
    }

    const cleanDescription = productData?.productDescription
      ? productData.productDescription
          .replace(/<[^>]*>?/gm, "")
          .replace(/\s+/g, " ")
          .trim()
      : "";
    const metaTitle =
      productData?.metaTitle?.trim() ||
      `${productData?.productName} | Oiki Lifestyle`;
    const metaDescription =
      productData?.metaDescription?.trim() ||
      cleanDescription.slice(0, 160) ||
      `Buy ${productData?.productName || "Product"} at the best price online on Oiki Lifestyle.`;

    const imageUrl =
      productData?.productImages?.[0] ||
      productData?.variantDetails?.[0]?.imageGallery?.[0] ||
      "/assets/oiki-logo.png";

    return {
      title: metaTitle,
      description: metaDescription,
      ...(Array.isArray(productData?.tags) && productData.tags.length > 0
        ? { keywords: productData.tags }
        : {}),
      openGraph: {
        title: metaTitle,
        description: metaDescription,
        images: [
          {
            url: imageUrl,
            width: 800,
            height: 800,
            alt: productData?.productName || "Product Image",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: metaTitle,
        description: metaDescription,
        images: [imageUrl],
      },
    };
  } catch {
    return { title: "Product | Oiki Lifestyle" };
  }
};

const ProductDetailPage = async ({ params }) => {
  const { product } = await params;

  let productData = null;
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/products/getProductBySlug/?slug=${encodeURIComponent(product)}`,
      {
        method: "GET",
        cache: "no-store",
      },
    );

    if (res.ok) {
      productData = await res.json();
    }
  } catch (error) {
    console.error("Error fetching product:", error);
  }

  if (
    !productData ||
    productData.status === "draft" ||
    productData.status === "archived"
  ) {
    notFound();
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://oiki.store";
  const productUrl = `${siteUrl}/products/${productData.category}/${productData.slug}`;
  const categoryUrl = `${siteUrl}/products/${productData.category}`;

  const cleanCategoryName = productData?.category
    ? productData.category
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : "Collection";

  const cleanDescription = productData?.productDescription
    ? productData.productDescription
        .replace(/<[^>]*>?/gm, "")
        .replace(/\s+/g, " ")
        .trim()
    : "";

  const normalized = normalizeProductVariants(productData);
  const totalStock = normalized.totalStock;

  const variantEffectivePrices = normalized.hasVariants
    ? normalized.variants
        .map((v) => getVariantPricing(v, productData).effectivePrice)
        .filter((p) => Number.isFinite(p) && p > 0)
    : [];

  const baseEffectivePrice = getVariantPricing(null, productData).effectivePrice;
  const lowPrice =
    variantEffectivePrices.length > 0
      ? Math.min(...variantEffectivePrices)
      : baseEffectivePrice;
  const highPrice =
    variantEffectivePrices.length > 0
      ? Math.max(...variantEffectivePrices)
      : baseEffectivePrice;

  const allImages = [
    ...(productData.productImages || []),
    ...(normalized.variantAttributes.flatMap((attr) =>
      (attr.options || []).flatMap((opt) => opt.imageGallery || []),
    ) || []),
    ...(productData.variantDetails?.flatMap((v) => v.imageGallery || []) || []),
  ].filter((url, idx, arr) => Boolean(url) && arr.indexOf(url) === idx);

  const availability =
    totalStock > 0
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";

  const offersJsonLd =
    normalized.hasVariants && lowPrice !== highPrice
      ? {
          "@type": "AggregateOffer",
          url: productUrl,
          priceCurrency: "BDT",
          lowPrice,
          highPrice,
          offerCount: normalized.variants.length,
          availability,
          seller: {
            "@type": "Organization",
            name: "Oiki Lifestyle",
          },
        }
      : {
          "@type": "Offer",
          url: productUrl,
          priceCurrency: "BDT",
          price: lowPrice,
          priceValidUntil: `${new Date(productData.updatedAt || productData.createdAt || "2026-01-01").getUTCFullYear() + 1}-12-31`,
          itemCondition: "https://schema.org/NewCondition",
          availability,
          seller: {
            "@type": "Organization",
            name: "Oiki Lifestyle",
          },
        };

  // 1. Schema.org Product JSON-LD (Rich Results for SERPs)
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productData.productName,
    image:
      allImages.length > 0 ? allImages : [`${siteUrl}/assets/oiki-logo.png`],
    description:
      productData.metaDescription?.trim() ||
      cleanDescription ||
      `Buy ${productData.productName} online at Oiki Lifestyle.`,
    sku: productData.sku || String(productData._id),
    brand: {
      "@type": "Brand",
      name: "Oiki Lifestyle",
    },
    offers: offersJsonLd,
  };

  // 2. Schema.org BreadcrumbList JSON-LD
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: siteUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: cleanCategoryName,
        item: categoryUrl,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: productData.productName,
        item: productUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ShopNav category={productData?.category} product={productData} />
      <ProductInfo product={productData} />
      <ProductTabs product={productData} />
    </>
  );
};

export default ProductDetailPage;
