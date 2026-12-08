export type UserRole =
  | 'superadmin'
  | 'admin'
  | 'Personal de Mostrador'
  | 'compras'
  | 'Doctor'
  | 'cliente'
  | string;

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  branch_id: number | null;
  branch_name: string | null;
  roles: UserRole[];
}

export interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  token_type: 'Bearer' | string;
  expires_in: number;
  user: AuthUser;
}

export interface MeResponse {
  success: boolean;
  user: AuthUser;
}

export interface HealthResponse {
  success: boolean;
  status: string;
  service: string;
  database: string;
  timestamp: string;
}

export interface PaginationMeta {
  total_registros: number;
  pagina_actual: number;
  por_pagina: number;
  total_paginas: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  meta: PaginationMeta;
}

export interface Client {
  id: number;
  nombre: string;
  empresa: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ClientPayload {
  nombre: string;
  empresa?: string;
  telefono?: string;
  email?: string;
  direccion?: string;
}

export interface Product {
  id_producto: number;
  nombre: string;
  sku: string;
  precio: number;
  stock_total: number;
  is_controlled: boolean;
  prescription_required: boolean;
  active_ingredient: string | null;
  presentation: string | null;
  descripcion: string | null;
  categoria: string | null;
  proveedor: string | null;
  lotes_activos: number;
  creado_el?: string;
}

export type PaymentMethod = 'efectivo' | 'tarjeta' | 'transferencia' | 'mixto';

export interface CartSaleItemPayload {
  id: number;
  quantity: number;
  cedula_medica?: string;
}

export interface SaleCreatePayload {
  cart?: CartSaleItemPayload[];
  branch_id?: number | null;
  product_id?: number;
  quantity?: number;
  total?: number;
  id_cliente?: number | null;
  payment_method: PaymentMethod;
  amount_paid?: number;
  change_amount?: number;
  mixed_cash?: number;
  mixed_card?: number;
  mixed_transfer?: number;
  cedula_medica?: string;
}

export interface SaleSummaryItem {
  product_id: number;
  nombre: string;
  sku: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface SaleCreateData {
  id_venta: number;
  folio: string;
  id_cliente: number | null;
  cliente_nombre: string;
  total: number;
  amount_paid?: number;
  change_amount?: number;
  metodo_pago: string;
  status: string;
  status_flow: string[];
  cedula_medica: string | null;
  items_count?: number;
  items?: SaleSummaryItem[];
  fecha: string;
}

export interface SaleCreateResponse {
  success: boolean;
  message: string;
  data: SaleCreateData;
}

export interface SaleRecord {
  id: number;
  receipt_id: string;
  client_id: number | null;
  user_id: number;
  product_id: number | null;
  quantity: number;
  unit_price: string | number;
  total_price: string | number;
  payment_method: string;
  status: string;
  cedula_medica: string | null;
  created_at: string;
  product?: {
    id: number;
    name: string;
    sku: string;
  } | null;
  user?: {
    id: number;
    name: string;
  } | null;
}

export interface OperationalExpense {
  id_gasto: number;
  concepto: string;
  monto: number;
  fecha: string | null;
  registrado_por: string | null;
}

export interface FinanceReport {
  success: boolean;
  periodo: {
    mes: number;
    anio: number;
    fecha_inicio: string;
    fecha_fin: string;
  };
  resumen: {
    total_ingresos: number;
    total_egresos: number;
    balance_neto: number;
    estado: 'Superávit' | 'Déficit' | string;
  };
  metricas: {
    numero_transacciones_ventas: number;
    numero_registros_gastos: number;
  };
}

export interface Provider {
  id: number;
  name: string;
  razon_social: string | null;
  rfc: string | null;
  phone: string | null;
  address: string | null;
}

export interface StaffUser {
  id: number;
  nombre: string;
  email: string;
  telefono: string | null;
  branch_id: number | null;
  sucursal: string | null;
  roles: UserRole[];
}

export interface CategoryOption {
  id: number;
  name: string;
  description: string | null;
}

export interface BranchOption {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  is_warehouse: boolean;
}

export interface ProductCreatePayload {
  nombre: string;
  precio: number;
  sku?: string;
  category_id?: number | null;
  provider_id?: number | null;
  stock?: number;
  descripcion?: string;
}

export interface ProductCreateData {
  id: number;
  nombre: string;
  precio: number;
  sku: string;
  stock_total: number;
  categoria: string | null;
  proveedor: string | null;
}

export interface ProductStockUpdatePayload {
  cantidad_agregada: number;
}

export interface ProductStockUpdateData {
  id_producto: number;
  nombre: string;
  cantidad_agregada: number;
  stock_total_nuevo: number;
}

export interface ProductDeleteData {
  id_producto: number;
  nombre: string;
  eliminado_en: string;
  tipo_borrado: string;
}

export interface ProviderCreatePayload {
  razon_social: string;
  rfc: string;
  telefono?: string;
  direccion?: string;
}

export interface ProviderCreateData {
  id: number;
  razon_social: string;
  rfc: string;
  telefono: string | null;
  direccion: string | null;
}

export interface ExpenseCreatePayload {
  concepto: string;
  monto: number;
  fecha?: string;
}

export interface ExpenseCreateData {
  id_gasto: number;
  concepto: string;
  monto: number;
  fecha: string;
}

export interface UserCreatePayload {
  nombre: string;
  rol?: UserRole;
  email?: string;
  password?: string;
  telefono?: string;
  branch_id?: number | null;
}

export interface UserCreateData {
  id: number;
  nombre: string;
  email: string;
  rol: UserRole;
  branch_id: number | null;
}
