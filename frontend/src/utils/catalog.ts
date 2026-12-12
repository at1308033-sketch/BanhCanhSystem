import { Category, Product } from '../types';

const SIDE_ADDON_SLUGS = new Set([
  'do-an-kem',
  'topping',
  'toppings',
  'an-kem',
  'side-dish',
]);

const SIDE_ADDON_NAMES = new Set([
  'đồ ăn kèm',
  'do an kem',
  'món ăn kèm',
  'mon an kem',
  'topping',
  'topping thêm',
]);

export function isSideAddonCategory(category?: Pick<Category, 'name' | 'slug'> | null): boolean {
  if (!category) return false;
  if (category.slug && SIDE_ADDON_SLUGS.has(category.slug.trim().toLowerCase())) {
    return true;
  }
  if (category.name && SIDE_ADDON_NAMES.has(category.name.trim().toLowerCase())) {
    return true;
  }
  return false;
}

export function isSideAddonProduct(
  product?: Pick<Product, 'categoryId' | 'categoryName'> | null,
  categories?: Category[]
): boolean {
  if (!product) return false;
  if (product.categoryName && SIDE_ADDON_NAMES.has(product.categoryName.trim().toLowerCase())) {
    return true;
  }
  if (product.categoryId !== undefined && categories && categories.length > 0) {
    const matched = categories.find((c) => c.id === product.categoryId);
    if (matched && isSideAddonCategory(matched)) {
      return true;
    }
  }
  return false;
}
