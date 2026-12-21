import { useEffect, useRef, useState } from "react";

const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 5 * 1024 * 1024;

export default function useImageUpload(setUrl, setError) {
  const inputRef = useRef(null);
  const [selection, setSelection] = useState(null);
  const preview = selection?.preview;

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function selectFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    // Submit the stored File and allow choosing the same file again.
    event.target.value = "";
    if (!imageTypes.includes(file.type) || !file.size) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > maxBytes) {
      setError("Image size must not exceed 5 MB.");
      return;
    }

    setError("");
    setUrl("");
    setSelection({ file, preview: URL.createObjectURL(file) });
  }

  return {
    file: selection?.file,
    preview,
    inputRef,
    accept: imageTypes.join(","),
    selectFile,
    clearFile: () => setSelection(null),
  };
}
