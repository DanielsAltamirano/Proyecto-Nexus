import { Product } from '../../../types/api';
import {
    MAX_STOCK,
    ProductFormValues,
    mergeProductPages,
    parseStockEntry,
    productListParams,
    productPayload,
    validateProductForm,
} from '../inventoryHelpers';

const validForm: ProductFormValues = {
    nombre: ' Paracetamol ',
    sku: ' par 500 ',
    precio: '125,50',
    stock: '0',
    categoryId: 3,
    descripcion: ' Caja con 10 tabletas ',
};

describe('contrato de inventario', () => {
    it('envía false explícito para Normales y omite controlled para Todos', () => {
        expect(productListParams('  paracetamol  ', 'normal', 2)).toEqual({
            page: 2,
            per_page: 20,
            search: 'paracetamol',
            controlled: false,
        });
        expect(productListParams('', 'controlled', 1).controlled).toBe(true);
        expect(productListParams('', 'all', 1)).not.toHaveProperty(
            'controlled',
        );
    });

    it('acepta precio y existencias cero, según el backend', () => {
        expect(
            validateProductForm({ ...validForm, precio: '0', stock: '0' }),
        ).toEqual({});
        expect(
            productPayload({ ...validForm, precio: '0', stock: '' }),
        ).toMatchObject({ precio: 0, stock: 0 });
    });

    it('normaliza campos y decimales antes de registrar un producto', () => {
        expect(validateProductForm(validForm)).toEqual({});
        expect(productPayload(validForm)).toEqual({
            nombre: 'Paracetamol',
            sku: 'PAR500',
            precio: 125.5,
            stock: 0,
            category_id: 3,
            descripcion: 'Caja con 10 tabletas',
        });
    });

    it('omite el SKU vacío para permitir su generación en el servidor', () => {
        expect(
            productPayload({ ...validForm, sku: '  ', descripcion: ' ' }),
        ).not.toHaveProperty('sku');
        expect(
            productPayload({ ...validForm, sku: '  ', descripcion: ' ' }),
        ).not.toHaveProperty('descripcion');
    });

    it.each([
        '-1',
        'Infinity',
        'NaN',
        '1e4',
        '1,250.00',
        '1.234',
        '100000000',
        '',
    ])('rechaza el precio inválido %s', precio => {
        expect(
            validateProductForm({ ...validForm, precio }).precio,
        ).toBeDefined();
    });

    it('acepta el límite DECIMAL(10,2)', () => {
        expect(
            validateProductForm({ ...validForm, precio: '99999999.99' }).precio,
        ).toBeUndefined();
    });

    it.each(['-1', '1.5', '1e2', '2147483648', 'Infinity'])(
        'rechaza el stock inicial inválido %s',
        stock => {
            expect(
                validateProductForm({ ...validForm, stock }).stock,
            ).toBeDefined();
        },
    );

    it('valida nombres, SKU y categorías antes de enviar', () => {
        expect(
            validateProductForm({ ...validForm, nombre: '  ' }).nombre,
        ).toBeDefined();
        expect(
            validateProductForm({ ...validForm, nombre: 'x'.repeat(256) })
                .nombre,
        ).toBeDefined();
        expect(
            validateProductForm({ ...validForm, sku: 'x'.repeat(51) }).sku,
        ).toBeDefined();
        expect(
            validateProductForm({ ...validForm, categoryId: -1 }).categoryId,
        ).toBeDefined();
    });

    it.each([
        '',
        '0',
        '-5',
        '+5',
        '2.5',
        '1e3',
        '2,000',
        'Infinity',
        '2147483648',
    ])('no acepta una entrada insegura %s', amount => {
        expect(parseStockEntry(amount)).toBeNull();
    });

    it('acepta únicamente entradas enteras positivas dentro de int32', () => {
        expect(parseStockEntry(' 20 ')).toBe(20);
        expect(parseStockEntry(String(MAX_STOCK))).toBe(MAX_STOCK);
    });

    it('no duplica productos al paginar y conserva la versión más reciente', () => {
        const first = {
            id_producto: 1,
            nombre: 'Primero',
            stock_total: 1,
        } as Product;
        const second = {
            id_producto: 2,
            nombre: 'Segundo',
            stock_total: 2,
        } as Product;
        expect(
            mergeProductPages([first], [{ ...first, stock_total: 5 }, second]),
        ).toEqual([{ ...first, stock_total: 5 }, second]);
    });
});
