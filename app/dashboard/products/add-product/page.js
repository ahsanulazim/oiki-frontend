"use client";

import Breadcrumbs from "@/components/dashboard/Breadcrumbs";
import ProductForm from "@/components/dashboard/products/add-product/ProductForm";
import Link from "next/link";
import { useRef, useState } from "react";
import { LuArrowLeft, LuSave } from "react-icons/lu";

const AddProductPage = () => {
  const formRef = useRef();
  const [isPending, setIsPending] = useState(false);

  return (
    <>
      <Breadcrumbs title="Products" subtitle="Add Product" />
      <section className="mb-5 sticky top-0 z-20 bg-base-300/95 backdrop-blur py-3 -mx-4 px-4 border-b border-base-content/5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/products"
              className="btn btn-square btn-sm"
              aria-label="Back to products"
            >
              <LuArrowLeft />
            </Link>
            <h2 className="font-bold text-2xl">Add Product</h2>
          </div>
          <button
            className={`btn ${isPending ? "" : "btn-main"}`}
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
                <LuSave /> Save
              </>
            )}
          </button>
        </div>
      </section>
      <section>
        <div>
          <ProductForm ref={formRef} setIsPending={setIsPending} />
        </div>
      </section>
    </>
  );
};

export default AddProductPage;
