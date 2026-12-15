/** Verify that the protected endpoint actually returned the requested file type. */
export async function saveDownload(response: Response, expectedMime:string, fallback:string) {
  if (!response.ok) {
    const data=await response.json().catch(()=>({})) as {error?:string};
    throw new Error(data.error || "Export failed. Please try again.");
  }
  if(response.headers.get("content-type")?.split(";")[0].trim()!==expectedMime) {
    throw new Error("The server did not return the requested file.");
  }
  const blob=await response.blob();
  if(!blob.size)throw new Error("The server returned an empty file.");
  const name=response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] || fallback;
  const href=URL.createObjectURL(blob);
  try {
    const a=document.createElement("a");a.href=href;a.download=name;
    document.body.appendChild(a);
    try { a.click(); } finally { a.remove(); }
  } finally {
    setTimeout(()=>URL.revokeObjectURL(href),30_000);
  }
}
export const XLSX_MIME="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
