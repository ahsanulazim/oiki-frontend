import Breadcrumbs from "@/components/dashboard/Breadcrumbs";
import ProductData from "@/components/dashboard/products/ProductData";
import Link from "next/link";
import { LuPlus } from "react-icons/lu";

const ProductsPage = () => {
  return (
    <>
      <Breadcrumbs title="Products" />
      <section className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-2xl">Products</h2>
            <p className="text-xs opacity-60">
              Manage your catalog, pricing, variants, and inventory levels.
            </p>
          </div>
          <Link
            href="/dashboard/products/add-product"
            className="btn btn-main btn-sm sm:btn-md"
          >
            <LuPlus /> Add Product
          </Link>
        </div>
      </section>
      <section>
        <ProductData />
      </section>
    </>
  );
};

export default ProductsPage;
