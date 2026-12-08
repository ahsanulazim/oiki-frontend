import z from "zod";

export const attributeOptionValidator = z.object({
  name: z.string().trim().min(1, "Option name is required"),
  slug: z.string().trim().min(1, "Option slug is required"),
  value: z.string().trim().min(1, "Option value is required"),
});

export const attributeValidator = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Attribute name must be at least 2 characters long"),
  slug: z
    .string()
    .trim()
    .min(1, "Attribute slug is required")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug can only contain lowercase letters, numbers, and hyphens",
    ),
  displayType: z.enum(["button", "color"]).default("button"),
  options: z
    .array(attributeOptionValidator)
    .min(1, "Add at least one variation option"),
});
