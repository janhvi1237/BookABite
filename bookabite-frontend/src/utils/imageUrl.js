export function optimizeImageUrl(imageUrl, width = 900) {
  if (!imageUrl) return '';

  try {
    const url = new URL(imageUrl);
    if (url.hostname !== 'images.unsplash.com') return imageUrl;

    url.searchParams.set('auto', 'format');
    url.searchParams.set('fit', 'crop');
    url.searchParams.set('w', String(Math.max(1, Math.round(width))));
    url.searchParams.set('q', '75');
    return url.toString();
  } catch {
    return imageUrl;
  }
}
