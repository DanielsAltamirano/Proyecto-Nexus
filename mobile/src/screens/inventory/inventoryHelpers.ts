import { ListProductsParams } from '../../api/inventory';
import { Product, ProductCreatePayload } from '../../types/api';
import { normalizeSku } from '../../utils/formatters';

export type InventoryFilter = 'all' | 'controlled' | 'normal';

export const INVENTORY_PAGE_SIZE = 20;
export const MAX_STOCK = 2147483647;

export interface ProductFormValues {
    nombre: string;
    sku: string;
    precio: string;
    stock: string;
    categoryId: number | null;
    descripcion: string;
}

export type ProductFormErrors = Partial<
    Record<keyof ProductFormValues, string>
>;

export function productListParams(
    search: string,
    filter: InventoryFilter,
    page: number,
): ListProductsParams {
    return {
        page,
        per_page: INVENTORY_PAGE_SIZE,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(filter === 'all' ? {} : { controlled: filter === 'controlled' }),
    };
}

/** Preserve the server order while replacing duplicate records across pages. */
export function mergeProductPages(
    current: Product[],
    incoming: Product[],
): Product[] {
    const products = new Map(
        current.map(product => [product.id_producto, product]),
    );
    incoming.forEach(product => products.set(product.id_producto, product));
    return Array.from(products.values());
}

export function parseStockEntry(value: string): number | null {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
        return null;
    }
    const quantity = Number(trimmed);
    return Number.isSafeInteger(quantity) &&
        quantity > 0 &&
        quantity <= MAX_STOCK
        ? quantity
        : null;
}

export function validateProductForm(
    values: ProductFormValues,
): ProductFormErrors {
    const errors: ProductFormErrors = {};
    const name = values.nombre.trim();
    if (!name) {
        errors.nombre = 'Escribe el nombre del producto.';
    } else if (name.length > 255) {
        errors.nombre = 'El nombre admite hasta 255 caracteres.';
    }
    if (normalizeSku(values.sku).length > 50) {
        errors.sku = 'El SKU admite hasta 50 caracteres.';
    }
    // The API accepts zero. The database stores DECIMAL(10, 2).
    if (!/^\d{1,8}(?:[.,]\d{1,2})?$/.test(values.precio.trim())) {
        errors.precio =
            'Escribe un precio desde 0, con hasta 2 decimales, sin separadores de miles.';
    }
    const rawStock = values.stock.trim();
    const stock = Number(rawStock || '0');
    if (
        (rawStock !== '' && !/^\d+$/.test(rawStock)) ||
        !Number.isSafeInteger(stock) ||
        stock < 0 ||
        stock > MAX_STOCK
    ) {
        errors.stock = 'Escribe existencias enteras desde 0 hasta 2147483647.';
    }
    if (
        values.categoryId !== null &&
        (!Number.isSafeInteger(values.categoryId) || values.categoryId <= 0)
    ) {
        errors.categoryId = 'Selecciona una categoría válida.';
    }
    return errors;
}

export function productPayload(
    values: ProductFormValues,
): ProductCreatePayload {
    const sku = normalizeSku(values.sku);
    return {
        nombre: values.nombre.trim(),
        precio: Number(values.precio.trim().replace(',', '.')),
        stock: Number(values.stock.trim() || '0'),
        category_id: values.categoryId,
        ...(sku ? { sku } : {}),
        ...(values.descripcion.trim()
            ? { descripcion: values.descripcion.trim() }
            : {}),
    };
}
