"use client";

import { deleteProduct } from "@/api/productApi";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

const ProductDeleteModal = ({ ref, product, id, onDeleted }) => {
  const queryClient = useQueryClient();
  const targetId = product?._id || id;

  const mutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["adminProducts"] });
      toast.success("Product deleted successfully");
      ref?.current?.close();
      onDeleted?.();
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message || "Product could not be deleted",
      );
    },
  });

  const handleDelete = () => {
    if (!targetId || mutation.isPending) return;
    mutation.mutate(targetId);
  };

  return (
    <dialog ref={ref} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg">Delete Product?</h3>
        <div className="py-4 space-y-3">
          {product && (
            <div className="flex items-center gap-3 p-3 rounded-box bg-base-200">
              <img
                src={
                  product.productImages?.[0] ||
                  product.variantDetails?.[0]?.swatchImage ||
                  "/assets/oiki-logo.svg"
                }
                alt={product.productName}
                className="w-12 h-12 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="font-semibold truncate">{product.productName}</p>
                <p className="text-xs opacity-60">SKU: {product.sku || "N/A"}</p>
              </div>
            </div>
          )}
          <p className="text-sm opacity-80">
            This will permanently delete this product and its uploaded images.
          </p>
        </div>
        <div className="modal-action">
          <form method="dialog" className="w-full gap-3 flex">
            <button
              type="button"
              className="btn btn-error flex-1"
              disabled={mutation.isPending || !targetId}
              onClick={handleDelete}
            >
              {mutation.isPending ? (
                <span className="loading loading-spinner"></span>
              ) : (
                "Delete"
              )}
            </button>
            <button className="btn flex-1" disabled={mutation.isPending}>
              Cancel
            </button>
          </form>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button>close</button>
      </form>
    </dialog>
  );
};

export default ProductDeleteModal;
