const NON_SPICY_CATEGORIES = ['dessert', 'beverage', 'drink'];

export function hasSpiceLevel(item) {
  const category = String(item?.category || '').toLowerCase();
  return Boolean(item?.spice_level)
    && !NON_SPICY_CATEGORIES.some((term) => category.includes(term));
}

export function getMenuHighlight(item) {
  if (Number(item?.rating) >= 4.8) return 'Top rated';
  if (Number(item?.popularity) >= 50) return 'Popular';
  return '';
}

export function getDistinctMenuItems(items) {
  const seenNames = new Set();
  const seenImages = new Set();

  return items.filter((item) => {
    const name = String(item?.name || '').trim().toLocaleLowerCase();
    const image = String(item?.image_url || item?.imageUrl || item?.image || '')
      .split(/[?#]/, 1)[0]
      .trim()
      .toLocaleLowerCase();

    if ((name && seenNames.has(name)) || (image && seenImages.has(image))) {
      return false;
    }

    if (name) seenNames.add(name);
    if (image) seenImages.add(image);
    return true;
  });
}
