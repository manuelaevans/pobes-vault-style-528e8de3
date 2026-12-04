const FOOTWEAR_CATEGORIES = ["shoe", "slide", "sneaker", "footwear", "trainer", "boot", "sandal", "croc"];
const WAIST_CATEGORIES = ["jean", "pant", "trouser", "short"];
const APPAREL_CATEGORIES = ["shirt", "hoodie", "jersey", "tee", "top", "sweat", "jacket", "tracksuit"];

export const SHOE_SIZES = Array.from({ length: 13 }, (_, index) => String(index + 35));
export const WAIST_SIZES = Array.from({ length: 8 }, (_, index) => String(28 + index * 2));
export const APPAREL_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

const matchesCategory = (category: string, keywords: string[]) => {
  const normalized = category.trim().toLowerCase();
  return keywords.some((keyword) => normalized.includes(keyword));
};

export function sizeOptionsForCategory(category: string): string[] {
  if (matchesCategory(category, FOOTWEAR_CATEGORIES)) return SHOE_SIZES;
  if (matchesCategory(category, WAIST_CATEGORIES)) return WAIST_SIZES;
  if (matchesCategory(category, APPAREL_CATEGORIES)) return APPAREL_SIZES;
  if (matchesCategory(category, ["accessor", "hat", "cap"])) return ["One Size"];
  return [...APPAREL_SIZES, "One Size"];
}

export function sizeChoices(category: string, selected: string[]): string[] {
  const options = sizeOptionsForCategory(category);
  const savedCustomSizes = selected.filter(
    (size) => !options.some((option) => option.toLowerCase() === size.toLowerCase()),
  );
  return [...options, ...savedCustomSizes];
}

export function toggleSize(selected: string[], size: string): string[] {
  return selected.includes(size)
    ? selected.filter((current) => current !== size)
    : [...selected, size];
}
