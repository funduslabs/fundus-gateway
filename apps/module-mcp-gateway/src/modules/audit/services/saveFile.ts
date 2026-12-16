/**
 * Hands the browser a file to save, as a download of an object URL; the
 * URL is released right after the click.
 * @param blob The content of the file.
 * @param name The name of the file.
 */
export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
