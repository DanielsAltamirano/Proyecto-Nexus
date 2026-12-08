<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSaleRequest;
use App\Services\AuditOutboxService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use App\Models\Sale;
use App\Models\Batch;
use App\Models\Client;
use App\Models\User;
use App\Models\Product;

class SaleController extends Controller
{
    /**
     * Registrar Venta (POST /api/v1/ventas)
     * Soporta tanto carrito multi-ítem con lotes FIFO + pago mixto (estilo POS Web)
     * como el payload simple de un solo producto (retrocompatible con Postman/v1).
     */
    public function store(StoreSaleRequest $request)
    {
        $clientId = $request->input('id_cliente');
        $clientName = $this->resolveClientName($clientId);

        $user = auth()->user();
        $userId = $user?->id ?? (User::first()?->id ?? 1);
        $branchId = null;

        if ($user) {
            $branchId = $user->hasRole(['superadmin', 'admin', 'compras'])
                ? ($request->filled('branch_id') ? (int) $request->input('branch_id') : null)
                : $user->branch_id;
        } elseif ($request->filled('branch_id')) {
            $branchId = (int) $request->input('branch_id');
        }

        if ($request->has('cart')) {
            return $this->storeCart($request, $userId, $branchId, $clientId, $clientName);
        }

        return $this->storeSingleItem($request, $userId, $branchId, $clientId, $clientName);
    }

