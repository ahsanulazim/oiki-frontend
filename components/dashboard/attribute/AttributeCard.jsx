"use client";

import Link from "next/link";
import { useRef } from "react";
import { LuListChecks, LuSquarePen, LuTrash2 } from "react-icons/lu";
import AddAttributeModalTwo from "./AddAttributeModalTwo";
import AttributeDeleteModal from "./AttributeDeleteModal";

const AttributeCard = ({ attribute }) => {
  const attributeEditRef = useRef(null);
  const attributeDeleteRef = useRef(null);

  const isColor =
    attribute?.displayType === "color" || attribute?.slug === "color";
  const optionList =
    Array.isArray(attribute?.options) && attribute.options.length > 0
      ? attribute.options
      : Array.isArray(attribute?.variations)
        ? attribute.variations.map((v) => ({ name: String(v), value: String(v) }))
        : [];

  return (
    <div className="card bg-base-100 border border-base-content/5 shadow-xs">
      <AddAttributeModalTwo
        isEditing={true}
        ref={attributeEditRef}
        attribute={attribute}
      />
      <AttributeDeleteModal
        ref={attributeDeleteRef}
        id={attribute._id}
        name={attribute.name}
      />
      <div className="card-body p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="card-title text-base truncate">{attribute.name}</h2>
            <p className="text-[11px] opacity-55">
              {optionList.length} option{optionList.length === 1 ? "" : "s"} &bull;{" "}
              {isColor ? "Color Swatch" : "Button / Pill"}
            </p>
          </div>
          <span className="badge badge-primary badge-soft badge-sm font-mono shrink-0">
            {attribute.slug}
          </span>
        </div>

        <div className="flex gap-1.5 flex-wrap mt-2 min-h-8">
          {optionList.length === 0 ? (
            <span className="text-xs opacity-50 italic">No options added</span>
          ) : (
            <>
              {optionList.slice(0, 6).map((opt, index) => (
                <span
                  key={`${opt.name}-${index}`}
                  className="badge badge-soft badge-sm gap-1.5"
                >
                  {isColor && (
                    <span
                      className="inline-block size-2.5 rounded-full border border-base-content/20 shrink-0"
                      style={{ backgroundColor: opt.value || "#000000" }}
                    />
                  )}
                  {opt.name}
                </span>
              ))}
              {optionList.length > 6 && (
                <span className="badge badge-ghost badge-sm">
                  +{optionList.length - 6} more
                </span>
              )}
            </>
          )}
        </div>

        <div className="card-actions justify-between items-center mt-4 pt-3 border-t border-base-200">
          <Link
            href={`/dashboard/attributes/${encodeURIComponent(attribute.slug)}`}
            className="btn btn-ghost btn-xs gap-1 text-main"
          >
            <LuListChecks className="size-3.5" /> Manage Options
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="btn btn-info btn-soft btn-xs gap-1"
              onClick={() => attributeEditRef.current?.showModal()}
            >
              <LuSquarePen className="size-3.5" /> Edit
            </button>
            <button
              type="button"
              className="btn btn-error btn-soft btn-xs btn-square"
              onClick={() => attributeDeleteRef.current?.showModal()}
              aria-label={`Delete ${attribute.name}`}
              title={`Delete ${attribute.name}`}
            >
              <LuTrash2 className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttributeCard;
