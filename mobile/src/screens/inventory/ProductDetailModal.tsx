import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { deleteProduct, getProduct } from '../../api/inventory';
import { extractApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { colors, radii } from '../../theme/colors';
import { Product } from '../../types/api';
import { formatCurrencyMXN, formatDateShort } from '../../utils/formatters';
import {
    InventoryButton,
    InventoryModal,
    InventoryNotice,
    InventoryValue,
    ui,
} from './InventoryUi';

interface ProductDetailModalProps {
    productId: number;
    onClose: () => void;
    onAdjustStock: (product: Product) => void;
    onDeleted: (product: Product) => void;
}

export function ProductDetailModal({
    productId,
    onClose,
    onAdjustStock,
    onDeleted,
}: ProductDetailModalProps) {
    const { hasRole } = useAuth();
    const canAdjust = hasRole(['admin', 'superadmin', 'compras']);
    const canDelete = hasRole(['admin', 'superadmin']);
    const permissions = useRef(hasRole);
    permissions.current = hasRole;
    const [product, setProduct] = useState<Product | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const mounted = useRef(true);
    const requestSequence = useRef(0);
    const deleteLock = useRef(false);
    const confirmOpen = useRef(false);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    const load = useCallback(async () => {
        const requestId = ++requestSequence.current;
        setLoading(true);
        setLoadError(null);
        setProduct(null);
        try {
            const response = await getProduct(productId);
            if (!mounted.current || requestId !== requestSequence.current) {
                return;
            }
            if (!response.success) {
                throw new Error('No se pudo consultar el producto.');
            }
            setProduct(response.data);
        } catch (caught: unknown) {
            if (mounted.current && requestId === requestSequence.current) {
                setLoadError(extractApiError(caught));
            }
        } finally {
            if (mounted.current && requestId === requestSequence.current) {
                setLoading(false);
            }
        }
    }, [productId]);

    useEffect(() => {
        load();
    }, [load]);

    async function remove(selected: Product) {
        confirmOpen.current = false;
        if (deleteLock.current || !mounted.current) {
            return;
        }
        if (!permissions.current(['admin', 'superadmin'])) {
            setActionError(
                'Tu usuario no tiene permiso para dar de baja productos.',
            );
            return;
        }
        deleteLock.current = true;
        setDeleting(true);
        setActionError(null);
        try {
            const response = await deleteProduct(selected.id_producto);
            if (!response.success) {
                throw new Error('El producto no pudo darse de baja.');
            }
            if (mounted.current) {
                onDeleted(selected);
            }
        } catch (caught: unknown) {
            if (mounted.current) {
                setActionError(extractApiError(caught));
            }
        } finally {
            deleteLock.current = false;
            if (mounted.current) {
                setDeleting(false);
            }
        }
    }

    function confirmDelete() {
        if (
            !product ||
            deleteLock.current ||
            confirmOpen.current ||
            !permissions.current(['admin', 'superadmin'])
        ) {
            return;
        }
        confirmOpen.current = true;
        Alert.alert(
            'Dar de baja producto',
            `¿Deseas dar de baja “${product.nombre}”? Dejará de aparecer en el catálogo. Se conservará su historial.`,
            [
                {
                    text: 'Cancelar',
                    style: 'cancel',
                    onPress: () => {
                        confirmOpen.current = false;
                    },
                },
                {
                    text: 'Dar de baja',
                    style: 'destructive',
                    onPress: () => {
                        remove(product);
                    },
                },
            ],
            {
                cancelable: true,
                onDismiss: () => {
                    confirmOpen.current = false;
                },
            },
        );
    }

    return (
        <InventoryModal
            title="Detalle del producto"
            subtitle="Consulta sus datos y existencias registradas."
            onClose={onClose}
            busy={deleting}
            footer={
                product && !loading && (canAdjust || canDelete) ? (
                    <>
                        {canAdjust ? (
                            <InventoryButton
                                title="Agregar existencias"
                                variant="secondary"
                                disabled={deleting}
                                onPress={() => {
                                    if (
                                        permissions.current([
                                            'admin',
                                            'superadmin',
                                            'compras',
                                        ])
                                    ) {
                                        onAdjustStock(product);
                                    }
                                }}
                                testID="inventory-open-stock"
                            />
                        ) : null}
                        {canDelete ? (
                            <InventoryButton
                                title={
                                    deleting
                                        ? 'Dando de baja…'
                                        : 'Dar de baja producto'
                                }
                                variant="danger"
                                loading={deleting}
                                onPress={confirmDelete}
                                testID="inventory-delete-product"
                            />
                        ) : null}
                    </>
                ) : undefined
            }
        >
            {loading ? (
                <View style={ui.center}>
                    <ActivityIndicator color={colors.primary} />
                    <Text style={ui.hint}>Consultando producto…</Text>
                </View>
            ) : loadError ? (
                <>
                    <InventoryNotice message={loadError} />
                    <InventoryButton
                        title="Reintentar consulta"
                        variant="neutral"
                        onPress={() => {
                            load();
                        }}
                    />
                </>
            ) : product ? (
                <>
                    {actionError ? (
                        <InventoryNotice message={actionError} />
                    ) : null}
                    <View style={ui.card}>
                        <Text style={styles.productName}>{product.nombre}</Text>
                        <Text selectable style={styles.sku}>
                            SKU {product.sku}
                        </Text>
                        <View style={ui.badgeRow}>
                            {product.is_controlled ? (
                                <View style={[ui.badge, ui.controlledBadge]}>
                                    <Text
                                        style={[
                                            ui.badgeText,
                                            ui.controlledText,
                                        ]}
                                    >
                                        Controlado
                                    </Text>
                                </View>
                            ) : (
                                <View style={ui.badge}>
                                    <Text style={ui.badgeText}>Normal</Text>
                                </View>
                            )}
                            {product.prescription_required ? (
                                <View style={ui.badge}>
                                    <Text style={ui.badgeText}>
                                        Requiere receta
                                    </Text>
                                </View>
                            ) : null}
                            {product.stock_total === 0 ? (
                                <View style={[ui.badge, ui.stockBadge]}>
                                    <Text style={[ui.badgeText, ui.stockText]}>
                                        Sin existencias registradas
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                        <Text style={styles.price}>
                            {formatCurrencyMXN(product.precio)}
                        </Text>
                        <Text style={ui.hint}>Precio de venta · MXN</Text>
                    </View>
                    <View style={ui.card}>
                        <Text style={ui.sectionTitle}>Existencias y lotes</Text>
                        <View style={styles.metrics}>
                            <View style={styles.metric}>
                                <Text style={styles.metricNumber}>
                                    {product.stock_total}
                                </Text>
                                <Text style={styles.metricLabel}>
                                    Stock registrado
                                </Text>
                            </View>
                            <View style={styles.metric}>
                                <Text style={styles.metricNumber}>
                                    {product.lotes_activos}
                                </Text>
                                <Text style={styles.metricLabel}>
                                    Lotes registrados
                                </Text>
                            </View>
                        </View>
                        <Text style={ui.hint}>
                            El stock registrado incluye lotes que pueden estar
                            vencidos. La disponibilidad para venta se muestra en
                            el catálogo.
                        </Text>
                        <Text style={ui.hint}>
                            El desglose por lote y las caducidades se consultan
                            en la gestión de lotes del ERP.
                        </Text>
                    </View>
                    <View style={ui.card}>
                        <Text style={ui.sectionTitle}>Información general</Text>
                        <InventoryValue
                            label="Categoría"
                            value={product.categoria || 'Sin categoría'}
                        />
                        <InventoryValue
                            label="Proveedor"
                            value={product.proveedor || 'Sin proveedor'}
                        />
                        <InventoryValue
                            label="Principio activo"
                            value={
                                product.active_ingredient || 'No especificado'
                            }
                        />
                        <InventoryValue
                            label="Presentación"
                            value={product.presentation || 'No especificada'}
                        />
                        <InventoryValue
                            label="Descripción"
                            value={product.descripcion || 'Sin descripción'}
                        />
                        {product.creado_el ? (
                            <InventoryValue
                                label="Fecha de registro"
                                value={formatDateShort(product.creado_el)}
                            />
                        ) : null}
                    </View>
                </>
            ) : null}
        </InventoryModal>
    );
}

const styles = StyleSheet.create({
    productName: {
        color: colors.text,
        fontSize: 23,
        fontWeight: '800',
        lineHeight: 30,
    },
    sku: { color: colors.muted, fontSize: 13 },
    price: {
        fontSize: 30,
        color: colors.primary,
        fontWeight: '800',
        marginTop: 4,
    },
    metrics: { flexDirection: 'row', gap: 12 },
    metric: {
        flex: 1,
        padding: 16,
        backgroundColor: colors.primarySoft,
        borderRadius: radii.card,
        gap: 5,
    },
    metricNumber: {
        fontSize: 27,
        fontWeight: '800',
        color: colors.primaryDark,
    },
    metricLabel: { fontSize: 12, color: colors.textSecondary },
});
