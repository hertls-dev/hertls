export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Browsers throttle back-to-back downloads, so space the files out slightly. */
export async function downloadJsonFiles(files: Array<{ filename: string; data: unknown }>): Promise<void> {
  for (const [index, file] of files.entries()) {
    downloadJson(file.filename, file.data);
    if (index < files.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
    }
  }
}

/**
 * One file, already assembled elsewhere. The bundle arrives from the server as a single archive
 * now, which is also what the browser wanted: `downloadJsonFiles` below has to space its files
 * out because browsers throttle consecutive downloads, and there is nothing to space out here.
 */
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
