import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { colors, radii } from '../../theme/colors';
import {
    Product,
    ProductCreateData,
    ProductStockUpdateData,
} from '../../types/api';
import { formatCurrencyMXN } from '../../utils/formatters';
import { InventoryButton, InventoryNotice, ui } from './InventoryUi';
import { ProductDetailModal } from './ProductDetailModal';
import { ProductFormModal } from './ProductFormModal';
import { StockAdjustModal } from './StockAdjustModal';
import { InventoryFilter } from './inventoryHelpers';
import { useInventoryCatalog } from './useInventoryCatalog';

type ActiveModal =
    | { kind: 'detail'; id: number }
    | { kind: 'create' }
    | { kind: 'stock'; product: Product }
    | null;

const FILTERS: { value: InventoryFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'controlled', label: 'Controlados' },
    { value: 'normal', label: 'Normales' },
];

export function InventoryScreen() {
    const { hasRole } = useAuth();
    const canRead = hasRole([
        'admin',
        'superadmin',
        'Personal de Mostrador',
        'compras',
        'Doctor',
    ]);
    const canManage = hasRole(['admin', 'superadmin', 'compras']);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<InventoryFilter>('all');
    const [activeModal, setActiveModal] = useState<ActiveModal>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const catalog = useInventoryCatalog(search, filter, canRead);

    useEffect(() => {
        if (!canRead) {
            setActiveModal(null);
        }
    }, [canRead]);

    function created(product: ProductCreateData) {
        setActiveModal(null);
        setNotice(`“${product.nombre}” se registró correctamente.`);
        catalog.refresh();
    }

    function stockSaved(result: ProductStockUpdateData) {
        setActiveModal({ kind: 'detail', id: result.id_producto });
        setNotice(
            `Entrada registrada: ${result.cantidad_agregada} unidades. Stock registrado: ${result.stock_total_nuevo}.`,
        );
        catalog.refresh();
    }

    function deleted(product: Product) {
        setActiveModal(null);
        setNotice(`“${product.nombre}” se dio de baja correctamente.`);
        catalog.refresh();
    }

    if (!canRead) {
        return (
            <View style={[ui.screen, styles.restricted]}>
                <InventoryNotice message="Tu usuario no tiene acceso al inventario." />
            </View>
        );
    }

    const hasMore = Boolean(
        catalog.meta && catalog.meta.pagina_actual < catalog.meta.total_paginas,
    );

    return (
        <View style={ui.screen}>
            <FlatList
                data={catalog.products}
                keyExtractor={item => String(item.id_producto)}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl
                        refreshing={catalog.refreshing}
                        onRefresh={catalog.refresh}
                        tintColor={colors.primary}
                        colors={[colors.primary]}
                    />
                }
                ListHeaderComponent={
                    <View style={styles.header}>
                        <View style={styles.hero}>
                            <Text style={styles.eyebrow}>
                                NEXUS · OPERACIÓN DIARIA
                            </Text>
                            <Text
                                accessibilityRole="header"
                                style={styles.title}
                            >
                                Inventario
                            </Text>
                            <Text style={styles.subtitle}>
                                Productos, existencias y control de
                                medicamentos.
                            </Text>
                            <View style={styles.heroBottom}>
                                <Text style={styles.total}>
                                    {catalog.meta
                                        ? `${catalog.meta.total_registros} productos encontrados`
                                        : 'Catálogo de productos'}
                                </Text>
                                <Text style={styles.heroTag}>MXN</Text>
                            </View>
                        </View>
                        {canManage ? (
                            <InventoryButton
                                title="+ Nuevo producto"
                                onPress={() => {
                                    if (
                                        hasRole([
                                            'admin',
                                            'superadmin',
                                            'compras',
                                        ])
                                    ) {
                                        setActiveModal({ kind: 'create' });
                                    }
                                }}
                                testID="inventory-create-product"
                            />
                        ) : null}
                        {notice ? (
                            <View style={styles.noticeGroup}>
                                <InventoryNotice
                                    message={notice}
                                    kind="success"
                                />
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Cerrar aviso de inventario"
                                    style={styles.dismissNotice}
                                    onPress={() => setNotice(null)}
                                >
                                    <Text style={styles.dismissText}>
                                        Cerrar aviso
                                    </Text>
                                </Pressable>
                            </View>
                        ) : null}
                        <View style={styles.searchBox}>
                            <Text style={styles.searchLabel}>
                                Buscar producto
                            </Text>
                            <View style={styles.searchRow}>
                                <TextInput
                                    accessibilityLabel="Buscar por nombre, SKU o principio activo"
                                    value={search}
                                    onChangeText={setSearch}
                                    placeholder="Nombre, SKU o principio activo"
                                    placeholderTextColor={colors.muted}
                                    selectionColor={colors.primary}
                                    autoCorrect={false}
                                    returnKeyType="search"
                                    style={styles.searchInput}
                                    maxLength={255}
                                    testID="inventory-search"
                                />
                                {search.length > 0 ? (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Limpiar búsqueda de inventario"
                                        onPress={() => setSearch('')}
                                        style={styles.clearSearch}
                                    >
                                        <Text style={styles.clearText}>
                                            Limpiar
                                        </Text>
                                    </Pressable>
                                ) : null}
                            </View>
                            <View style={styles.filters}>
                                {FILTERS.map(option => {
                                    const selected = filter === option.value;
                                    return (
                                        <Pressable
                                            key={option.value}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected }}
                                            onPress={() =>
                                                setFilter(option.value)
                                            }
                                            style={[
                                                styles.filter,
                                                selected &&
                                                    styles.selectedFilter,
                                            ]}
                                            testID={`inventory-filter-${option.value}`}
                                        >
                                            <Text
                                                style={[
                                                    styles.filterText,
                                                    selected &&
                                                        styles.selectedFilterText,
                                                ]}
                                            >
                                                {option.label}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>
                        {catalog.error ? (
                            <View style={styles.errorGroup}>
                                <InventoryNotice message={catalog.error} />
                                <InventoryButton
                                    title="Reintentar catálogo"
                                    variant="neutral"
                                    onPress={catalog.retry}
                                />
                            </View>
                        ) : null}
                        <View style={styles.resultHeader}>
                            <Text style={styles.resultTitle}>Catálogo</Text>
                            {catalog.meta ? (
                                <Text style={ui.hint}>
                                    {catalog.products.length} de{' '}
                                    {catalog.meta.total_registros}
                                </Text>
                            ) : null}
                        </View>
                    </View>
                }
                ListEmptyComponent={
                    catalog.loading ? (
                        <View style={ui.center}>
                            <ActivityIndicator color={colors.primary} />
                            <Text style={ui.hint}>Buscando productos…</Text>
                        </View>
                    ) : catalog.error ? undefined : (
                        <View style={[ui.card, styles.empty]}>
                            <Text style={styles.emptyTitle}>
                                {search.trim() || filter !== 'all'
                                    ? 'Sin coincidencias'
                                    : 'Catálogo vacío'}
                            </Text>
                            <Text style={styles.emptyText}>
                                {search.trim() || filter !== 'all'
                                    ? 'Prueba otro nombre, SKU o filtro.'
                                    : 'Los productos registrados aparecerán aquí.'}
                            </Text>
                            {search.trim() || filter !== 'all' ? (
                                <InventoryButton
                                    title="Restablecer búsqueda"
                                    variant="neutral"
                                    onPress={() => {
                                        setSearch('');
                                        setFilter('all');
                                    }}
                                />
                            ) : null}
                        </View>
                    )
                }
                renderItem={({ item }) => (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${
                            item.nombre
                        }. ${formatCurrencyMXN(item.precio)}. ${
                            item.stock_total
                        } unidades disponibles. Ver detalle.`}
                        onPress={() =>
                            setActiveModal({
                                kind: 'detail',
                                id: item.id_producto,
                            })
                        }
                        style={({ pressed }) => [
                            styles.product,
                            pressed && ui.pressed,
                        ]}
                        testID={`inventory-product-${item.id_producto}`}
                    >
                        <View style={styles.productTop}>
                            <Text style={styles.productName}>
                                {item.nombre}
                            </Text>
                            <Text style={styles.productPrice}>
                                {formatCurrencyMXN(item.precio)}
                            </Text>
                        </View>
                        <Text style={styles.productSku}>SKU {item.sku}</Text>
                        {item.active_ingredient ? (
                            <Text style={styles.ingredient}>
                                {item.active_ingredient}
                            </Text>
                        ) : null}
                        <Text style={styles.productCategory}>
                            {item.categoria || 'Sin categoría'}
                            {item.presentation ? ` · ${item.presentation}` : ''}
                        </Text>
                        <View style={ui.badgeRow}>
                            {item.is_controlled ? (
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
                            ) : null}
                            {item.stock_total === 0 ? (
                                <View style={[ui.badge, ui.stockBadge]}>
                                    <Text style={[ui.badgeText, ui.stockText]}>
                                        Sin stock disponible
                                    </Text>
                                </View>
                            ) : (
                                <View style={ui.badge}>
                                    <Text style={ui.badgeText}>
                                        {item.stock_total} disponibles
                                    </Text>
                                </View>
                            )}
                            {item.prescription_required &&
                            !item.is_controlled ? (
                                <View style={ui.badge}>
                                    <Text style={ui.badgeText}>
                                        Requiere receta
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                        <View style={styles.productBottom}>
                            <Text style={ui.hint}>
                                {item.lotes_activos}{' '}
                                {item.lotes_activos === 1
                                    ? 'lote activo'
                                    : 'lotes activos'}
                            </Text>
                            <Text style={styles.detailLink}>Ver detalle →</Text>
                        </View>
                    </Pressable>
                )}
                ListFooterComponent={
                    catalog.products.length > 0 ? (
                        <View style={styles.listFooter}>
                            {catalog.pageError ? (
                                <InventoryNotice message={catalog.pageError} />
                            ) : null}
                            {hasMore ? (
                                <InventoryButton
                                    title={
                                        catalog.loadingMore
                                            ? 'Cargando productos…'
                                            : catalog.pageError
                                            ? 'Reintentar página'
                                            : 'Cargar más productos'
                                    }
                                    variant="neutral"
                                    loading={catalog.loadingMore}
                                    disabled={
                                        catalog.loading || catalog.refreshing
                                    }
                                    onPress={catalog.loadMore}
                                    testID="inventory-load-more"
                                />
                            ) : (
                                <Text style={styles.endText}>
                                    Llegaste al final del catálogo.
                                </Text>
                            )}
                            <Text style={styles.availabilityNote}>
                                La disponibilidad considera existencias de lotes
                                vigentes.
                            </Text>
                        </View>
                    ) : undefined
                }
            />
            {activeModal?.kind === 'create' ? (
                <ProductFormModal
                    onClose={() => setActiveModal(null)}
                    onCreated={created}
                />
            ) : null}
            {activeModal?.kind === 'detail' ? (
                <ProductDetailModal
                    key={activeModal.id}
                    productId={activeModal.id}
                    onClose={() => setActiveModal(null)}
                    onAdjustStock={product => {
                        if (hasRole(['admin', 'superadmin', 'compras'])) {
                            setActiveModal({ kind: 'stock', product });
                        }
                    }}
                    onDeleted={deleted}
                />
            ) : null}
            {activeModal?.kind === 'stock' ? (
                <StockAdjustModal
                    key={activeModal.product.id_producto}
                    product={activeModal.product}
                    onClose={() =>
                        setActiveModal({
                            kind: 'detail',
                            id: activeModal.product.id_producto,
                        })
                    }
                    onSaved={stockSaved}
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    restricted: { padding: 18 },
    content: { padding: 16, paddingBottom: 28, flexGrow: 1 },
    header: { gap: 14, marginBottom: 12 },
    hero: {
        backgroundColor: colors.primaryDark,
        borderRadius: radii.card,
        padding: 22,
        gap: 8,
    },
    eyebrow: {
        color: colors.primaryLight,
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 1.2,
    },
    title: { fontSize: 30, fontWeight: '800', color: colors.surface },
    subtitle: { color: colors.primaryLight, fontSize: 14, lineHeight: 21 },
    heroBottom: {
        flexDirection: 'row',
        gap: 12,
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 10,
    },
    total: { color: colors.surface, fontSize: 12, fontWeight: '600', flex: 1 },
    heroTag: {
        color: colors.primaryDark,
        backgroundColor: colors.primaryLight,
        borderRadius: radii.badge,
        paddingHorizontal: 9,
        paddingVertical: 5,
        fontSize: 11,
        fontWeight: '800',
    },
    noticeGroup: { gap: 2 },
    dismissNotice: {
        alignSelf: 'flex-end',
        minHeight: 40,
        justifyContent: 'center',
        paddingHorizontal: 8,
    },
    dismissText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
    searchBox: { gap: 10 },
    searchLabel: { color: colors.text, fontWeight: '700', fontSize: 13 },
    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radii.input,
        backgroundColor: colors.surface,
    },
    searchInput: {
        flex: 1,
        minHeight: 50,
        paddingHorizontal: 13,
        paddingVertical: 12,
        fontSize: 14,
        color: colors.text,
    },
    clearSearch: {
        minHeight: 46,
        justifyContent: 'center',
        paddingHorizontal: 12,
    },
    clearText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
    filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    filter: {
        minHeight: 44,
        paddingVertical: 11,
        paddingHorizontal: 15,
        borderRadius: radii.button,
        borderColor: colors.border,
        borderWidth: 1,
        backgroundColor: colors.surface,
        justifyContent: 'center',
    },
    selectedFilter: {
        backgroundColor: colors.primaryLight,
        borderColor: colors.primary,
    },
    filterText: {
        fontSize: 13,
        fontWeight: '600',
        color: colors.textSecondary,
    },
    selectedFilterText: { color: colors.primaryDark, fontWeight: '800' },
    errorGroup: { gap: 8 },
    resultHeader: {
        flexDirection: 'row',
        gap: 10,
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 3,
    },
    resultTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
    product: {
        padding: 17,
        marginBottom: 12,
        borderRadius: radii.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        gap: 8,
    },
    productTop: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        flexWrap: 'wrap',
    },
    productName: {
        fontSize: 16,
        fontWeight: '800',
        color: colors.text,
        lineHeight: 23,
        flex: 1,
        minWidth: 150,
    },
    productPrice: { fontSize: 17, fontWeight: '800', color: colors.primary },
    productSku: { color: colors.muted, fontSize: 12 },
    ingredient: { color: colors.textSecondary, fontSize: 13 },
    productCategory: { color: colors.muted, fontSize: 12, lineHeight: 18 },
    productBottom: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
        paddingTop: 7,
        borderTopWidth: 1,
        borderTopColor: colors.border,
    },
    detailLink: { color: colors.primary, fontSize: 12, fontWeight: '700' },
    empty: { marginVertical: 8 },
    emptyTitle: { fontSize: 19, fontWeight: '800', color: colors.text },
    emptyText: { color: colors.muted, lineHeight: 21, fontSize: 14 },
    listFooter: { gap: 12, paddingVertical: 10 },
    endText: { textAlign: 'center', color: colors.muted, fontSize: 12 },
    availabilityNote: {
        textAlign: 'center',
        color: colors.muted,
        fontSize: 11,
        lineHeight: 17,
    },
});
