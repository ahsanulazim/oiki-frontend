"use client";

import { createVariation, updateVariation } from "@/api/typeApi";
import { capitalizeLabel, sanitizeSlug } from "@/lib/variantUtils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";

const TypeModal = ({ ref, type, editingVariation = null, onClose }) => {
  const isEditing = Boolean(editingVariation?._id);
  const typeName = capitalizeLabel(type || "option");
  const isColor = type === "color";

  const {
    handleSubmit,
    reset,
    register,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: "",
      slug: "",
      value: isColor ? "#000000" : "",
    },
  });

  useEffect(() => {
    if (editingVariation) {
      reset({
        name: editingVariation.name || "",
        slug: editingVariation.slug || "",
        value: editingVariation.value || (isColor ? "#000000" : ""),
      });
    } else {
      reset({
        name: "",
        slug: "",
        value: isColor ? "#000000" : "",
      });
    }
  }, [editingVariation, isColor, reset]);

  const queryClient = useQueryClient();

  const closeModal = () => {
    ref?.current?.close();
    reset({
      name: "",
      slug: "",
      value: isColor ? "#000000" : "",
    });
    onClose?.();
  };

  const mutation = useMutation({
    mutationFn: (payload) =>
      isEditing
        ? updateVariation({ id: editingVariation._id, variationData: payload })
        : createVariation(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["variations"] });
      queryClient.invalidateQueries({ queryKey: ["attributes"] });
      toast.success(
        res?.message ||
          `${typeName} ${isEditing ? "updated" : "created"} successfully`,
      );
      closeModal();
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          `Failed to ${isEditing ? "update" : "create"} ${typeName}`,
      );
    },
  });

  const onSubmit = (data) => {
    const cleanSlug = sanitizeSlug(data.slug || data.name);
    mutation.mutate({
      name: data.name.trim(),
      slug: cleanSlug,
      value: String(data.value || "").trim(),
      attributeSlug: type,
    });
  };

  return (
    <dialog ref={ref} className="modal">
      <div className="modal-box">
        <form className="fieldset space-y-1" onSubmit={handleSubmit(onSubmit)}>
          <h2 className="text-lg font-bold mb-2">
            {isEditing ? `Edit ${typeName}` : `Add New ${typeName}`}
          </h2>

          <label htmlFor="variation-name" className="label">
            {typeName} Name<span className="text-error">*</span>
          </label>
          <input
            id="variation-name"
            type="text"
            className={`input w-full ${errors.name ? "input-error" : ""}`}
            placeholder={`${typeName} Name`}
            {...register("name", {
              required: `${typeName} Name is required`,
              onChange: (e) => {
                if (!isEditing) {
                  setValue("slug", sanitizeSlug(e.target.value));
                }
              },
            })}
          />
          {errors.name && (
            <p className="text-error text-xs">{errors.name.message}</p>
          )}

          <label htmlFor="variation-slug" className="label">
            Slug<span className="text-error">*</span>
          </label>
          <input
            id="variation-slug"
            type="text"
            className={`input w-full font-mono text-sm ${errors.slug ? "input-error" : ""}`}
            placeholder="slug-name"
            {...register("slug", {
              required: "Slug is required",
              pattern: {
                value: /^[a-z0-9-]+$/i,
                message: "Slug can only contain letters, numbers, and hyphens",
              },
            })}
          />
          {errors.slug && (
            <p className="text-error text-xs">{errors.slug.message}</p>
          )}

          <label htmlFor="variation-value" className="label">
            {isColor ? "Color Swatch" : "Display Value"}
            <span className="text-error">*</span>
          </label>
          {isColor ? (
            <input
              id="variation-value"
              type="color"
              className="size-12 rounded-md border border-base-300 p-0.5 cursor-pointer"
              {...register("value", {
                required: `${typeName} color value is required`,
              })}
            />
          ) : (
            <input
              id="variation-value"
              type="text"
              className={`input w-full ${errors.value ? "input-error" : ""}`}
              placeholder="e.g. M, XL, Cotton"
              {...register("value", {
                required: `${typeName} value is required`,
              })}
            />
          )}
          {errors.value && (
            <p className="text-error text-xs">{errors.value.message}</p>
          )}

          <div className="flex gap-2 mt-5">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="btn btn-main flex-1"
            >
              {mutation.isPending ? (
                <span className="loading loading-spinner loading-xs"></span>
              ) : isEditing ? (
                `Update ${typeName}`
              ) : (
                `Add ${typeName}`
              )}
            </button>
            <button
              type="button"
              disabled={mutation.isPending}
              className="btn btn-outline flex-1"
              onClick={closeModal}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button onClick={closeModal}>close</button>
      </form>
    </dialog>
  );
};

export default TypeModal;
