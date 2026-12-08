import React, {useCallback, useEffect, useMemo, useState} from 'react';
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
import {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {useNavigation} from '@react-navigation/native';
import {listBranches} from '../../api/catalogs';
import {listClients} from '../../api/clients';
import {extractApiError} from '../../api/client';
import {listProducts} from '../../api/inventory';
import {createSale} from '../../api/sales';
import {NexusPageHeader} from '../../components/NexusChrome';
import {
  ChevronRightIcon,
  InventoryIcon,
  SalesIcon,
  SearchIcon,
} from '../../components/NexusIcons';
import {useAuth} from '../../context/AuthContext';
import {MainTabParamList} from '../../navigation/MainTabs';
import {colors, radii} from '../../theme/colors';
import {
  BranchOption,
  Client,
  PaymentMethod,
  Product,
  SaleCreateData,
} from '../../types/api';

interface CartItem {
  product: Product;
  quantity: number;
}

interface PosTicket {
  id: number;
  name: string;
  cart: CartItem[];
  selectedClient: Client | null;
  cedulaMedica: string;
}

const PAYMENT_METHODS: Array<{key: PaymentMethod; label: string}> = [
  {key: 'efectivo', label: 'Efectivo'},
  {key: 'tarjeta', label: 'Tarjeta'},
  {key: 'transferencia', label: 'Transf.'},
  {key: 'mixto', label: 'Mixto'},
];

function createInitialTicket(id: number): PosTicket {
  return {
    id,
    name: `Ticket ${id}`,
    cart: [],
    selectedClient: null,
    cedulaMedica: '',
  };
}

function parseMoneyInput(raw: string): number {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) {
    return 0;
  }
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function PosScreen() {
  const {user, hasRole} = useAuth();
  const navigation =
    useNavigation<BottomTabNavigationProp<MainTabParamList>>();

  const isGlobalBranchRole = hasRole(['superadmin', 'admin', 'compras']);
  const isAdmin = hasRole(['admin', 'superadmin']);

  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(
    user?.branch_id ?? null,
  );
  const [branchModalVisible, setBranchModalVisible] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);

  // Multiticket (hasta 4 tickets simultáneos igual que pos.blade.php)
  const [tickets, setTickets] = useState<PosTicket[]>([createInitialTicket(1)]);
  const [activeTicketId, setActiveTicketId] = useState<number>(1);
  const [nextTicketSeq, setNextTicketSeq] = useState<number>(2);

  // Modales de pago y clientes
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [mixedCardInput, setMixedCardInput] = useState('');
  const [mixedTransferInput, setMixedTransferInput] = useState('');

  const [clientModalVisible, setClientModalVisible] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoadingClients, setIsLoadingClients] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);
  const [receiptData, setReceiptData] = useState<SaleCreateData | null>(null);

  const activeTicket = useMemo(
    () => tickets.find(t => t.id === activeTicketId) ?? tickets[0],
    [tickets, activeTicketId],
  );

  const updateActiveTicket = useCallback(
    (updater: (ticket: PosTicket) => PosTicket) => {
      setTickets(prev =>
        prev.map(t => (t.id === activeTicket.id ? updater(t) : t)),
      );
    },
    [activeTicket.id],
  );

  // Cargar sucursales activas para roles globales
  useEffect(() => {
    if (!isGlobalBranchRole) {
      setSelectedBranchId(user?.branch_id ?? null);
      return;
    }

    let mounted = true;
    listBranches()
      .then(res => {
        if (!mounted) {
          return;
        }
        const saleBranches = (res.data ?? []).filter(b => !b.is_warehouse);
        setBranches(saleBranches);

        if (saleBranches.length > 0) {
          const userMatch = saleBranches.find(b => b.id === user?.branch_id);
          setSelectedBranchId(userMatch ? userMatch.id : saleBranches[0].id);
        }
      })
      .catch(() => {
        // Fallback silencioso a branch_id del usuario
      });

    return () => {
      mounted = false;
    };
  }, [isGlobalBranchRole, user?.branch_id]);

  const loadProducts = useCallback(
    async (query?: string, branchOverride?: number | null) => {
      setIsLoadingProducts(true);
      setErrorMessage(null);
      try {
        const targetBranch =
          branchOverride !== undefined ? branchOverride : selectedBranchId;
        const response = await listProducts({
          search: query?.trim() || undefined,
          branch_id: targetBranch ?? undefined,
          per_page: 30,
        });
        setProducts(response.data);
      } catch (error) {
        setErrorMessage(extractApiError(error));
      } finally {
        setIsLoadingProducts(false);
      }
    },
    [selectedBranchId],
  );

  useEffect(() => {
    loadProducts(searchTerm, selectedBranchId);
  }, [selectedBranchId]); // eslint-disable-line react-hooks/exhaustive-deps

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

  function handleAddToCart(product: Product) {
    setErrorMessage(null);
    if (product.stock_total <= 0) {
      setErrorMessage(
        `Sin stock: '${product.nombre}' no tiene unidades disponibles en esta sucursal.`,
      );
      return;
    }

    const existing = activeTicket.cart.find(
      item => item.product.id_producto === product.id_producto,
    );

    if (existing && existing.quantity >= product.stock_total) {
      setErrorMessage(
        `Stock máximo alcanzado para '${product.nombre}' (${product.stock_total} disponibles).`,
      );
      return;
    }

    updateActiveTicket(ticket => {
      if (existing) {
        return {
          ...ticket,
          cart: ticket.cart.map(item =>
            item.product.id_producto === product.id_producto
              ? {...item, product, quantity: item.quantity + 1}
              : item,
          ),
        };
      }
      return {
        ...ticket,
        cart: [...ticket.cart, {product, quantity: 1}],
      };
    });
  }

  function handleChangeCartQty(productId: number, delta: number) {
    setErrorMessage(null);
    updateActiveTicket(ticket => {
      const nextCart = ticket.cart
        .map(item => {
          if (item.product.id_producto !== productId) {
            return item;
          }
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) {
            return null;
          }
          if (nextQty > item.product.stock_total) {
            setErrorMessage(
              `Solo hay ${item.product.stock_total} unidades de '${item.product.nombre}'.`,
            );
            return item;
          }
          return {...item, quantity: nextQty};
        })
        .filter((x): x is CartItem => x !== null);

      return {...ticket, cart: nextCart};
    });
  }

  function handleRemoveFromCart(productId: number) {
    updateActiveTicket(ticket => ({
      ...ticket,
      cart: ticket.cart.filter(item => item.product.id_producto !== productId),
    }));
  }

  function handleAddTicket() {
    if (tickets.length >= 4) {
      return;
    }
    const newTicket = createInitialTicket(nextTicketSeq);
    setTickets(prev => [...prev, newTicket]);
    setActiveTicketId(newTicket.id);
    setNextTicketSeq(prev => prev + 1);
  }

  function handleRemoveTicket(ticketId: number) {
    if (tickets.length === 1) {
      setTickets([createInitialTicket(ticketId)]);
      return;
    }
    const remaining = tickets.filter(t => t.id !== ticketId);
    setTickets(remaining);
    if (activeTicketId === ticketId && remaining.length > 0) {
      setActiveTicketId(remaining[0].id);
    }
  }

  const cartTotal = useMemo(() => {
    const sum = activeTicket.cart.reduce(
      (acc, item) => acc + item.product.precio * item.quantity,
      0,
    );
    return Number(sum.toFixed(2));
  }, [activeTicket.cart]);

  const totalUnits = useMemo(
    () => activeTicket.cart.reduce((acc, item) => acc + item.quantity, 0),
    [activeTicket.cart],
  );

  const requiresCedula = useMemo(
    () => activeTicket.cart.some(item => item.product.is_controlled),
    [activeTicket.cart],
  );

  const mixedCardVal = parseMoneyInput(mixedCardInput);
  const mixedTransferVal = parseMoneyInput(mixedTransferInput);
  const mixedCashRemaining = useMemo(
    () => Math.max(0, Number((cartTotal - mixedCardVal - mixedTransferVal).toFixed(2))),
    [cartTotal, mixedCardVal, mixedTransferVal],
  );

  const amountPaidVal = parseMoneyInput(amountPaidInput);
  const cashChange = useMemo(() => {
    const target =
      paymentMethod === 'mixto' ? mixedCashRemaining : cartTotal;
    if (!amountPaidInput.trim()) {
      return 0;
    }
    return Number((amountPaidVal - target).toFixed(2));
  }, [paymentMethod, mixedCashRemaining, cartTotal, amountPaidInput, amountPaidVal]);

  const canConfirmPayment = useMemo(() => {
    if (isSubmittingSale || activeTicket.cart.length === 0) {
      return false;
    }
    if (paymentMethod === 'efectivo') {
      return amountPaidInput.trim().length > 0 && amountPaidVal >= cartTotal;
    }
    if (paymentMethod === 'mixto') {
      if (mixedCardVal + mixedTransferVal > cartTotal + 0.01) {
        return false;
      }
      if (mixedCashRemaining > 0) {
        return (
          amountPaidInput.trim().length > 0 &&
          amountPaidVal >= mixedCashRemaining
        );
      }
      return mixedCardVal > 0 || mixedTransferVal > 0;
    }
    return true;
  }, [
    isSubmittingSale,
    activeTicket.cart.length,
    paymentMethod,
    amountPaidInput,
    amountPaidVal,
    cartTotal,
    mixedCardVal,
    mixedTransferVal,
    mixedCashRemaining,
  ]);

  function handleTriggerCheckout() {
    setErrorMessage(null);

    if (activeTicket.cart.length === 0) {
      setErrorMessage('Agrega al menos un medicamento al ticket para cobrar.');
      return;
    }

    if (isGlobalBranchRole && !selectedBranchId) {
      setErrorMessage('Selecciona una sucursal antes de cobrar.');
      return;
    }

    if (requiresCedula && activeTicket.cedulaMedica.trim().length < 4) {
      setErrorMessage(
        'La cédula profesional médica (mínimo 4 caracteres) es obligatoria para medicamentos controlados.',
      );
      return;
    }

    setPaymentMethod('efectivo');
    setAmountPaidInput(cartTotal.toFixed(2));
    setMixedCardInput('');
    setMixedTransferInput('');
    setPaymentModalVisible(true);
  }

  async function handleConfirmSale() {
    if (!canConfirmPayment) {
      return;
    }

    setIsSubmittingSale(true);
    setErrorMessage(null);

    const paid =
      paymentMethod === 'efectivo' ||
      (paymentMethod === 'mixto' && mixedCashRemaining > 0)
        ? amountPaidVal
        : cartTotal;
    const change =
      paymentMethod === 'efectivo' ||
      (paymentMethod === 'mixto' && mixedCashRemaining > 0)
        ? Math.max(0, cashChange)
        : 0;

    try {
      const response = await createSale({
        cart: activeTicket.cart.map(item => ({
          id: item.product.id_producto,
          quantity: item.quantity,
          cedula_medica: item.product.is_controlled
            ? activeTicket.cedulaMedica.trim()
            : undefined,
        })),
        branch_id: selectedBranchId,
        id_cliente: activeTicket.selectedClient
          ? activeTicket.selectedClient.id
          : null,
        payment_method: paymentMethod,
        amount_paid: paid,
        change_amount: change,
        mixed_cash: paymentMethod === 'mixto' ? mixedCashRemaining : 0,
        mixed_card: paymentMethod === 'mixto' ? mixedCardVal : 0,
        mixed_transfer: paymentMethod === 'mixto' ? mixedTransferVal : 0,
        cedula_medica: requiresCedula
          ? activeTicket.cedulaMedica.trim()
          : undefined,
      });

      setPaymentModalVisible(false);
      setReceiptData(response.data);

      // Limpiar ticket activo tras venta exitosa
      updateActiveTicket(ticket => ({
        ...ticket,
        cart: [],
        selectedClient: null,
        cedulaMedica: '',
      }));

      await loadProducts(searchTerm, selectedBranchId);
    } catch (error) {
      setPaymentModalVisible(false);
      setErrorMessage(extractApiError(error));
    } finally {
      setIsSubmittingSale(false);
    }
  }

  const selectedBranchName = useMemo(() => {
    const match = branches.find(b => b.id === selectedBranchId);
    return match?.name ?? user?.branch_name ?? 'Seleccionar sucursal...';
  }, [branches, selectedBranchId, user?.branch_name]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      {/* Encabezado calcado de pos.blade.php */}
      <NexusPageHeader
        title="Punto de Venta"
        subtitle={`Bienvenido de nuevo, ${
          user?.name ?? 'Usuario'
        }. Resumen general y terminal de ventas.`}
      />

      {/* Acceso rápido al Historial */}
      <Pressable
        style={styles.shortcutCard}
        onPress={() => navigation.navigate('Ventas')}>
        <View style={styles.shortcutTextWrap}>
          <Text style={styles.shortcutEyebrow}>
            {isAdmin ? 'Historial Completo' : 'Ventas del Día'}
          </Text>
          <Text style={styles.shortcutTitle}>
            {isAdmin ? 'Detalles de Venta' : 'Historial de Tickets'}
          </Text>
        </View>
        <View style={styles.shortcutRight}>
          <View style={styles.shortcutIconBox}>
            <SalesIcon color={colors.primary} size={22} />
          </View>
          <ChevronRightIcon color="#9CA3AF" size={18} />
        </View>
      </Pressable>

      {/* Selector de Sucursal (solo roles globales, igual a pos.blade.php) */}
      {isGlobalBranchRole && branches.length > 0 ? (
        <Pressable
          style={styles.branchCard}
          onPress={() => setBranchModalVisible(true)}>
          <View style={styles.branchTextWrap}>
            <Text style={styles.branchEyebrow}>SUCURSAL DE COBRO</Text>
            <Text style={styles.branchValue}>{selectedBranchName}</Text>
          </View>
          <Text style={styles.branchChangeText}>Cambiar</Text>
        </Pressable>
      ) : null}

      {errorMessage ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* Barra de búsqueda */}
      <View style={styles.searchCard}>
        <View style={styles.searchInputWrap}>
          <SearchIcon color="#9CA3AF" size={19} />
          <TextInput
            style={styles.searchInput}
            value={searchTerm}
            onChangeText={setSearchTerm}
            placeholder="Buscar medicamento o SKU..."
            placeholderTextColor="#9CA3AF"
            onSubmitEditing={() => loadProducts(searchTerm)}
          />
        </View>
        <Pressable
          style={styles.searchButton}
          onPress={() => loadProducts(searchTerm)}>
          <Text style={styles.searchButtonText}>Buscar</Text>
        </Pressable>
      </View>

      {/* Catálogo Rápido en cuadrícula de 2 columnas */}
      <View style={styles.catalogCard}>
        <View style={styles.catalogHeader}>
          <Text style={styles.catalogTitle}>Catálogo Rápido</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>
              {products.length}{' '}
              {products.length === 1 ? 'resultado' : 'productos'}
            </Text>
          </View>
        </View>

        {isLoadingProducts ? (
          <ActivityIndicator
            color={colors.primary}
            style={styles.loaderSpacing}
          />
        ) : products.length === 0 ? (
          <View style={styles.emptyBox}>
            <InventoryIcon color="#D1D5DB" size={38} />
            <Text style={styles.emptyTitle}>Sin resultados</Text>
            <Text style={styles.emptyText}>
              No hay productos disponibles para esta búsqueda o sucursal.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {products.map(item => {
              const inCartItem = activeTicket.cart.find(
                c => c.product.id_producto === item.id_producto,
              );
              const inCartQty = inCartItem?.quantity ?? 0;
              const noStock = item.stock_total <= 0;

              return (
                <Pressable
                  key={item.id_producto}
                  style={[
                    styles.gridTile,
                    inCartQty > 0 && styles.gridTileSelected,
                    noStock && styles.gridTileOutOfStock,
                  ]}
                  onPress={() => handleAddToCart(item)}>
                  <View style={styles.tileTopRow}>
                    {inCartQty > 0 ? (
                      <View style={styles.cartQtyBadge}>
                        <Text style={styles.cartQtyBadgeText}>
                          ×{inCartQty}
                        </Text>
                      </View>
                    ) : item.is_controlled ? (
                      <View style={styles.badgeControlled}>
                        <Text style={styles.badgeControlledText}>
                          Controlado
                        </Text>
                      </View>
                    ) : (
                      <View />
                    )}
                    <View
                      style={[
                        styles.stockPill,
                        noStock && styles.stockPillEmpty,
                        inCartQty > 0 && !noStock && styles.stockPillSelected,
                      ]}>
                      <Text
                        style={[
                          styles.stockPillText,
                          noStock && styles.stockPillTextEmpty,
                          inCartQty > 0 &&
                            !noStock &&
                            styles.stockPillTextSelected,
                        ]}>
                        {noStock ? 'Sin stock' : `Stock: ${item.stock_total}`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.tileIconWrap}>
                    <InventoryIcon
                      color={inCartQty > 0 ? colors.primary : '#D1D5DB'}
                      size={26}
                    />
                  </View>

                  <Text style={styles.tileName} numberOfLines={2}>
                    {item.nombre}
                  </Text>

                  <View style={styles.tilePricePill}>
                    <Text style={styles.tilePriceText}>
                      ${item.precio.toFixed(2)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Tarjeta TICKET DE VENTA con Multiticket y Checkout oscuro */}
      <View style={styles.ticketCard}>
        <View style={styles.ticketHeader}>
          <View style={styles.ticketTopRow}>
            <View style={styles.ticketHeaderLeft}>
              <View style={styles.ticketIconSquare}>
                <SalesIcon color={colors.primary} size={18} />
              </View>
              <Text style={styles.ticketTitle}>TICKET DE VENTA</Text>
            </View>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>
                {totalUnits} {totalUnits === 1 ? 'artículo' : 'artículos'}
              </Text>
            </View>
          </View>

          {/* Pestañas Multiticket (igual a pos.blade.php) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.ticketTabsRow}>
            {tickets.map(ticket => {
              const isActive = ticket.id === activeTicket.id;
              const ticketUnits = ticket.cart.reduce(
                (s, i) => s + i.quantity,
                0,
              );
              return (
                <Pressable
                  key={ticket.id}
                  style={[
                    styles.ticketTab,
                    isActive && styles.ticketTabActive,
                  ]}
                  onPress={() => setActiveTicketId(ticket.id)}>
                  <Text
                    style={[
                      styles.ticketTabText,
                      isActive && styles.ticketTabTextActive,
                    ]}>
                    {ticket.name}
                  </Text>
                  {ticketUnits > 0 ? (
                    <View style={styles.ticketTabCount}>
                      <Text style={styles.ticketTabCountText}>
                        {ticketUnits}
                      </Text>
                    </View>
                  ) : null}
                  {tickets.length > 1 || ticket.cart.length > 0 ? (
                    <Pressable
                      onPress={() => handleRemoveTicket(ticket.id)}
                      style={styles.ticketCloseBtn}
                      hitSlop={6}>
                      <Text style={styles.ticketCloseText}>×</Text>
                    </Pressable>
                  ) : null}
                </Pressable>
              );
            })}

            {tickets.length < 4 ? (
              <Pressable
                style={styles.addTicketTab}
                onPress={handleAddTicket}>
                <Text style={styles.addTicketTabText}>+</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>

        {/* Lista de artículos del carrito */}
        {activeTicket.cart.length === 0 ? (
          <View style={styles.ticketEmptyBody}>
            <Text style={styles.ticketEmptyTitle}>Ticket Vacío</Text>
            <Text style={styles.ticketEmptyText}>
              Toca cualquier medicamento del Catálogo Rápido para agregarlo al
              carrito.
            </Text>
          </View>
        ) : (
          <View style={styles.cartList}>
            {activeTicket.cart.map(item => {
              const lineSubtotal = item.product.precio * item.quantity;
              return (
                <View key={item.product.id_producto} style={styles.cartItemCard}>
                  <View style={styles.cartItemTop}>
                    <View style={styles.cartItemTitleWrap}>
                      <Text style={styles.cartItemName}>
                        {item.product.nombre}
                      </Text>
                      <Text style={styles.cartItemSku}>
                        SKU: {item.product.sku}
                        {item.product.is_controlled ? ' · Controlado' : ''}
                      </Text>
                    </View>
                    <Pressable
                      style={styles.removeItemBtn}
                      onPress={() =>
                        handleRemoveFromCart(item.product.id_producto)
                      }>
                      <Text style={styles.removeItemText}>×</Text>
                    </Pressable>
                  </View>

                  <View style={styles.cartItemBottom}>
                    <View style={styles.stepperControls}>
                      <Pressable
                        style={styles.stepperButton}
                        onPress={() =>
                          handleChangeCartQty(item.product.id_producto, -1)
                        }>
                        <Text style={styles.stepperButtonText}>-</Text>
                      </Pressable>
                      <Text style={styles.stepperValue}>{item.quantity}</Text>
                      <Pressable
                        style={styles.stepperButton}
                        onPress={() =>
                          handleChangeCartQty(item.product.id_producto, 1)
                        }>
                        <Text style={styles.stepperButtonText}>+</Text>
                      </Pressable>
                    </View>

                    <View style={styles.cartItemPrices}>
                      <Text style={styles.cartUnitPrice}>
                        ${item.product.precio.toFixed(2)} / u
                      </Text>
                      <Text style={styles.cartLineTotal}>
                        ${lineSubtotal.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Footer oscuro de Checkout (igual a bg-gray-900 en pos.blade.php) */}
        <View style={styles.checkoutFooter}>
          <View style={styles.checkoutTotalRow}>
            <Text style={styles.checkoutTotalLabel}>TOTAL A PAGAR</Text>
            <Text style={styles.checkoutTotalValue}>
              ${cartTotal.toFixed(2)}
            </Text>
          </View>

          {requiresCedula ? (
            <View style={styles.controlledCheckoutBox}>
              <Text style={styles.controlledCheckoutLabel}>
                CÉDULA PROFESIONAL MÉDICA (OBLIGATORIO - CONTROLADO)
              </Text>
              <TextInput
                style={styles.controlledCheckoutInput}
                value={activeTicket.cedulaMedica}
                onChangeText={val =>
                  updateActiveTicket(t => ({...t, cedulaMedica: val}))
                }
                placeholder="Ej. CED-7894561"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="characters"
              />
            </View>
          ) : null}

          <Pressable
            style={[
              styles.cobrarButton,
              (activeTicket.cart.length === 0 ||
                (isGlobalBranchRole && !selectedBranchId)) &&
                styles.buttonDisabled,
            ]}
            onPress={handleTriggerCheckout}
            disabled={
              activeTicket.cart.length === 0 ||
              (isGlobalBranchRole && !selectedBranchId)
            }>
            <Text style={styles.cobrarButtonText}>COBRAR</Text>
          </Pressable>
        </View>
      </View>

      {/* Modal Selector de Sucursal */}
      <Modal
        visible={branchModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setBranchModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Seleccionar Sucursal</Text>
            <FlatList
              data={branches}
              keyExtractor={item => String(item.id)}
              style={styles.modalList}
              renderItem={({item}) => (
                <Pressable
                  style={[
                    styles.clientItem,
                    item.id === selectedBranchId && styles.branchItemActive,
                  ]}
                  onPress={() => {
                    setSelectedBranchId(item.id);
                    setBranchModalVisible(false);
                  }}>
                  <Text style={styles.clientName}>{item.name}</Text>
                  {item.address ? (
                    <Text style={styles.selectedMeta}>{item.address}</Text>
                  ) : null}
                </Pressable>
              )}
            />
            <Pressable
              style={styles.modalCloseButton}
              onPress={() => setBranchModalVisible(false)}>
              <Text style={styles.modalCloseText}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal "Finalizar Venta" (calcado de pos.blade.php líneas 559-720) */}
      <Modal
        visible={paymentModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPaymentModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <ScrollView
            contentContainerStyle={styles.paymentModalScroll}
            keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Finalizar Venta</Text>
              <Text style={styles.payModalTotalLabel}>Total a Pagar:</Text>
              <Text style={styles.payModalTotalValue}>
                ${cartTotal.toFixed(2)}
              </Text>

              {/* Cliente CRM Opcional */}
              <Text style={styles.label}>Cliente CRM (Opcional)</Text>
              <View style={styles.clientRow}>
                <Pressable
                  style={styles.clientPickerButton}
                  onPress={() => {
                    setClientModalVisible(true);
                    loadClients(clientSearch);
                  }}>
                  <Text style={styles.clientPickerText}>
                    {activeTicket.selectedClient
                      ? `${activeTicket.selectedClient.nombre}${
                          activeTicket.selectedClient.empresa
                            ? ` (${activeTicket.selectedClient.empresa})`
                            : ''
                        }`
                      : 'Cliente General (Tocar para elegir)'}
                  </Text>
                </Pressable>
                {activeTicket.selectedClient ? (
                  <Pressable
                    style={styles.clearClientButton}
                    onPress={() =>
                      updateActiveTicket(t => ({...t, selectedClient: null}))
                    }>
                    <Text style={styles.clearClientText}>Quitar</Text>
                  </Pressable>
                ) : null}
              </View>

              {/* Método de pago */}
              <Text style={styles.label}>Método de Pago</Text>
              <View style={styles.paymentRow}>
                {PAYMENT_METHODS.map(method => {
                  const active = paymentMethod === method.key;
                  return (
                    <Pressable
                      key={method.key}
                      style={[styles.payChip, active && styles.payChipActive]}
                      onPress={() => {
                        setPaymentMethod(method.key);
                        if (method.key === 'efectivo') {
                          setAmountPaidInput(cartTotal.toFixed(2));
                        } else {
                          setAmountPaidInput('');
                        }
                      }}>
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

              {/* Campos para pago Mixto */}
              {paymentMethod === 'mixto' ? (
                <View style={styles.mixedBox}>
                  <Text style={styles.label}>Monto con Tarjeta ($)</Text>
                  <TextInput
                    style={styles.moneyInput}
                    value={mixedCardInput}
                    onChangeText={setMixedCardInput}
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="decimal-pad"
                  />

                  <Text style={styles.label}>Monto con Transferencia ($)</Text>
                  <TextInput
                    style={styles.moneyInput}
                    value={mixedTransferInput}
                    onChangeText={setMixedTransferInput}
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="decimal-pad"
                  />

                  <View style={styles.mixedRemainBox}>
                    <Text style={styles.mixedRemainLabel}>
                      Restante (Efectivo):
                    </Text>
                    <Text style={styles.mixedRemainValue}>
                      ${mixedCashRemaining.toFixed(2)}
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Monto entregado y cálculo de cambio */}
              {paymentMethod === 'efectivo' ||
              (paymentMethod === 'mixto' && mixedCashRemaining > 0) ? (
                <View style={styles.cashBox}>
                  <Text style={styles.label}>
                    {paymentMethod === 'mixto'
                      ? 'Efectivo Recibido (Para calcular cambio)'
                      : 'Monto Entregado (Efectivo)'}
                  </Text>
                  <TextInput
                    style={styles.cashBigInput}
                    value={amountPaidInput}
                    onChangeText={setAmountPaidInput}
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="decimal-pad"
                  />

                  <View style={styles.changeBox}>
                    <Text style={styles.changeLabel}>SU CAMBIO:</Text>
                    <Text
                      style={[
                        styles.changeValue,
                        cashChange < 0 && styles.changeValueInsufficient,
                      ]}>
                      ${Math.max(0, cashChange).toFixed(2)}
                    </Text>
                  </View>
                </View>
              ) : null}

              <Pressable
                style={[
                  styles.submitButton,
                  !canConfirmPayment && styles.buttonDisabled,
                ]}
                onPress={handleConfirmSale}
                disabled={!canConfirmPayment}>
                {isSubmittingSale ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.submitButtonText}>Confirmar Pago</Text>
                )}
              </Pressable>

              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setPaymentModalVisible(false)}
                disabled={isSubmittingSale}>
                <Text style={styles.modalCloseText}>Cancelar</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modal Selector de Clientes */}
      <Modal
        visible={clientModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setClientModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Seleccionar Cliente CRM</Text>
            <View style={styles.modalSearchRow}>
              <TextInput
                style={styles.modalSearchInput}
                value={clientSearch}
                onChangeText={setClientSearch}
                placeholder="Buscar por nombre o empresa..."
                placeholderTextColor="#9CA3AF"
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
                      updateActiveTicket(t => ({...t, selectedClient: item}));
                      setClientModalVisible(false);
                    }}>
                    <Text style={styles.clientName}>{item.nombre}</Text>
                    <Text style={styles.selectedMeta}>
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

            {receiptData?.items && receiptData.items.length > 0 ? (
              <View style={styles.receiptItemsBox}>
                {receiptData.items.map(it => (
                  <View key={it.product_id} style={styles.receiptItemRow}>
                    <Text style={styles.receiptItemName} numberOfLines={1}>
                      {it.quantity}× {it.nombre}
                    </Text>
                    <Text style={styles.receiptItemPrice}>
                      ${it.subtotal.toFixed(2)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.receiptRow}>
              <Text style={styles.label}>Total</Text>
              <Text style={styles.totalValue}>
                ${Number(receiptData?.total ?? 0).toFixed(2)}
              </Text>
            </View>
            {receiptData?.change_amount !== undefined &&
            receiptData.change_amount > 0 ? (
              <View style={styles.receiptRow}>
                <Text style={styles.label}>Cambio</Text>
                <Text style={styles.receiptValue}>
                  ${receiptData.change_amount.toFixed(2)}
                </Text>
              </View>
            ) : null}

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
    backgroundColor: '#F3F4F6',
  },
  content: {
    padding: 14,
    paddingBottom: 28,
  },
  shortcutCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 1,
  },
  shortcutTextWrap: {
    flex: 1,
  },
  shortcutEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
  },
  shortcutTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: colors.text,
    marginTop: 2,
  },
  shortcutRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shortcutIconBox: {
    padding: 10,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.button,
  },
  branchCard: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  branchTextWrap: {
    flex: 1,
  },
  branchEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: '#9A3412',
    letterSpacing: 0.5,
  },
  branchValue: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    marginTop: 2,
  },
  branchChangeText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  branchItemActive: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radii.input,
    borderLeftWidth: 4,
    borderLeftColor: colors.danger,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  searchCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    elevation: 1,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 11,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  searchButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingHorizontal: 16,
    paddingVertical: 11,
    justifyContent: 'center',
  },
  searchButtonText: {
    color: colors.surface,
    fontWeight: '700',
    fontSize: 13.5,
  },
  catalogCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    overflow: 'hidden',
    marginBottom: 14,
    elevation: 1,
  },
  catalogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  catalogTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  countPill: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  loaderSpacing: {
    marginVertical: 20,
  },
  emptyBox: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.muted,
    marginTop: 8,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 12.5,
    marginTop: 4,
  },
  grid: {
    padding: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FAFAFB',
  },
  gridTile: {
    width: '48.2%',
    minHeight: 142,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.button,
    padding: 10,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gridTileSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    elevation: 2,
  },
  gridTileOutOfStock: {
    opacity: 0.68,
  },
  tileTopRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  cartQtyBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cartQtyBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  badgeControlled: {
    backgroundColor: colors.warningBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  badgeControlledText: {
    color: colors.warning,
    fontSize: 9.5,
    fontWeight: '800',
  },
  stockPill: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  stockPillSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: '#D8B4FE',
  },
  stockPillEmpty: {
    backgroundColor: colors.dangerBg,
    borderColor: '#FECACA',
  },
  stockPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.muted,
  },
  stockPillTextSelected: {
    color: colors.primary,
  },
  stockPillTextEmpty: {
    color: colors.danger,
  },
  tileIconWrap: {
    marginVertical: 4,
  },
  tileName: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    lineHeight: 15.5,
    minHeight: 31,
  },
  tilePricePill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 4,
  },
  tilePriceText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  ticketCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderTopWidth: 6,
    borderTopColor: colors.primary,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
    elevation: 3,
  },
  ticketHeader: {
    backgroundColor: colors.background,
    paddingTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  ticketTopRow: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ticketHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ticketIconSquare: {
    padding: 7,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.badge,
  },
  ticketTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: colors.text,
  },
  ticketTabsRow: {
    paddingHorizontal: 10,
    gap: 6,
  },
  ticketTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: '#F3F4F6',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    gap: 6,
  },
  ticketTabActive: {
    backgroundColor: colors.surface,
    borderBottomColor: colors.primary,
  },
  ticketTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
  },
  ticketTabTextActive: {
    color: colors.primary,
  },
  ticketTabCount: {
    backgroundColor: colors.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  ticketTabCountText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
  },
  ticketCloseBtn: {
    marginLeft: 2,
  },
  ticketCloseText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#9CA3AF',
    lineHeight: 16,
  },
  addTicketTab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
  },
  addTicketTabText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  ticketEmptyBody: {
    padding: 24,
    alignItems: 'center',
  },
  ticketEmptyTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.muted,
    marginBottom: 4,
  },
  ticketEmptyText: {
    fontSize: 12.5,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  cartList: {
    padding: 12,
    gap: 10,
  },
  cartItemCard: {
    backgroundColor: colors.background,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    padding: 12,
  },
  cartItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  cartItemTitleWrap: {
    flex: 1,
    marginRight: 8,
  },
  cartItemName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  cartItemSku: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  removeItemBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeItemText: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 17,
  },
  cartItemBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
    gap: 10,
  },
  stepperButton: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  stepperValue: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    minWidth: 20,
    textAlign: 'center',
  },
  cartItemPrices: {
    alignItems: 'flex-end',
  },
  cartUnitPrice: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '600',
  },
  cartLineTotal: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  checkoutFooter: {
    backgroundColor: '#111827',
    padding: 16,
  },
  checkoutTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 14,
  },
  checkoutTotalLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  checkoutTotalValue: {
    color: '#C084FC',
    fontSize: 30,
    fontWeight: '900',
  },
  controlledCheckoutBox: {
    backgroundColor: 'rgba(127, 29, 29, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    borderRadius: radii.input,
    padding: 10,
    marginBottom: 12,
  },
  controlledCheckoutLabel: {
    color: '#FCA5A5',
    fontSize: 10.5,
    fontWeight: '800',
    marginBottom: 6,
  },
  controlledCheckoutInput: {
    backgroundColor: '#1F2937',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.5)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 13.5,
  },
  cobrarButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 15,
    alignItems: 'center',
  },
  cobrarButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.62)',
    justifyContent: 'center',
    padding: 16,
  },
  paymentModalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 18,
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 10,
  },
  payModalTotalLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.muted,
  },
  payModalTotalValue: {
    fontSize: 30,
    fontWeight: '900',
    color: colors.primary,
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 6,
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
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: colors.background,
  },
  clientPickerText: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  clearClientButton: {
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: radii.input,
    backgroundColor: colors.dangerBg,
  },
  clearClientText: {
    color: colors.danger,
    fontWeight: '700',
    fontSize: 12,
  },
  paymentRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  payChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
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
    fontSize: 12,
  },
  payChipTextActive: {
    color: colors.primary,
  },
  mixedBox: {
    backgroundColor: colors.background,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 12,
  },
  moneyInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 10,
  },
  mixedRemainBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    padding: 10,
    borderRadius: 8,
  },
  mixedRemainLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  mixedRemainValue: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  cashBox: {
    marginBottom: 14,
  },
  cashBigInput: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 10,
  },
  changeBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: radii.input,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  changeLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  changeValue: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
  },
  changeValueInsufficient: {
    color: colors.danger,
  },
  submitButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitButtonText: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: '800',
  },
  modalCancelBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingVertical: 11,
    alignItems: 'center',
  },
  modalSearchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  modalSearchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    backgroundColor: colors.background,
    fontSize: 14,
  },
  modalList: {
    maxHeight: 280,
    marginBottom: 12,
  },
  clientItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  clientName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  selectedMeta: {
    fontSize: 12,
    color: colors.muted,
  },
  modalCloseButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingVertical: 11,
    alignItems: 'center',
  },
  modalCloseText: {
    color: colors.text,
    fontWeight: '700',
  },
  successBanner: {
    backgroundColor: colors.successBg,
    borderRadius: radii.input,
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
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
    paddingVertical: 5,
  },
  receiptValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  receiptItemsBox: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 10,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    gap: 4,
  },
  receiptItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptItemName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.text,
    marginRight: 8,
  },
  receiptItemPrice: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.primary,
  },
  flowHeading: {
    marginTop: 8,
  },
  flowRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  flowPill: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.badge,
  },
  flowPillText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
});
