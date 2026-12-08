import React from 'react';
import TestRenderer, { act, ReactTestRenderer } from 'react-test-renderer';
import { Alert, TextInput } from 'react-native';
import {
    getProduct,
    listProducts,
    deleteProduct,
    updateProductStock,
    createProduct,
} from '../../../api/inventory';
import { listCategories } from '../../../api/catalogs';
import { useAuth } from '../../../context/AuthContext';
import { PaginatedResponse, Product } from '../../../types/api';
import { ProductDetailModal } from '../ProductDetailModal';
import { ProductFormModal } from '../ProductFormModal';
import { StockAdjustModal } from '../StockAdjustModal';
import { InventoryButton } from '../InventoryUi';
import { useInventoryCatalog } from '../useInventoryCatalog';
import { InventoryFilter } from '../inventoryHelpers';

jest.mock('../../../api/inventory', () => ({
    listProducts: jest.fn(),
    getProduct: jest.fn(),
    deleteProduct: jest.fn(),
    updateProductStock: jest.fn(),
    createProduct: jest.fn(),
}));
jest.mock('../../../api/catalogs', () => ({ listCategories: jest.fn() }));
jest.mock('../../../api/client', () => ({
    extractApiError: (error: Error) => error.message,
}));
jest.mock('../../../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@react-navigation/native', () => {
    const ReactModule = require('react');
    return {
        useFocusEffect: (effect: () => (() => void) | void) =>
            ReactModule.useEffect(effect, [effect]),
    };
});
jest.mock('react-native-safe-area-context', () => {
    const Native = require('react-native');
    return { SafeAreaView: Native.View };
});

const product: Product = {
    id_producto: 5,
    nombre: 'Paracetamol',
    sku: 'PAR-500',
    precio: 25,
    stock_total: 15,
    is_controlled: false,
    prescription_required: false,
    active_ingredient: 'Paracetamol',
    presentation: 'Tabletas',
    descripcion: null,
    categoria: 'General',
    proveedor: 'Proveedor',
    lotes_activos: 2,
};

const mockedList = jest.mocked(listProducts);
const mockedGet = jest.mocked(getProduct);
const mockedDelete = jest.mocked(deleteProduct);
const mockedStock = jest.mocked(updateProductStock);
const mockedCreate = jest.mocked(createProduct);
const mockedCategories = jest.mocked(listCategories);
const mockedAuth = jest.mocked(useAuth);
let renderer: ReactTestRenderer | null;

function setRoles(roles: string[]) {
    mockedAuth.mockReturnValue({
        hasRole: permitted => permitted.some(role => roles.includes(role)),
    } as ReturnType<typeof useAuth>);
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
}

function page(
    items: Product[],
    current = 1,
    totalPages = 1,
): PaginatedResponse<Product> {
    return {
        success: true,
        data: items,
        meta: {
            pagina_actual: current,
            total_paginas: totalPages,
            por_pagina: 20,
            total_registros: 40,
        },
    };
}

beforeEach(() => {
    jest.clearAllMocks();
    renderer = null;
    setRoles(['admin']);
    mockedGet.mockResolvedValue({ success: true, data: product });
    mockedCategories.mockResolvedValue({
        success: true,
        data: [{ id: 1, name: 'General', description: null }],
    });
});

