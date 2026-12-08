"use client";

import { deleteVariation } from "@/api/typeApi";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

const TypeDeleteModal = ({ ref, variation, onDeleted }) => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: deleteVariation,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["variations"] });
      queryClient.invalidateQueries({ queryKey: ["attributes"] });
      toast.success(res?.message || "Variation deleted");
      ref?.current?.close();
      onDeleted?.();
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message || "Variation could not be deleted",
      );
    },
  });

  return (
    <dialog ref={ref} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg">Delete Variation?</h3>
        <p className="py-4 text-sm opacity-80">
          This will permanently delete{" "}
          <strong>{variation?.name || "this variation"}</strong>.
        </p>
        <div className="modal-action">
          <form method="dialog" className="w-full gap-3 flex">
            <button
              type="button"
              className="btn btn-error flex-1"
              disabled={mutation.isPending || !variation?._id}
              onClick={() => variation?._id && mutation.mutate(variation._id)}
            >
              {mutation.isPending ? (
                <span className="loading loading-spinner loading-xs"></span>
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

export default TypeDeleteModal;
