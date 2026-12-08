"use client";

import Link from "next/link";
import { useRef } from "react";
import { LuArrowLeft, LuPlus } from "react-icons/lu";
import TypeModal from "./TypeModal";
import { capitalizeLabel } from "@/lib/variantUtils";

const Action = ({ type }) => {
  const variationRef = useRef();
  const label = capitalizeLabel(type || "option");

  return (
    <section className="mb-5">
      <TypeModal type={type} ref={variationRef} />
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/attributes"
            className="btn btn-square btn-sm"
            aria-label="Back to Attributes"
          >
            <LuArrowLeft />
          </Link>
          <div>
            <h2 className="font-bold text-2xl">{label} Options</h2>
            <p className="text-xs opacity-60">
              Manage reusable {label.toLowerCase()} choices used across product
              variants.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-main"
          onClick={() => variationRef.current?.showModal()}
        >
          <LuPlus /> Add {label}
        </button>
      </div>
    </section>
  );
};

export default Action;
