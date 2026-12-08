import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Keyboard,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { listCategories } from '../../api/catalogs';
import { createProduct } from '../../api/inventory';
import { extractApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { colors, radii } from '../../theme/colors';
import { CategoryOption, ProductCreateData } from '../../types/api';
import {
    InventoryButton,
    InventoryField,
    InventoryModal,
    InventoryNotice,
    ui,
} from './InventoryUi';
import {
    ProductFormErrors,
    ProductFormValues,
    productPayload,
    validateProductForm,
} from './inventoryHelpers';

interface ProductFormModalProps {
    onClose: () => void;
    onCreated: (product: ProductCreateData) => void;
}

const EMPTY_FORM: ProductFormValues = {
    nombre: '',
    sku: '',
    precio: '',
    stock: '0',
    categoryId: null,
    descripcion: '',
};

export function ProductFormModal({
    onClose,
    onCreated,
}: ProductFormModalProps) {
    const { hasRole } = useAuth();
    const allowed = hasRole(['admin', 'superadmin', 'compras']);
    const permissions = useRef(hasRole);
    permissions.current = hasRole;
    const [values, setValues] = useState<ProductFormValues>(EMPTY_FORM);
    const [errors, setErrors] = useState<ProductFormErrors>({});
    const [error, setError] = useState<string | null>(null);
    const [categories, setCategories] = useState<CategoryOption[]>([]);
    const [categoryLoading, setCategoryLoading] = useState(true);
    const [categoryError, setCategoryError] = useState<string | null>(null);
    const [categoryOpen, setCategoryOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const mounted = useRef(true);
    const categoryRequest = useRef(0);
    const saveLock = useRef(false);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    const loadCategories = useCallback(async () => {
        if (!permissions.current(['admin', 'superadmin', 'compras'])) {
            return;
        }
        const requestId = ++categoryRequest.current;
        setCategoryLoading(true);
        setCategoryError(null);
        try {
            const response = await listCategories();
            if (!mounted.current || requestId !== categoryRequest.current) {
                return;
            }
            if (!response.success) {
                throw new Error('No se pudieron consultar las categorías.');
            }
            setCategories(response.data);
        } catch (caught: unknown) {
            if (mounted.current && requestId === categoryRequest.current) {
                setCategoryError(extractApiError(caught));
            }
        } finally {
            if (mounted.current && requestId === categoryRequest.current) {
                setCategoryLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        if (allowed) {
            loadCategories();
        }
    }, [allowed, loadCategories]);

    const change = <K extends keyof ProductFormValues>(
        field: K,
        value: ProductFormValues[K],
    ) => {
        setValues(previous => ({ ...previous, [field]: value }));
        setErrors(previous => ({ ...previous, [field]: undefined }));
        setError(null);
    };

    async function save() {
        if (saveLock.current || !mounted.current) {
            return;
        }
        if (!permissions.current(['admin', 'superadmin', 'compras'])) {
            setError('Tu usuario no tiene permiso para registrar productos.');
            return;
        }
        const validation = validateProductForm(values);
        if (
            values.categoryId !== null &&
            !categories.some(category => category.id === values.categoryId)
        ) {
            validation.categoryId = 'Selecciona una categoría disponible.';
        }
        setErrors(validation);
        if (
            Object.keys(validation).length > 0 ||
            categoryLoading ||
            categoryError
        ) {
            return;
        }
        saveLock.current = true;
        setSaving(true);
        setError(null);
        Keyboard.dismiss();
        try {
            const response = await createProduct(productPayload(values));
            if (!response.success) {
                throw new Error('El producto no pudo guardarse.');
            }
            if (mounted.current) {
                onCreated(response.data);
            }
        } catch (caught: unknown) {
            if (mounted.current) {
                setError(extractApiError(caught));
            }
        } finally {
            saveLock.current = false;
            if (mounted.current) {
                setSaving(false);
            }
        }
    }

    const selectedCategory = categories.find(
        category => category.id === values.categoryId,
    );

    return (
        <InventoryModal
            title="Nuevo producto"
            subtitle="Registra el producto y sus existencias iniciales."
            onClose={onClose}
            busy={saving}
            footer={
                allowed ? (
                    <InventoryButton
                        title={
                            saving ? 'Guardando producto…' : 'Guardar producto'
                        }
                        loading={saving}
                        disabled={categoryLoading || Boolean(categoryError)}
                        onPress={() => {
                            save();
                        }}
                        testID="inventory-save-product"
                    />
                ) : undefined
            }
        >
            {!allowed ? (
                <InventoryNotice message="Tu usuario no tiene permiso para registrar productos." />
            ) : (
                <>
                    {error ? <InventoryNotice message={error} /> : null}
                    <View style={ui.card}>
                        <Text style={ui.sectionTitle}>
                            Información del producto
                        </Text>
                        <InventoryField
                            label="Nombre *"
                            value={values.nombre}
                            onChangeText={value => change('nombre', value)}
                            error={errors.nombre}
                            maxLength={255}
                            placeholder="Ej. Paracetamol 500 mg"
                            autoCapitalize="sentences"
                            editable={!saving}
                            testID="inventory-product-name"
                        />
                        <InventoryField
                            label="SKU"
                            value={values.sku}
                            onChangeText={value => change('sku', value)}
                            error={errors.sku}
                            maxLength={50}
                            placeholder="Ej. PAR-500"
                            autoCapitalize="characters"
                            autoCorrect={false}
                            hint="Si lo dejas vacío, se generará un código."
                            editable={!saving}
                            testID="inventory-product-sku"
                        />
                        <InventoryField
                            label="Precio de venta (MXN) *"
                            value={values.precio}
                            onChangeText={value => change('precio', value)}
                            error={errors.precio}
                            keyboardType="decimal-pad"
                            placeholder="0.00"
                            maxLength={20}
                            hint="Admite 0 y hasta 2 decimales. Ejemplo: 125.50."
                            editable={!saving}
                            testID="inventory-product-price"
                        />
                        <InventoryField
                            label="Existencias iniciales"
                            value={values.stock}
                            onChangeText={value => change('stock', value)}
                            error={errors.stock}
                            keyboardType="number-pad"
                            maxLength={10}
                            placeholder="0"
                            hint="Número entero. Puedes registrar un producto sin existencias."
                            editable={!saving}
                            testID="inventory-product-initial-stock"
                        />
                    </View>

                    <View style={ui.card}>
                        <Text style={ui.sectionTitle}>Clasificación</Text>
                        {categoryLoading ? (
                            <View style={ui.center}>
                                <ActivityIndicator color={colors.primary} />
                                <Text style={ui.hint}>
                                    Cargando categorías…
                                </Text>
                            </View>
                        ) : categoryError ? (
                            <>
                                <InventoryNotice message={categoryError} />
                                <InventoryButton
                                    title="Reintentar categorías"
                                    variant="neutral"
                                    onPress={() => {
                                        loadCategories();
                                    }}
                                />
                            </>
                        ) : (
                            <>
                                <Text style={ui.label}>Categoría</Text>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Seleccionar categoría. Actual: ${
                                        selectedCategory?.name ??
                                        'General automática'
                                    }`}
                                    accessibilityState={{
                                        expanded: categoryOpen,
                                        disabled: saving,
                                    }}
                                    disabled={saving}
                                    onPress={() =>
                                        setCategoryOpen(previous => !previous)
                                    }
                                    testID="inventory-category-picker"
                                    style={styles.categoryPicker}
                                >
                                    <Text style={styles.categoryName}>
                                        {selectedCategory?.name ??
                                            'General (automática)'}
                                    </Text>
                                    <Text style={styles.categoryAction}>
                                        {categoryOpen ? 'Cerrar' : 'Elegir'}
                                    </Text>
                                </Pressable>
                                {errors.categoryId ? (
                                    <Text style={ui.fieldError}>
                                        {errors.categoryId}
                                    </Text>
                                ) : null}
                                {categoryOpen ? (
                                    <View style={styles.options}>
                                        {[
                                            {
                                                id: null,
                                                name: 'General (automática)',
                                            },
                                            ...categories,
                                        ].map(category => {
                                            const selected =
                                                values.categoryId ===
                                                category.id;
                                            return (
                                                <Pressable
                                                    key={
                                                        category.id ??
                                                        'automatic'
                                                    }
                                                    accessibilityRole="radio"
                                                    accessibilityState={{
                                                        checked: selected,
                                                        disabled: saving,
                                                    }}
                                                    disabled={saving}
                                                    onPress={() => {
                                                        change(
                                                            'categoryId',
                                                            category.id,
                                                        );
                                                        setCategoryOpen(false);
                                                    }}
                                                    style={[
                                                        styles.option,
                                                        selected &&
                                                            styles.selectedOption,
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.optionText,
                                                            selected &&
                                                                styles.selectedOptionText,
                                                        ]}
                                                    >
                                                        {category.name}
                                                    </Text>
                                                    {selected ? (
                                                        <Text
                                                            style={
                                                                styles.selectedOptionText
                                                            }
                                                        >
                                                            ✓
                                                        </Text>
                                                    ) : null}
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                ) : null}
                                {categories.length === 0 ? (
                                    <Text style={ui.hint}>
                                        Todavía no hay categorías. Puedes
                                        utilizar General.
                                    </Text>
                                ) : null}
                            </>
                        )}
                        <InventoryField
                            label="Descripción"
                            value={values.descripcion}
                            onChangeText={value => change('descripcion', value)}
                            placeholder="Información adicional del producto"
                            multiline
                            editable={!saving}
                        />
                    </View>
                    <Text style={ui.hint}>
                        * Campos obligatorios. Revisa los datos antes de
                        guardar.
                    </Text>
                </>
            )}
        </InventoryModal>
    );
}

const styles = StyleSheet.create({
    categoryPicker: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 13,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        borderRadius: radii.input,
    },
    categoryName: { flex: 1, color: colors.text, fontSize: 15 },
    categoryAction: { color: colors.primary, fontSize: 13, fontWeight: '700' },
    options: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radii.card,
        overflow: 'hidden',
    },
    option: {
        minHeight: 48,
        padding: 13,
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.surface,
    },
    selectedOption: { backgroundColor: colors.primaryLight },
    optionText: { flex: 1, fontSize: 14, color: colors.text },
    selectedOptionText: { color: colors.primaryDark, fontWeight: '700' },
});
