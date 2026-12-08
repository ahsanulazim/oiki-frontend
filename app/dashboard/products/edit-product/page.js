"use client";

import { getProductBySlug } from "@/api/productApi";
import Breadcrumbs from "@/components/dashboard/Breadcrumbs";
import ProductForm from "@/components/dashboard/products/add-product/ProductForm";
import Spinner from "@/components/skeleton/Spinner";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { LuArrowLeft, LuExternalLink, LuSave } from "react-icons/lu";

const EditProductContent = () => {
  const formRef = useRef();
  const [isPending, setIsPending] = useState(false);
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug");

  const {
    data: product,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["product", slug],
    queryFn: () => getProductBySlug(slug),
    enabled: Boolean(slug),
  });

  if (!slug) {
    return (
      <div className="p-10 text-center">
        <p className="font-semibold text-error">No product specified to edit.</p>
        <Link href="/dashboard/products" className="btn btn-sm btn-main mt-4">
          Back to Products
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return <Spinner />;
  }

  if (isError || !product) {
    return (
      <div className="p-10 text-center">
        <p className="font-semibold text-error">Product not found.</p>
        <Link href="/dashboard/products" className="btn btn-sm btn-main mt-4">
          Back to Products
        </Link>
      </div>
    );
  }

  return (
    <>
      <Breadcrumbs title="Products" subtitle="Edit Product" />
      <section className="mb-5 sticky top-0 z-20 bg-base-300/95 backdrop-blur py-3 -mx-4 px-4 border-b border-base-content/5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/products"
              className="btn btn-square btn-sm"
              aria-label="Back to products"
            >
              <LuArrowLeft />
            </Link>
            <h2 className="font-bold text-2xl">Edit Product</h2>
          </div>
          <div className="flex items-center gap-2">
            {(product.status || "published") === "published" && (
              <Link
                href={`/products/${encodeURIComponent(product.category || "all")}/${encodeURIComponent(product.slug)}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline btn-sm sm:btn-md"
              >
                <LuExternalLink /> View Live
              </Link>
            )}
            <button
              className={`btn btn-sm sm:btn-md ${isPending ? "" : "btn-main"}`}
              type="button"
              disabled={isPending}
              onClick={() => formRef.current?.requestSubmit()}
            >
              {isPending ? (
                <>
                  <span className="loading loading-spinner"></span> Saving...
                </>
              ) : (
                <>
                  <LuSave /> Update Product
                </>
              )}
            </button>
          </div>
        </div>
      </section>
      <section>
        <ProductForm
          key={product._id}
          ref={formRef}
          setIsPending={setIsPending}
          initialData={product}
        />
      </section>
    </>
  );
};

const EditProductPage = () => {
  return (
    <Suspense fallback={<Spinner />}>
      <EditProductContent />
    </Suspense>
  );
};

export default EditProductPage;
