import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {listClients} from '../../api/clients';
import {extractApiError} from '../../api/client';
import {listProducts} from '../../api/inventory';
import {createSale} from '../../api/sales';
import {colors} from '../../theme/colors';
import {
  Client,
  PaymentMethod,
  Product,
  SaleCreateData,
} from '../../types/api';

const PAYMENT_METHODS: Array<{key: PaymentMethod; label: string}> = [
  {key: 'efectivo', label: 'Efectivo'},
  {key: 'tarjeta', label: 'Tarjeta'},
  {key: 'transferencia', label: 'Transferencia'},
];

export function PosScreen() {
  const [searchTerm, setSearchTerm] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [cedulaMedica, setCedulaMedica] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientModalVisible, setClientModalVisible] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoadingClients, setIsLoadingClients] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);
  const [receiptData, setReceiptData] = useState<SaleCreateData | null>(null);

  const loadProducts = useCallback(async (query?: string) => {
    setIsLoadingProducts(true);
    setErrorMessage(null);
    try {
      const response = await listProducts({
        search: query?.trim() || undefined,
        per_page: 20,
      });
      setProducts(response.data);
    } catch (error) {
      setErrorMessage(extractApiError(error));
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const loadClients = useCallback(async (query?: string) => {
    setIsLoadingClients(true);
    try {
      const response = await listClients({
        search: query?.trim() || undefined,
        per_page: 20,
      });
      setClients(response.data);
    } catch (error) {
      setErrorMessage(extractApiError(error));
    } finally {
      setIsLoadingClients(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  function handleSelectProduct(product: Product) {
    setSelectedProduct(product);
    setQuantity(1);
    setCedulaMedica('');
    setErrorMessage(null);
  }

  function handleChangeQuantity(delta: number) {
    if (!selectedProduct) {
      return;
    }
    const maxStock = Math.max(1, selectedProduct.stock_total);
    setQuantity(prev => Math.min(maxStock, Math.max(1, prev + delta)));
  }

  function handleOpenClientModal() {
    setClientModalVisible(true);
    loadClients(clientSearch);
  }

  const totalAmount = selectedProduct
    ? Number((selectedProduct.precio * quantity).toFixed(2))
    : 0;

  const isOutOfStock = !selectedProduct || selectedProduct.stock_total <= 0;
  const requiresCedula = Boolean(selectedProduct?.is_controlled);

  async function handleSubmitSale() {
    if (!selectedProduct) {
      setErrorMessage('Selecciona un medicamento o producto para vender.');
      return;
    }

    if (selectedProduct.stock_total <= 0) {
      setErrorMessage(
        `Venta bloqueada: '${selectedProduct.nombre}' tiene stock igual a 0.`,
      );
      return;
    }

    if (requiresCedula && cedulaMedica.trim().length < 4) {
      setErrorMessage(
        'La cédula médica (mínimo 4 caracteres) es obligatoria para medicamentos controlados.',
      );
      return;
    }

    setErrorMessage(null);
    setIsSubmittingSale(true);

    try {
      const response = await createSale({
        product_id: selectedProduct.id_producto,
        quantity,
        total: totalAmount,
        id_cliente: selectedClient ? selectedClient.id : null,
        payment_method: paymentMethod,
        cedula_medica: requiresCedula ? cedulaMedica.trim() : undefined,
      });

      setReceiptData(response.data);
      setSelectedProduct(null);
      setQuantity(1);
      setCedulaMedica('');
      await loadProducts(searchTerm);
    } catch (error) {
      setErrorMessage(extractApiError(error));
    } finally {
      setIsSubmittingSale(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      {errorMessage ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* Buscador de Productos / SKU */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>1. Buscar Medicamento o SKU</Text>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            value={searchTerm}
            onChangeText={setSearchTerm}
            placeholder="Nombre, principio activo o SKU..."
            placeholderTextColor={colors.muted}
            onSubmitEditing={() => loadProducts(searchTerm)}
          />
          <Pressable
            style={styles.searchButton}
            onPress={() => loadProducts(searchTerm)}>
            <Text style={styles.searchButtonText}>Buscar</Text>
          </Pressable>
        </View>

        {isLoadingProducts ? (
          <ActivityIndicator
            color={colors.primary}
            style={styles.loaderSpacing}
          />
        ) : products.length === 0 ? (
          <Text style={styles.emptyText}>
            No se encontraron productos con ese criterio.
          </Text>
        ) : (
          <View style={styles.productList}>
            {products.map(item => {
              const isSelected =
                selectedProduct?.id_producto === item.id_producto;
              const noStock = item.stock_total <= 0;
              return (
                <Pressable
                  key={item.id_producto}
                  style={[
                    styles.productItem,
                    isSelected && styles.productItemSelected,
                  ]}
                  onPress={() => handleSelectProduct(item)}>
                  <View style={styles.productHeader}>
                    <Text style={styles.productName}>{item.nombre}</Text>
                    <Text style={styles.productPrice}>
                      ${item.precio.toFixed(2)}
                    </Text>
                  </View>
                  <Text style={styles.productMeta}>
                    SKU: {item.sku} · Stock: {item.stock_total}
                  </Text>
                  <View style={styles.badgesRow}>
                    {item.is_controlled ? (
                      <View style={styles.badgeControlled}>
                        <Text style={styles.badgeControlledText}>
                          Controlado (Receta)
                        </Text>
                      </View>
                    ) : null}
                    {noStock ? (
                      <View style={styles.badgeOutOfStock}>
                        <Text style={styles.badgeOutOfStockText}>
                          Sin stock
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Producto Seleccionado + Reglas Farmacéuticas */}
      {selectedProduct ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>2. Detalle de Venta</Text>
          <Text style={styles.selectedTitle}>{selectedProduct.nombre}</Text>
          <Text style={styles.productMeta}>
            Precio unitario: ${selectedProduct.precio.toFixed(2)} · Disponible:{' '}
            {selectedProduct.stock_total}
          </Text>

          <View style={styles.stepperRow}>
            <Text style={styles.label}>Cantidad</Text>
            <View style={styles.stepperControls}>
              <Pressable
                style={styles.stepperButton}
                onPress={() => handleChangeQuantity(-1)}
                disabled={isOutOfStock}>
                <Text style={styles.stepperButtonText}>-</Text>
              </Pressable>
              <Text style={styles.stepperValue}>{quantity}</Text>
              <Pressable
                style={styles.stepperButton}
                onPress={() => handleChangeQuantity(1)}
                disabled={isOutOfStock}>
                <Text style={styles.stepperButtonText}>+</Text>
              </Pressable>
            </View>
          </View>

          {requiresCedula ? (
            <View style={styles.controlledBox}>
              <Text style={styles.controlledTitle}>
                Medicamento Controlado · Cédula Médica Requerida
              </Text>
              <Text style={styles.controlledHint}>
                Flujo normativo: Solicitada → Validación → Surtida
              </Text>
              <TextInput
                style={styles.input}
                value={cedulaMedica}
                onChangeText={setCedulaMedica}
                placeholder="Ej. CED-123456"
                placeholderTextColor={colors.muted}
                autoCapitalize="characters"
              />
            </View>
          ) : null}

          {/* Cliente CRM */}
          <Text style={styles.label}>Cliente CRM</Text>
          <View style={styles.clientRow}>
            <Pressable
              style={styles.clientPickerButton}
              onPress={handleOpenClientModal}>
              <Text style={styles.clientPickerText}>
                {selectedClient
                  ? `${selectedClient.nombre}${
                      selectedClient.empresa
                        ? ` (${selectedClient.empresa})`
                        : ''
                    }`
                  : 'Cliente General (Tocar para elegir)'}
              </Text>
            </Pressable>
            {selectedClient ? (
              <Pressable
                style={styles.clearClientButton}
                onPress={() => setSelectedClient(null)}>
                <Text style={styles.clearClientText}>Quitar</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Método de Pago */}
          <Text style={styles.label}>Método de Pago</Text>
          <View style={styles.paymentRow}>
            {PAYMENT_METHODS.map(method => {
              const active = paymentMethod === method.key;
              return (
                <Pressable
                  key={method.key}
                  style={[styles.payChip, active && styles.payChipActive]}
                  onPress={() => setPaymentMethod(method.key)}>
                  <Text
                    style={[
                      styles.payChipText,
                      active && styles.payChipTextActive,
                    ]}>
                    {method.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total a cobrar</Text>
            <Text style={styles.totalValue}>${totalAmount.toFixed(2)}</Text>
          </View>

          <Pressable
            style={[
              styles.submitButton,
              (isOutOfStock || isSubmittingSale) && styles.buttonDisabled,
            ]}
            onPress={handleSubmitSale}
            disabled={isOutOfStock || isSubmittingSale}>
            {isSubmittingSale ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={styles.submitButtonText}>
                {isOutOfStock
                  ? 'Sin Stock Disponible'
                  : 'Registrar Venta en POS'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {/* Modal Selector de Clientes */}
      <Modal
        visible={clientModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setClientModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Seleccionar Cliente CRM</Text>
            <View style={styles.searchRow}>
              <TextInput
                style={styles.searchInput}
                value={clientSearch}
                onChangeText={setClientSearch}
                placeholder="Buscar por nombre o empresa..."
                placeholderTextColor={colors.muted}
                onSubmitEditing={() => loadClients(clientSearch)}
              />
              <Pressable
                style={styles.searchButton}
                onPress={() => loadClients(clientSearch)}>
                <Text style={styles.searchButtonText}>Ir</Text>
              </Pressable>
            </View>

            {isLoadingClients ? (
              <ActivityIndicator
                color={colors.primary}
                style={styles.loaderSpacing}
              />
            ) : (
              <FlatList
                data={clients}
                keyExtractor={item => String(item.id)}
                style={styles.modalList}
                ListEmptyComponent={
                  <Text style={styles.emptyText}>
                    No hay clientes registrados.
                  </Text>
                }
                renderItem={({item}) => (
                  <Pressable
                    style={styles.clientItem}
                    onPress={() => {
                      setSelectedClient(item);
                      setClientModalVisible(false);
                    }}>
                    <Text style={styles.clientName}>{item.nombre}</Text>
                    <Text style={styles.productMeta}>
                      {item.empresa || 'Particular'} ·{' '}
                      {item.telefono || 'Sin teléfono'}
                    </Text>
                  </Pressable>
                )}
              />
            )}

            <Pressable
              style={styles.modalCloseButton}
              onPress={() => setClientModalVisible(false)}>
              <Text style={styles.modalCloseText}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal Ticket / Resumen de Venta */}
      <Modal
        visible={Boolean(receiptData)}
        animationType="fade"
        transparent
        onRequestClose={() => setReceiptData(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.successBanner}>
              <Text style={styles.successTitle}>Venta Registrada</Text>
              <Text style={styles.folioText}>{receiptData?.folio}</Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.label}>Cliente</Text>
              <Text style={styles.receiptValue}>
                {receiptData?.cliente_nombre}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.label}>Método</Text>
              <Text style={styles.receiptValue}>
                {receiptData?.metodo_pago}
              </Text>
            </View>
            {receiptData?.cedula_medica ? (
              <View style={styles.receiptRow}>
                <Text style={styles.label}>Cédula Médica</Text>
                <Text style={styles.receiptValue}>
                  {receiptData.cedula_medica}
                </Text>
              </View>
            ) : null}
            <View style={styles.receiptRow}>
              <Text style={styles.label}>Total</Text>
              <Text style={styles.totalValue}>
                ${Number(receiptData?.total ?? 0).toFixed(2)}
              </Text>
            </View>

            <Text style={[styles.label, styles.flowHeading]}>
              Flujo de Estado
            </Text>
            <View style={styles.flowRow}>
              {(receiptData?.status_flow ?? []).map(step => (
                <View key={step} style={styles.flowPill}>
                  <Text style={styles.flowPillText}>{step}</Text>
                </View>
              ))}
            </View>

            <Pressable
              style={styles.submitButton}
              onPress={() => setReceiptData(null)}>
              <Text style={styles.submitButtonText}>Nueva Venta</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 14,
    paddingBottom: 32,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    backgroundColor: colors.background,
    fontSize: 14,
  },
  searchButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchButtonText: {
    color: colors.surface,
    fontWeight: '700',
    fontSize: 14,
  },
  loaderSpacing: {
    marginVertical: 16,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 13,
    paddingVertical: 14,
  },
  productList: {
    gap: 8,
  },
  productItem: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: colors.background,
  },
  productItemSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  productName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
    marginRight: 8,
  },
  productPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
  },
  productMeta: {
    fontSize: 12,
    color: colors.muted,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  badgeControlled: {
    backgroundColor: colors.warningBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeControlledText: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: '700',
  },
  badgeOutOfStock: {
    backgroundColor: colors.dangerBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeOutOfStockText: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '700',
  },
  selectedTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stepperButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  stepperValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    minWidth: 24,
    textAlign: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  controlledBox: {
    backgroundColor: colors.warningBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  controlledTitle: {
    color: colors.warning,
    fontWeight: '800',
    fontSize: 13,
    marginBottom: 2,
  },
  controlledHint: {
    color: colors.text,
    fontSize: 12,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 14,
  },
  clientRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  clientPickerButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: colors.background,
  },
  clientPickerText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  clearClientButton: {
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.dangerBg,
  },
  clearClientText: {
    color: colors.danger,
    fontWeight: '700',
    fontSize: 12,
  },
  paymentRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  payChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  payChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  payChipText: {
    color: colors.muted,
    fontWeight: '700',
    fontSize: 13,
  },
  payChipTextActive: {
    color: colors.primary,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.muted,
  },
  totalValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
  },
  submitButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  submitButtonText: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 18,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 12,
  },
  modalList: {
    maxHeight: 280,
    marginBottom: 12,
  },
  clientItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  clientName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  modalCloseButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  modalCloseText: {
    color: colors.text,
    fontWeight: '700',
  },
  successBanner: {
    backgroundColor: colors.successBg,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  successTitle: {
    color: colors.success,
    fontSize: 16,
    fontWeight: '800',
  },
  folioText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  receiptValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  flowHeading: {
    marginTop: 10,
  },
  flowRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  flowPill: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  flowPillText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
});
