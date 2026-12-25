type FilePicker = (options: {
  suggestedName: string,
  types: { description: string, accept: Record<string, string[]> }[],
}) => Promise<{ createWritable: () => Promise<{ write: (data: Blob) => Promise<void>, close: () => Promise<void> }> }>;

export type SavedFile = { name: string, content: string, type: string, extension: string };

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Date and time for file names: 2026-12-25_11-24-45. */
export function fileStamp(date: Date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
  return `${day}_${[pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join("-")}`;
}

/** Text of a file, whether it was saved in UTF-8 or by an old Excel for Windows. */
export async function readTextFile(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function download(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking right away can cancel the download in Safari
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Asks where to save when the browser can, else downloads. False when the person cancels. */
export async function saveFile({ name, content, type, extension }: SavedFile): Promise<boolean> {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const picker = (window as unknown as { showSaveFilePicker?: FilePicker }).showSaveFilePicker;
  if (picker) {
    try {
      const handle = await picker({ suggestedName: name, types: [{ description: name, accept: { [type]: [extension] } }] });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    } catch (error) {
      if (isAbort(error)) return false;
      console.warn("[file.utils] save picker failed, downloading instead", error);
    }
  }
  download(name, blob);
  return true;
}

/** Opens the share menu, or downloads a text file without one. False when the person cancels. */
export async function shareText(title: string, text: string, fileName: string): Promise<boolean> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return true;
    } catch (error) {
      if (isAbort(error)) return false;
      console.warn("[file.utils] share failed, downloading instead", error);
    }
  }
  // The BOM keeps the accents in Windows Notepad
  download(fileName, new Blob([`\uFEFF${text}`], { type: "text/plain;charset=utf-8" }));
  return true;
}
