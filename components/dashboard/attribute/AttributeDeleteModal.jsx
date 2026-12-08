"use client";

import { deleteAttribute } from "@/api/attributeApi";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

const AttributeDeleteModal = ({ ref, id, name }) => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: deleteAttribute,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["attributes"] });
      queryClient.invalidateQueries({ queryKey: ["variations"] });
      toast.warn(data?.message || "Attribute deleted");
      ref?.current?.close();
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message || "Attribute could not be deleted",
      );
    },
  });

  return (
    <dialog ref={ref} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg">Delete Attribute?</h3>
        <p className="py-4 text-sm opacity-80">
          This will permanently delete{" "}
          <strong>{name || "this attribute"}</strong> and its saved options from
          the catalog. Existing products will keep their already-saved variant
          values.
        </p>
        <div className="modal-action">
          <form method="dialog" className="w-full gap-3 flex">
            <button
              type="button"
              className="btn btn-error flex-1"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(id)}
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

export default AttributeDeleteModal;
