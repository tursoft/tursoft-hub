import cvData from "@/data/cv.json";

/** Downloads a same-origin file under the given name (the `download` attribute renames it). */
function downloadAs(url: string, fileName: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const downloadCompactCv = () =>
  downloadAs(cvData.general.compactDownloadUrl, cvData.general.compactDownloadFileName);

export const downloadDetailedCv = () =>
  downloadAs(cvData.general.downloadUrl, cvData.general.downloadFileName);
