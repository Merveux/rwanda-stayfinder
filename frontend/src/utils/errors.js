/** Turn a DRF error response into one readable message. */
export function apiErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  if (!err?.response) {
    return err?.code === "ECONNABORTED"
      ? "The server took too long to respond. Please try again."
      : "Cannot reach the server. Check your connection and try again.";
  }
  const { status, data } = err.response;
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (!data || typeof data !== "object") return fallback;
  if (typeof data.detail === "string") return data.detail;
  const parts = [];
  for (const [field, val] of Object.entries(data)) {
    const msg = Array.isArray(val) ? val.flat().join(" ") : typeof val === "string" ? val : JSON.stringify(val);
    parts.push(field === "non_field_errors" || field === "detail" ? msg : `${field.replace(/_/g, " ")}: ${msg}`);
  }
  return parts.join(" ") || fallback;
}

/** Map DRF field errors onto react-hook-form fields. Returns true if any field was set. */
export function applyFieldErrors(err, setError) {
  const data = err?.response?.data;
  if (!data || typeof data !== "object") return false;
  let any = false;
  for (const [field, val] of Object.entries(data)) {
    if (field === "detail" || field === "non_field_errors") continue;
    setError(field, { type: "server", message: Array.isArray(val) ? val.join(" ") : String(val) });
    any = true;
  }
  return any;
}