    /**
     * Modo A: Carrito multi-ítem replicando la lógica FIFO del POS Web.
     */
    protected function storeCart(
        StoreSaleRequest $request,
        int $userId,
        ?int $branchId,
        mixed $clientId,
        string $clientName
    ) {
        $cart = is_array($request->cart)
            ? $request->cart
            : json_decode((string) $request->cart, true);

        if (!is_array($cart) || empty($cart)) {
            return response()->json([
                'success' => false,
                'message' => 'El carrito está vacío.',
            ], 422);
        }

        $receiptId = 'TK-' . date('Ymd') . '-' . strtoupper(Str::random(5));
        $paymentMethod = (string) $request->input('payment_method', 'efectivo');
        $globalCedula = $request->input('cedula_medica');

        $auditQueue = [];
        $summaryItems = [];
        $overallTotal = 0.0;
        $firstSale = null;
        $anyControlled = false;
        $usedCedula = $globalCedula;

        $availableCash = $paymentMethod === 'mixto' ? (float) $request->input('mixed_cash', 0) : 0.0;
        $availableCard = $paymentMethod === 'mixto' ? (float) $request->input('mixed_card', 0) : 0.0;
        $availableTransfer = $paymentMethod === 'mixto' ? (float) $request->input('mixed_transfer', 0) : 0.0;

        DB::transaction(function () use (
            $cart,
            $receiptId,
            $clientId,
            $userId,
            $branchId,
            $paymentMethod,
            $globalCedula,
            $request,
            &$availableCash,
            &$availableCard,
            &$availableTransfer,
            &$auditQueue,
            &$summaryItems,
            &$overallTotal,
            &$firstSale,
            &$anyControlled,
            &$usedCedula
        ) {
            foreach ($cart as $entry) {
                $productId = $entry['id'] ?? null;
                $qty = max(1, (int) ($entry['quantity'] ?? 1));
                $itemCedula = trim((string) ($entry['cedula_medica'] ?? $globalCedula ?? ''));

                $product = $productId ? Product::find($productId) : null;
                if (!$product) {
                    abort(422, 'El medicamento especificado no existe.');
                }

                if ($product->is_controlled) {
                    $anyControlled = true;
                    if ($itemCedula === '') {
                        abort(422, "El campo cedula_medica es obligatorio para '{$product->name}'.");
                    }
                    $usedCedula = $itemCedula;
                }

                $batchQuery = Batch::where('product_id', $product->id)
                    ->where('stock', '>', 0)
                    ->where(function ($q) {
                        $q->where('expiration_date', '>', now())
                          ->orWhereNull('expiration_date');
                    });

                if ($branchId) {
                    $batchQuery->where('branch_id', $branchId);
                }

                $batches = $batchQuery
                    ->orderBy('expiration_date', 'asc')
                    ->lockForUpdate()
                    ->get();

                $totalAvailable = (int) $batches->sum('stock');
                if ($totalAvailable <= 0) {
                    abort(422, "Venta bloqueada: Stock igual a 0 para '{$product->name}'.");
                }
                if ($totalAvailable < $qty) {
                    abort(422, "Stock insuficiente para '{$product->name}'. Disponible: {$totalAvailable}, solicitado: {$qty}.");
                }

                $unitPrice = (float) ($product->price > 0
                    ? $product->price
                    : ($batches->first()?->selling_price ?? 0));
                $lineTotal = round($unitPrice * $qty, 2);
                $overallTotal += $lineTotal;

                $summaryItems[] = [
                    'product_id' => $product->id,
                    'nombre'     => $product->name,
                    'sku'        => $product->sku,
                    'quantity'   => $qty,
                    'unit_price' => $unitPrice,
                    'subtotal'   => $lineTotal,
                ];

                $remainingQty = $qty;
                $remainingLineTotal = $lineTotal;

                foreach ($batches as $batch) {
                    if ($remainingQty <= 0) {
                        break;
                    }

                    $deduct = min((int) $batch->stock, $remainingQty);
                    $batch->decrement('stock', $deduct);

                    $sliceTotal = ($deduct === $remainingQty)
                        ? round($remainingLineTotal, 2)
                        : round($unitPrice * $deduct, 2);
                    $remainingLineTotal -= $sliceTotal;

                    [$lineCash, $lineCard, $lineTransfer] = $this->allocatePaymentSlice(
                        $paymentMethod,
                        $sliceTotal,
                        $availableCash,
                        $availableCard,
                        $availableTransfer
                    );

                    $statusHistory = [Sale::STATUS_SOLICITADA];
                    $saleRecord = Sale::create([
                        'receipt_id'       => $receiptId,
                        'client_id'        => $clientId,
                        'user_id'          => $userId,
                        'product_id'       => $product->id,
                        'batch_id'         => $batch->id,
                        'quantity'         => $deduct,
                        'unit_price'       => $unitPrice,
                        'total_price'      => $sliceTotal,
                        'amount_paid'      => $request->filled('amount_paid') ? (float) $request->input('amount_paid') : $overallTotal,
                        'change_amount'    => (float) $request->input('change_amount', 0),
                        'payment_method'   => $paymentMethod,
                        'cash_payment'     => $lineCash,
                        'card_payment'     => $lineCard,
                        'transfer_payment' => $lineTransfer,
                        'cedula_medica'    => $product->is_controlled ? $itemCedula : ($itemCedula ?: null),
                        'status'           => Sale::STATUS_SOLICITADA,
                    ]);

                    if ($product->is_controlled) {
                        $saleRecord->transitionTo(Sale::STATUS_VALIDACION);
                        $statusHistory[] = Sale::STATUS_VALIDACION;
                    }

                    $saleRecord->transitionTo(Sale::STATUS_SURTIDA);
                    $statusHistory[] = Sale::STATUS_SURTIDA;

                    if (!$firstSale) {
                        $firstSale = $saleRecord;
                    }

                    $auditQueue[] = [
                        'sale'           => $saleRecord,
                        'product'        => $product,
                        'branch_id'      => $batch->branch_id,
                        'status_history' => $statusHistory,
                    ];

                    $remainingQty -= $deduct;
                }
            }
        });

        foreach ($auditQueue as $auditItem) {
            AuditOutboxService::recordSaleAudit($auditItem['sale'], $auditItem['product'], [
                'branch_id'      => $auditItem['branch_id'],
                'status_history' => $auditItem['status_history'],
            ]);
        }

        $overallTotal = round($overallTotal, 2);
        $amountPaid = $request->filled('amount_paid')
            ? (float) $request->input('amount_paid')
            : $overallTotal;
        $changeAmount = $request->filled('change_amount')
            ? (float) $request->input('change_amount')
            : max(0, round($amountPaid - $overallTotal, 2));

        $globalFlow = $anyControlled
            ? [Sale::STATUS_SOLICITADA, Sale::STATUS_VALIDACION, Sale::STATUS_SURTIDA]
            : [Sale::STATUS_SOLICITADA, Sale::STATUS_SURTIDA];

        return response()->json([
            'success' => true,
            'message' => 'Transacción de venta procesada exitosamente.',
            'data'    => [
                'id_venta'       => $firstSale?->id,
                'folio'          => $receiptId,
                'id_cliente'     => $clientId ? (int) $clientId : null,
                'cliente_nombre' => $clientName,
                'total'          => $overallTotal,
                'amount_paid'    => round($amountPaid, 2),
                'change_amount'  => round($changeAmount, 2),
                'metodo_pago'    => $paymentMethod,
                'status'         => Sale::STATUS_SURTIDA,
                'status_flow'    => $globalFlow,
                'cedula_medica'  => $usedCedula ?: null,
                'items_count'    => count($summaryItems),
                'items'          => $summaryItems,
                'fecha'          => ($firstSale?->created_at ?? now())->toIso8601String(),
            ],
        ], 201);
    }

