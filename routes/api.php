<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Api\V1\UserController;
use App\Http\Controllers\Api\V1\ClientController;
use App\Http\Controllers\Api\V1\SaleController;
use App\Http\Controllers\Api\V1\FinanceController;
use App\Http\Controllers\Api\V1\ProviderController;
use App\Http\Controllers\Api\V1\InventoryController;

/*
|--------------------------------------------------------------------------
| Nexus ERP (TIMaster Solutions) - Web Services API v1
|--------------------------------------------------------------------------
|
| Responsables:
| - Daniels John Altamirano Ramírez
| - Juan Manuel Martínez Martínez
| - Gabriel Cázares Castañeda
| - Cristian Alexander Pérez Reyes
|
*/

Route::prefix('v1')->group(function () {

    // -------------------------------------------------------------
    // Rutas Públicas (Salud del API y Autenticación)
    // -------------------------------------------------------------
    Route::get('/health', function () {
        return response()->json([
            'success'   => true,
            'status'    => 'ok',
            'service'   => 'nexus-api',
            'database'  => config('database.default'),
            'timestamp' => now()->toIso8601String(),
        ], 200);
    });

    // Servicio 8: Iniciar Sesión (Daniels J. Altamirano)
    Route::post('/auth/login', [AuthController::class, 'login']);

    // -------------------------------------------------------------
    // Rutas Protegidas con Token JWT (jwt.auth)
    // -------------------------------------------------------------
    Route::middleware('jwt.auth')->group(function () {

        // Sesión actual
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        // Módulo de Catálogos (Categorías y Sucursales)
        Route::middleware('role:admin|superadmin|Personal de Mostrador|compras|Doctor')->group(function () {
            Route::get('/catalogos/categorias', [CatalogController::class, 'categories']);
            Route::get('/catalogos/sucursales', [CatalogController::class, 'branches']);
        });

        // Módulo CRM - Clientes
        Route::middleware('role:admin|superadmin|Personal de Mostrador|compras|Doctor')->group(function () {
            Route::get('/clientes', [ClientController::class, 'index']);
            Route::get('/clientes/{id}', [ClientController::class, 'show']);
            // Servicio 1: Registrar Cliente (Daniels J. Altamirano)
            Route::post('/clientes', [ClientController::class, 'store']);
            // Servicio 2: Actualizar Cliente (Juan M. Martinez)
            Route::put('/clientes/{id}', [ClientController::class, 'update']);
        });

        // Módulo de Ventas / POS
        Route::middleware('role:admin|superadmin|Personal de Mostrador|compras|Doctor')->group(function () {
            // Servicio 5: Listar Ventas (Daniels J. Altamirano)
            Route::get('/ventas', [SaleController::class, 'index']);
            // Servicio 4: Consultar Venta (Cristian A. Perez)
            Route::get('/ventas/{id}', [SaleController::class, 'show']);
            // Servicio 3: Registrar Venta (Gabriel Cazares)
            Route::post('/ventas', [SaleController::class, 'store']);
        });

        // Módulo de Inventario
        Route::middleware('role:admin|superadmin|Personal de Mostrador|compras|Doctor')->group(function () {
            Route::get('/inventario/productos', [InventoryController::class, 'index']);
            // Servicio 13: Consultar Producto (Juan M. Martinez)
            Route::get('/inventario/productos/{id}', [InventoryController::class, 'show']);
        });

        Route::middleware('role:admin|superadmin|compras')->group(function () {
            // Servicio 12: Agregar Producto (Daniels J. Altamirano)
            Route::post('/inventario/productos', [InventoryController::class, 'store']);
            // Servicio 14: Actualizar Stock (Gabriel Cazares)
            Route::patch('/inventario/productos/{id}/stock', [InventoryController::class, 'updateStock']);
        });

        // Servicio 15: Eliminar Producto [Borrado lógico] (Cristian A. Perez)
        // El controlador retorna 403 descriptivo si no es admin/superadmin
        Route::delete('/inventario/productos/{id}', [InventoryController::class, 'destroy']);

        // Módulo de Proveedores
        Route::get('/proveedores', [ProviderController::class, 'index'])
            ->middleware('role:admin|superadmin|Personal de Mostrador|compras');
        Route::post('/proveedores', [ProviderController::class, 'store'])
            ->middleware('role:admin|superadmin|compras');

        // Módulo de Finanzas (Solo Admin y Superadmin)
        Route::middleware('role:admin|superadmin')->group(function () {
            Route::get('/finanzas/gastos', [FinanceController::class, 'indexExpenses']);
            // Servicio 6: Registrar Gasto (Juan M. Martinez)
            Route::post('/finanzas/gastos', [FinanceController::class, 'storeExpense']);
            // Servicio 7: Reporte Financiero (Gabriel Cazares)
            Route::get('/finanzas/reporte', [FinanceController::class, 'report']);
        });

        // Módulo de Usuarios (Solo Admin y Superadmin)
        Route::middleware('role:admin|superadmin')->group(function () {
            Route::get('/usuarios', [UserController::class, 'index']);
            // Servicio 9: Registrar Usuario (Juan M. Martinez)
            Route::post('/usuarios', [UserController::class, 'store']);
        });
    });
});
