const BLOCKED_TAGS = [
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "applet",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "meta",
  "link",
  "base",
  "svg",
  "math",
];

/**
 * Client-side defense-in-depth HTML sanitizer before rendering rich-text
 * product descriptions with html-react-parser.
 */
export const sanitizeHtml = (dirty = "") => {
  if (typeof dirty !== "string" || !dirty) return "";

  let clean = dirty;

  clean = clean.replace(/<!--[\s\S]*?-->/g, "");

  for (const tag of BLOCKED_TAGS) {
    const pairedRegex = new RegExp(
      `<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`,
      "gi",
    );
    const selfClosingRegex = new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi");
    clean = clean.replace(pairedRegex, "").replace(selfClosingRegex, "");
  }

  clean = clean.replace(
    /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    "",
  );

  clean = clean.replace(
    /(\s(?:href|src|xlink:href|action|formaction)\s*=\s*)(["']?)\s*(?:javascript|vbscript|data)\s*:[^"'\s>]*\2/gi,
    '$1"#"',
  );

  clean = clean.replace(/expression\s*\([^)]*\)/gi, "");

  return clean;
};
