export const MAX_TITLE_LENGTH = 300;
export const MAX_CONTENT_LENGTH = 40_000;

export function isHttpImageUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export function validatePostFields({ title, content, imageUrl }) {
  if (!title) return "Post title is required.";
  if (title.length > MAX_TITLE_LENGTH) return `Title cannot exceed ${MAX_TITLE_LENGTH} characters.`;
  if (content.length > MAX_CONTENT_LENGTH) return `Body cannot exceed ${MAX_CONTENT_LENGTH} characters.`;
  if (imageUrl && !isHttpImageUrl(imageUrl)) return "Enter a valid HTTP or HTTPS image URL.";
  return "";
}
