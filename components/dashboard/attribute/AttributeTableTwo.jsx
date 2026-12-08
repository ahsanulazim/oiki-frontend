"use client";

import { useQuery } from "@tanstack/react-query";
import { LuSlidersHorizontal } from "react-icons/lu";
import { getAllAttribute } from "@/api/attributeApi";
import AttributeCard from "./AttributeCard";

export default function AttributeTableTwo() {
  const {
    data: attributes = [],
    isLoading: isLoadingAttributes,
    isError: isErrorAttributes,
    refetch,
  } = useQuery({
    queryKey: ["attributes"],
    queryFn: getAllAttribute,
  });

  const attributeList = Array.isArray(attributes) ? attributes : [];

  return (
    <div className="space-y-6" id="admin-attributes-tab">
      {isLoadingAttributes ? (
        <div className="flex justify-center p-12">
          <span className="loading loading-spinner text-main"></span>
        </div>
      ) : isErrorAttributes ? (
        <div className="p-8 text-center border border-error/20 bg-base-100 rounded-2xl space-y-3">
          <p className="text-sm font-semibold text-error">
            Failed to load product attributes.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="btn btn-sm btn-outline"
          >
            Try Again
          </button>
        </div>
      ) : attributeList.length === 0 ? (
        <div className="p-10 text-center border border-base-300 bg-base-100 rounded-2xl shadow-2xs">
          <LuSlidersHorizontal className="w-10 h-10 opacity-30 mx-auto" />
          <p className="text-sm font-medium mt-3">
            No product variation attributes found.
          </p>
          <p className="text-xs opacity-60 mt-1">
            Add attributes like Color, Size, Fabric, or Length to use them in
            product variants.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {attributeList.map((attr) => (
            <AttributeCard key={attr._id || attr.slug} attribute={attr} />
          ))}
        </div>
      )}
    </div>
  );
}
