/** URL of a generated image in public/img/, respecting the deploy base path. Photos of recipes imported online have a full address. */
export function imageUrl(file: string): string {
  return file.startsWith("https://") ? file : `${import.meta.env.BASE_URL}img/${file}`;
}