afterEach(async () => {
    if (renderer) {
        await act(async () => {
            renderer?.unmount();
        });
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe('catálogo asíncrono', () => {
    let state: ReturnType<typeof useInventoryCatalog>;
    function Probe({
        search = '',
        filter = 'all',
    }: {
        search?: string;
        filter?: InventoryFilter;
    }) {
        state = useInventoryCatalog(search, filter, true);
        return null;
    }

    it('ignora una búsqueda antigua cuando termina después de la más reciente', async () => {
        jest.useFakeTimers();
        const old = deferred<PaginatedResponse<Product>>();
        mockedList
            .mockReturnValueOnce(old.promise)
            .mockResolvedValueOnce(
                page([{ ...product, id_producto: 8, nombre: 'Ibuprofeno' }]),
            );
        await act(async () => {
            renderer = TestRenderer.create(<Probe search="para" />);
        });
        await act(async () => {
            jest.advanceTimersByTime(300);
        });
        await act(async () => {
            renderer?.update(<Probe search="ibu" />);
        });
        await act(async () => {
            jest.advanceTimersByTime(300);
        });
        expect(state.products[0].nombre).toBe('Ibuprofeno');
        await act(async () => {
            old.resolve(page([product]));
        });
        expect(state.products[0].nombre).toBe('Ibuprofeno');
    });

    it('reinicia la paginación al filtrar y no mezcla una página anterior pendiente', async () => {
        jest.useFakeTimers();
        const oldPage = deferred<PaginatedResponse<Product>>();
        mockedList
            .mockResolvedValueOnce(page([product], 1, 2))
            .mockReturnValueOnce(oldPage.promise)
            .mockResolvedValueOnce(
                page([{ ...product, id_producto: 9, is_controlled: true }]),
            );
        await act(async () => {
            renderer = TestRenderer.create(<Probe />);
        });
        await act(async () => {
            jest.runOnlyPendingTimers();
        });
        await act(async () => {
            state.loadMore();
            state.loadMore();
        });
        expect(mockedList).toHaveBeenCalledTimes(2);
        await act(async () => {
            renderer?.update(<Probe filter="controlled" />);
        });
        await act(async () => {
            jest.runOnlyPendingTimers();
        });
        await act(async () => {
            oldPage.resolve(page([{ ...product, id_producto: 6 }], 2, 2));
        });
        expect(state.products.map(item => item.id_producto)).toEqual([9]);
        expect(mockedList).toHaveBeenLastCalledWith({
            page: 1,
            per_page: 20,
            controlled: true,
        });
    });
});

describe('permisos y bajas', () => {
    it.each([
        ['Personal de Mostrador', false, false],
        ['Doctor', false, false],
        ['compras', true, false],
        ['admin', true, true],
        ['superadmin', true, true],
    ])(
        'muestra acciones correctas para %s',
        async (role, canAdjust, canDelete) => {
            setRoles([String(role)]);
            await act(async () => {
                renderer = TestRenderer.create(
                    <ProductDetailModal
                        productId={5}
                        onClose={jest.fn()}
                        onAdjustStock={jest.fn()}
                        onDeleted={jest.fn()}
                    />,
                );
            });
            const buttons = renderer!.root
                .findAllByType(InventoryButton)
                .map(button => button.props.testID);
            expect(buttons.includes('inventory-open-stock')).toBe(canAdjust);
            expect(buttons.includes('inventory-delete-product')).toBe(
                canDelete,
            );
            expect(mockedGet).toHaveBeenCalledWith(5);
        },
    );

    it('cancelar la confirmación no elimina y un 403 conserva el producto', async () => {
        const removed = jest.fn();
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
        mockedDelete.mockRejectedValue(new Error('Acceso denegado (403).'));
        await act(async () => {
            renderer = TestRenderer.create(
                <ProductDetailModal
                    productId={5}
                    onClose={jest.fn()}
                    onAdjustStock={jest.fn()}
                    onDeleted={removed}
                />,
            );
        });
        const button = () =>
            renderer!.root
                .findAllByType(InventoryButton)
                .find(
                    item => item.props.testID === 'inventory-delete-product',
                )!;
        await act(async () => {
            button().props.onPress();
        });
        await act(async () => {
            alert.mock.calls[0][2]?.[0].onPress?.();
        });
        expect(mockedDelete).not.toHaveBeenCalled();
        await act(async () => {
            button().props.onPress();
        });
        await act(async () => {
            alert.mock.calls[1][2]?.[1].onPress?.();
        });
        expect(mockedDelete).toHaveBeenCalledWith(5);
        expect(removed).not.toHaveBeenCalled();
        expect(JSON.stringify(renderer!.toJSON())).toContain(
            'Acceso denegado (403).',
        );
    });

    it('un detalle 404 no expone acciones sobre datos anteriores', async () => {
        mockedGet.mockRejectedValue(new Error('Producto no encontrado (404).'));
        await act(async () => {
            renderer = TestRenderer.create(
                <ProductDetailModal
                    productId={5}
                    onClose={jest.fn()}
                    onAdjustStock={jest.fn()}
                    onDeleted={jest.fn()}
                />,
            );
        });
        expect(
            renderer!.root
                .findAllByType(InventoryButton)
                .map(button => button.props.testID),
        ).not.toContain('inventory-delete-product');
        expect(JSON.stringify(renderer!.toJSON())).toContain(
            'Producto no encontrado',
        );
    });
});

describe('formularios de inventario', () => {
    it('impide enviar existencias dos veces y utiliza el resultado real del servidor', async () => {
        const pending =
            deferred<Awaited<ReturnType<typeof updateProductStock>>>();
        mockedStock.mockReturnValue(pending.promise);
        const saved = jest.fn();
        await act(async () => {
            renderer = TestRenderer.create(
                <StockAdjustModal
                    product={product}
                    onClose={jest.fn()}
                    onSaved={saved}
                />,
            );
        });
        await act(async () => {
            renderer!.root.findByType(TextInput).props.onChangeText('5');
        });
        const submit = renderer!.root.findByType(InventoryButton).props.onPress;
        await act(async () => {
            submit();
            submit();
        });
        expect(mockedStock).toHaveBeenCalledTimes(1);
        expect(mockedStock).toHaveBeenCalledWith(5, 5);
        const result = {
            id_producto: 5,
            nombre: product.nombre,
            cantidad_agregada: 5,
            stock_total_nuevo: 21,
        };
        await act(async () => {
            pending.resolve({ success: true, message: 'ok', data: result });
        });
        expect(saved).toHaveBeenCalledWith(result);
    });

    it('bloquea existencias negativas antes de invocar el servicio', async () => {
        await act(async () => {
            renderer = TestRenderer.create(
                <StockAdjustModal
                    product={product}
                    onClose={jest.fn()}
                    onSaved={jest.fn()}
                />,
            );
        });
        await act(async () => {
            renderer!.root.findByType(TextInput).props.onChangeText('-3');
        });
        await act(async () => {
            renderer!.root.findByType(InventoryButton).props.onPress();
        });
        expect(mockedStock).not.toHaveBeenCalled();
        expect(JSON.stringify(renderer!.toJSON())).toContain('mayor a 0');
    });

    it('conserva los valores al fallar el guardado de producto', async () => {
        mockedCreate.mockRejectedValue(new Error('SKU registrado (422).'));
        await act(async () => {
            renderer = TestRenderer.create(
                <ProductFormModal onClose={jest.fn()} onCreated={jest.fn()} />,
            );
        });
        const input = (testID: string) =>
            renderer!.root
                .findAllByType(TextInput)
                .find(item => item.props.testID === testID)!;
        await act(async () => {
            input('inventory-product-name').props.onChangeText(
                'Medicamento nuevo',
            );
            input('inventory-product-price').props.onChangeText('0');
            input('inventory-product-sku').props.onChangeText('PAR-500');
        });
        await act(async () => {
            renderer!.root
                .findAllByType(InventoryButton)
                .find(item => item.props.testID === 'inventory-save-product')!
                .props.onPress();
        });
        expect(mockedCreate).toHaveBeenCalledWith({
            nombre: 'Medicamento nuevo',
            precio: 0,
            sku: 'PAR-500',
            stock: 0,
            category_id: null,
        });
        expect(input('inventory-product-name').props.value).toBe(
            'Medicamento nuevo',
        );
        expect(JSON.stringify(renderer!.toJSON())).toContain(
            'SKU registrado (422).',
        );
    });

    it('no permite mutaciones a mostrador aunque se abra el modal directamente', async () => {
        setRoles(['Personal de Mostrador']);
        await act(async () => {
            renderer = TestRenderer.create(
                <StockAdjustModal
                    product={product}
                    onClose={jest.fn()}
                    onSaved={jest.fn()}
                />,
            );
        });
        expect(renderer!.root.findAllByType(InventoryButton)).toHaveLength(0);
        expect(mockedStock).not.toHaveBeenCalled();
        await act(async () => {
            renderer?.update(
                <ProductFormModal onClose={jest.fn()} onCreated={jest.fn()} />,
            );
        });
        expect(renderer!.root.findAllByType(InventoryButton)).toHaveLength(0);
        expect(mockedCategories).not.toHaveBeenCalled();
        expect(mockedCreate).not.toHaveBeenCalled();
    });
});
