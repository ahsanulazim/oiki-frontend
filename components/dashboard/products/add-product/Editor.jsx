"use client";

import dynamic from "next/dynamic";
import { Controller } from "react-hook-form";

const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false });

const hasVisibleText = (html) => {
  if (!html || typeof html !== "string") return false;
  const plain = html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;|\u00A0/g, " ")
    .trim();
  return plain.length > 0;
};

const Editor = ({ control, errors }) => {
  const formats = [
    "header",
    "bold",
    "italic",
    "underline",
    "strike",
    "list",
    "align",
    "blockquote",
    "code-block",
    "link",
  ];

  const modules = {
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      ["bold", "italic", "underline", "strike"],
      [{ list: "ordered" }, { list: "bullet" }],
      [{ align: [] }],
      ["blockquote", "code-block"],
      ["link"],
      ["clean"],
    ],
  };

  return (
    <>
      <Controller
        name="productDescription"
        rules={{
          validate: (value) =>
            hasVisibleText(value) || "Product Description is required",
        }}
        control={control}
        render={({ field }) => (
          <ReactQuill
            theme="snow"
            className="border border-gray-300 rounded-md"
            {...field}
            modules={modules}
            formats={formats}
          />
        )}
      />
      {errors.productDescription && (
        <p className="text-red-600 text-sm mt-1">
          {errors.productDescription.message}
        </p>
      )}
    </>
  );
};

export default Editor;
