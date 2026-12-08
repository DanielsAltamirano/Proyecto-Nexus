import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { updateProductStock } from '../../api/inventory';
import { extractApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { colors, radii } from '../../theme/colors';
import { Product, ProductStockUpdateData } from '../../types/api';
import {
    InventoryButton,
    InventoryField,
    InventoryModal,
    InventoryNotice,
    ui,
} from './InventoryUi';
import { MAX_STOCK, parseStockEntry } from './inventoryHelpers';

interface StockAdjustModalProps {
    product: Product;
    onClose: () => void;
    onSaved: (result: ProductStockUpdateData) => void;
}

export function StockAdjustModal({
    product,
    onClose,
    onSaved,
}: StockAdjustModalProps) {
    const { hasRole } = useAuth();
    const allowed = hasRole(['admin', 'superadmin', 'compras']);
    const permissions = useRef(hasRole);
    permissions.current = hasRole;
    const [quantity, setQuantity] = useState('');
    const [fieldError, setFieldError] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const mounted = useRef(true);
    const saveLock = useRef(false);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    async function save() {
        if (saveLock.current || !mounted.current) {
            return;
        }
        if (!permissions.current(['admin', 'superadmin', 'compras'])) {
            setError('Tu usuario no tiene permiso para ajustar existencias.');
            return;
        }
        const amount = parseStockEntry(quantity);
        if (amount === null) {
            setFieldError(
                'Escribe una cantidad entera mayor a 0, sin signos ni decimales.',
            );
            return;
        }
        if (amount + product.stock_total > MAX_STOCK) {
            setFieldError(
                'La cantidad supera el límite de existencias permitido.',
            );
            return;
        }
        saveLock.current = true;
        setSaving(true);
        setError(null);
        setFieldError(null);
        Keyboard.dismiss();
        try {
            const response = await updateProductStock(
                product.id_producto,
                amount,
            );
            if (!response.success) {
                throw new Error(
                    'No se pudo registrar la entrada de existencias.',
                );
            }
            if (mounted.current) {
                onSaved(response.data);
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

    return (
        <InventoryModal
            title="Entrada de existencias"
            subtitle="Agrega unidades al inventario registrado."
            onClose={onClose}
            busy={saving}
            footer={
                allowed ? (
                    <InventoryButton
                        title={
                            saving
                                ? 'Registrando entrada…'
                                : 'Confirmar entrada'
                        }
                        loading={saving}
                        onPress={() => {
                            save();
                        }}
                        testID="inventory-confirm-stock"
                    />
                ) : undefined
            }
        >
            {!allowed ? (
                <InventoryNotice message="Tu usuario no tiene permiso para ajustar existencias." />
            ) : (
                <>
                    {error ? <InventoryNotice message={error} /> : null}
                    <View style={ui.card}>
                        <Text style={styles.productName}>{product.nombre}</Text>
                        <Text style={ui.hint}>SKU {product.sku}</Text>
                        <View style={styles.stockBox}>
                            <Text style={styles.stockLabel}>
                                Stock registrado actual
                            </Text>
                            <Text style={styles.stockValue}>
                                {product.stock_total}
                            </Text>
                        </View>
                        <InventoryField
                            label="Unidades a agregar *"
                            value={quantity}
                            onChangeText={value => {
                                setQuantity(value);
                                setFieldError(null);
                                setError(null);
                            }}
                            keyboardType="number-pad"
                            placeholder="Ej. 20"
                            maxLength={10}
                            error={fieldError ?? undefined}
                            editable={!saving}
                            testID="inventory-stock-quantity"
                        />
                    </View>
                    <InventoryNotice
                        kind="info"
                        message="Este ajuste registra entradas. Las unidades se agregan al último lote registrado. La disponibilidad para venta también depende de la vigencia de los lotes; revísala en el catálogo después de guardar."
                    />
                    <Text style={ui.hint}>
                        Para registrar salidas o corregir un lote específico,
                        utiliza la gestión de lotes del ERP.
                    </Text>
                </>
            )}
        </InventoryModal>
    );
}

const styles = StyleSheet.create({
    productName: { fontSize: 20, color: colors.text, fontWeight: '800' },
    stockBox: {
        padding: 18,
        backgroundColor: colors.primaryLight,
        borderRadius: radii.card,
        gap: 6,
    },
    stockLabel: { fontSize: 13, color: colors.primaryDark },
    stockValue: { fontSize: 32, color: colors.primaryDark, fontWeight: '800' },
});