    /**
     * Modo B: Payload simple retrocompatible (product_id, quantity, total).
     */
    protected function storeSingleItem(
        StoreSaleRequest $request,
        int $userId,
        ?int $branchId,
        mixed $clientId,
        string $clientName
    ) {
        $total = (float) $request->input('total');
        $qty = (int) $request->input('quantity', 1);
        $productId = $request->input('product_id');
        $cedulaMedica = $request->input('cedula_medica');

        $receiptId = 'TK-' . date('Ymd') . '-' . strtoupper(Str::random(5));
        $unitPrice = $total / max(1, $qty);
        $product = $productId ? Product::find($productId) : null;
        $statusHistory = [Sale::STATUS_SOLICITADA];
        $auditQueue = [];

        $sale = DB::transaction(function () use (
            $receiptId,
            $clientId,
            $userId,
            $branchId,
            $productId,
            $product,
            $qty,
            $unitPrice,
            $total,
            $request,
            $cedulaMedica,
            &$statusHistory,
            &$auditQueue
        ) {
            if (!$product) {
                $saleRecord = Sale::create([
                    'receipt_id'     => $receiptId,
                    'client_id'      => $clientId,
                    'user_id'        => $userId,
                    'product_id'     => null,
                    'batch_id'       => null,
                    'quantity'       => $qty,
                    'unit_price'     => $unitPrice,
                    'total_price'    => $total,
                    'amount_paid'    => $total,
                    'change_amount'  => 0,
                    'payment_method' => $request->input('payment_method', 'efectivo'),
                    'cash_payment'   => $total,
                    'cedula_medica'  => $cedulaMedica,
                    'status'         => Sale::STATUS_SOLICITADA,
                ]);
                $saleRecord->transitionTo(Sale::STATUS_SURTIDA);
                $statusHistory[] = Sale::STATUS_SURTIDA;
                $auditQueue[] = ['sale' => $saleRecord, 'status_history' => $statusHistory];

                return $saleRecord;
            }

            $batchQuery = Batch::where('product_id', $product->id)
                ->where('stock', '>', 0)
                ->where(function ($q) {
                    $q->where('expiration_date', '>', now())
                      ->orWhereNull('expiration_date');
                });

            if ($branchId) {
                $batchQuery->where('branch_id', $branchId);
            }

            $batches = $batchQuery
                ->orderBy('expiration_date', 'asc')
                ->lockForUpdate()
                ->get();

            $totalAvailable = (int) $batches->sum('stock');
            if ($totalAvailable <= 0 || $totalAvailable < $qty) {
                abort(422, "Venta bloqueada: Stock insuficiente o igual a 0 para '{$product->name}'.");
            }

            $remainingQty = $qty;
            $remainingTotal = $total;
            $firstSaleRecord = null;

            foreach ($batches as $batch) {
                if ($remainingQty <= 0) {
                    break;
                }

                $deduct = min((int) $batch->stock, $remainingQty);
                $batch->decrement('stock', $deduct);

                $sliceTotal = ($deduct === $remainingQty)
                    ? round($remainingTotal, 2)
                    : round($unitPrice * $deduct, 2);
                $remainingTotal -= $sliceTotal;

                $rowHistory = [Sale::STATUS_SOLICITADA];
                $saleRecord = Sale::create([
                    'receipt_id'     => $receiptId,
                    'client_id'      => $clientId,
                    'user_id'        => $userId,
                    'product_id'     => $productId,
                    'batch_id'       => $batch->id,
                    'quantity'       => $deduct,
                    'unit_price'     => $unitPrice,
                    'total_price'    => $sliceTotal,
                    'amount_paid'    => $total,
                    'change_amount'  => 0,
                    'payment_method' => $request->input('payment_method', 'efectivo'),
                    'cash_payment'   => $sliceTotal,
                    'cedula_medica'  => $cedulaMedica,
                    'status'         => Sale::STATUS_SOLICITADA,
                ]);

                if ($product->is_controlled) {
                    $saleRecord->transitionTo(Sale::STATUS_VALIDACION);
                    $rowHistory[] = Sale::STATUS_VALIDACION;
                }

                $saleRecord->transitionTo(Sale::STATUS_SURTIDA);
                $rowHistory[] = Sale::STATUS_SURTIDA;

                if (!$firstSaleRecord) {
                    $firstSaleRecord = $saleRecord;
                    $statusHistory = $rowHistory;
                }

                $auditQueue[] = ['sale' => $saleRecord, 'status_history' => $rowHistory];
                $remainingQty -= $deduct;
            }

            return $firstSaleRecord;
        });

        foreach ($auditQueue as $entry) {
            AuditOutboxService::recordSaleAudit($entry['sale'], $product, [
                'status_history' => $entry['status_history'],
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Transacción de venta procesada exitosamente.',
            'data'    => [
                'id_venta'       => $sale->id,
                'folio'          => $sale->receipt_id,
                'id_cliente'     => $sale->client_id,
                'cliente_nombre' => $clientName,
                'total'          => (float) $sale->total_price,
                'metodo_pago'    => $sale->payment_method,
                'status'         => $sale->status,
                'status_flow'    => $statusHistory,
                'cedula_medica'  => $sale->cedula_medica,
                'fecha'          => $sale->created_at->toIso8601String(),
            ],
        ], 201);
    }

    protected function resolveClientName(mixed $clientId): string
    {
        if (!$clientId) {
            return 'Cliente General';
        }

        $crmClient = Client::find($clientId);
        if ($crmClient) {
            return $crmClient->nombre . ($crmClient->empresa ? " ({$crmClient->empresa})" : '');
        }

        $userClient = User::find($clientId);
        if ($userClient) {
            return $userClient->name;
        }

        return 'Cliente General';
    }

    protected function allocatePaymentSlice(
        string $paymentMethod,
        float $sliceTotal,
        float &$availableCash,
        float &$availableCard,
        float &$availableTransfer
    ): array {
        if ($paymentMethod === 'mixto') {
            $rem = $sliceTotal;

            $cash = min($availableCash, $rem);
            $availableCash -= $cash;
            $rem -= $cash;

            $card = min($availableCard, $rem);
            $availableCard -= $card;
            $rem -= $card;

            $transfer = min($availableTransfer, $rem);
            $availableTransfer -= $transfer;

            return [round($cash, 2), round($card, 2), round($transfer, 2)];
        }

        if ($paymentMethod === 'tarjeta') {
            return [0.0, $sliceTotal, 0.0];
        }

        if ($paymentMethod === 'transferencia') {
            return [0.0, 0.0, $sliceTotal];
        }

        return [$sliceTotal, 0.0, 0.0];
    }

    /**
     * Consultar Venta (GET /api/v1/ventas/{id})
     * Obtiene el detalle de una venta específica.
     * Argumento: id_venta (entero)
     * Responsable: Cristian A. Perez
     */
    public function show($id)
    {
        $sale = Sale::with(['product', 'user'])->find($id);

        if (!$sale) {
            return response()->json([
                'success' => false,
                'message' => "La venta con ID {$id} no fue encontrada.",
            ], 404);
        }

        // Obtener datos del cliente si existe
        $clientInfo = null;
        if ($sale->client_id) {
            $crmClient = Client::find($sale->client_id);
            if ($crmClient) {
                $clientInfo = [
                    'id'       => $crmClient->id,
                    'nombre'   => $crmClient->nombre,
                    'empresa'  => $crmClient->empresa,
                    'telefono' => $crmClient->telefono,
                ];
            }
        }

        return response()->json([
            'success' => true,
            'data'    => [
                'id_venta'       => $sale->id,
                'folio'          => $sale->receipt_id,
                'total'          => (float) $sale->total_price,
                'cantidad'       => $sale->quantity,
                'metodo_pago'    => $sale->payment_method,
                'fecha'          => $sale->created_at->format('Y-m-d H:i:s'),
                'cliente'        => $clientInfo,
                'producto'       => $sale->product ? [
                    'id'     => $sale->product->id,
                    'nombre' => $sale->product->name,
                    'sku'    => $sale->product->sku,
                ] : null,
                'atendido_por'   => $sale->user ? $sale->user->name : 'N/A',
            ],
        ], 200);
    }

    /**
     * Listar Ventas (GET /api/v1/ventas)
     * Obtiene el historial paginado de ventas.
     * Argumento: fecha_inicio, fecha_fin
     * Responsable: Daniels J. Altamirano
     */
    public function index(Request $request)
    {
        $query = Sale::with(['product', 'user'])->orderBy('created_at', 'desc');

        if ($request->filled('fecha_inicio')) {
            $query->whereDate('created_at', '>=', $request->fecha_inicio);
        }

        if ($request->filled('fecha_fin')) {
            $query->whereDate('created_at', '<=', $request->fecha_fin);
        }

        $perPage = (int) $request->input('per_page', 15);
        $ventas = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data'    => $ventas->items(),
            'meta'    => [
                'total_registros' => $ventas->total(),
                'pagina_actual'   => $ventas->currentPage(),
                'por_pagina'      => $ventas->perPage(),
                'total_paginas'   => $ventas->lastPage(),
                'filtros'         => [
                    'fecha_inicio' => $request->fecha_inicio,
                    'fecha_fin'    => $request->fecha_fin,
                ],
            ],
        ], 200);
    }
}
