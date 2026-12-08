"use client";

import { getAllVariationsAsType } from "@/api/typeApi";
import { useQuery } from "@tanstack/react-query";
import { LuSquarePen, LuTrash2 } from "react-icons/lu";
import TypeDeleteModal from "./TypeDeleteModal";
import TypeModal from "./TypeModal";
import { useRef, useState } from "react";

const TypesTable = ({ type }) => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["variations", type],
    queryFn: () => getAllVariationsAsType(type),
    enabled: Boolean(type),
  });

  const variations = Array.isArray(data) ? data : [];
  const [selectedForDelete, setSelectedForDelete] = useState(null);
  const [selectedForEdit, setSelectedForEdit] = useState(null);
  const deleteModalRef = useRef(null);
  const editModalRef = useRef(null);

  const openDeleteModal = (variation) => {
    setSelectedForDelete(variation);
    deleteModalRef.current?.showModal();
  };

  const openEditModal = (variation) => {
    setSelectedForEdit(variation);
    editModalRef.current?.showModal();
  };

  return (
    <>
      <TypeDeleteModal
        ref={deleteModalRef}
        variation={selectedForDelete}
        onDeleted={() => setSelectedForDelete(null)}
      />
      <TypeModal
        ref={editModalRef}
        type={type}
        editingVariation={selectedForEdit}
        onClose={() => setSelectedForEdit(null)}
      />

      <div className="overflow-x-auto rounded-box border border-base-content/5 bg-base-100">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Slug</th>
              <th>Preview</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="4" className="text-center py-8">
                  <span className="loading loading-spinner text-main"></span>
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan="4" className="text-center py-8 space-y-2">
                  <p className="text-error font-medium">
                    Failed to load variations.
                  </p>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="btn btn-xs btn-outline"
                  >
                    Try Again
                  </button>
                </td>
              </tr>
            ) : variations.length === 0 ? (
              <tr>
                <td colSpan="4" className="text-center py-8 opacity-60">
                  No options found for this attribute yet.
                </td>
              </tr>
            ) : (
              variations.map((variation) => (
                <tr key={variation._id || variation.slug}>
                  <td className="font-medium">{variation.name}</td>
                  <td className="font-mono text-xs opacity-70">
                    {variation.slug}
                  </td>
                  <td>
                    {type === "color" ? (
                      <div className="flex items-center gap-2">
                        <div
                          className="size-7 rounded-full border border-base-content/15"
                          style={{ backgroundColor: variation.value }}
                        />
                        <span className="font-mono text-xs opacity-60">
                          {variation.value}
                        </span>
                      </div>
                    ) : (
                      <span className="badge badge-outline font-medium">
                        {variation.value}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        className="btn btn-info btn-soft btn-sm btn-square"
                        onClick={() => openEditModal(variation)}
                        aria-label={`Edit ${variation.name}`}
                        title={`Edit ${variation.name}`}
                      >
                        <LuSquarePen />
                      </button>
                      <button
                        type="button"
                        className="btn btn-error btn-soft btn-sm btn-square"
                        onClick={() => openDeleteModal(variation)}
                        aria-label={`Delete ${variation.name}`}
                        title={`Delete ${variation.name}`}
                      >
                        <LuTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default TypesTable;
