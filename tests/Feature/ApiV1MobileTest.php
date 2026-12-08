<?php

namespace Tests\Feature;

use App\Models\AuditOutbox;
use App\Models\Batch;
use App\Models\Branch;
use App\Models\Category;
use App\Models\Client;
use App\Models\Product;
use App\Models\Provider;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ApiV1MobileTest extends TestCase
{
    use RefreshDatabase;

    protected Branch $branch;
    protected Category $category;
    protected Provider $provider;

    protected function setUp(): void
    {
        parent::setUp();

        Role::firstOrCreate(['name' => 'admin']);
        Role::firstOrCreate(['name' => 'Personal de Mostrador']);

        $this->branch = Branch::create(['name' => 'Sucursal Centro']);
        $this->category = Category::create(['name' => 'Analgésicos']);
        $this->provider = Provider::create(['name' => 'Farmacéutica Global']);
    }

    protected function createUserWithRole(string $role, string $email): User
    {
        $user = User::create([
            'name'      => ucfirst($role),
            'email'     => $email,
            'password'  => Hash::make('secret123'),
            'branch_id' => $this->branch->id,
        ]);
        $user->assignRole($role);

        return $user;
    }

    protected function loginAndGetToken(string $email): string
    {
        $response = $this->postJson('/api/v1/auth/login', [
            'email'    => $email,
            'password' => 'secret123',
        ]);

        $response->assertStatus(200)->assertJsonPath('success', true);

        return (string) $response->json('token');
    }

    public function test_health_endpoint_is_public_and_protected_routes_require_jwt(): void
    {
        $this->getJson('/api/v1/health')
            ->assertStatus(200)
            ->assertJsonPath('status', 'ok');

        $this->getJson('/api/v1/clientes')->assertStatus(401);
        $this->getJson('/api/v1/inventario/productos')->assertStatus(401);
        $this->postJson('/api/v1/ventas', ['total' => 100])->assertStatus(401);
    }

    public function test_login_and_me_return_user_and_roles(): void
    {
        $this->createUserWithRole('admin', 'admin@nexus.test');
        $token = $this->loginAndGetToken('admin@nexus.test');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'admin@nexus.test')
            ->assertJsonPath('user.branch_name', 'Sucursal Centro');
    }

    public function test_clients_crud_endpoints_work_with_jwt(): void
    {
        $this->createUserWithRole('Personal de Mostrador', 'cajero@nexus.test');
        $token = $this->loginAndGetToken('cajero@nexus.test');

        $created = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/clientes', [
                'nombre'   => 'María López',
                'empresa'  => 'Clínica Norte',
                'telefono' => '4431112233',
            ]);

        $created->assertStatus(201)->assertJsonPath('data.nombre', 'María López');
        $clientId = $created->json('data.id');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/clientes?search=María')
            ->assertStatus(200)
            ->assertJsonPath('meta.total_registros', 1);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->putJson("/api/v1/clientes/{$clientId}", ['telefono' => '4439998877'])
            ->assertStatus(200)
            ->assertJsonPath('data.telefono', '4439998877');
    }

    public function test_inventory_listing_and_rbac_soft_delete(): void
    {
        $this->createUserWithRole('Personal de Mostrador', 'cajero@nexus.test');
        $this->createUserWithRole('admin', 'admin@nexus.test');

        $product = Product::create([
            'sku'                   => 'MED-001',
            'name'                  => 'Paracetamol 500mg',
            'price'                 => 45.00,
            'category_id'           => $this->category->id,
            'provider_id'           => $this->provider->id,
            'is_controlled'         => false,
            'prescription_required' => false,
        ]);

        Batch::create([
            'product_id'      => $product->id,
            'branch_id'       => $this->branch->id,
            'batch_number'    => 'L-100',
            'stock'           => 10,
            'cost_price'      => 20,
            'selling_price'   => 45,
            'expiration_date' => now()->addMonths(6)->toDateString(),
        ]);

        $cajeroToken = $this->loginAndGetToken('cajero@nexus.test');
        $this->withHeader('Authorization', "Bearer {$cajeroToken}")
            ->getJson('/api/v1/inventario/productos?sku=MED-001')
            ->assertStatus(200)
            ->assertJsonPath('data.0.stock_total', 10);

        $this->withHeader('Authorization', "Bearer {$cajeroToken}")
            ->deleteJson("/api/v1/inventario/productos/{$product->id}")
            ->assertStatus(403);

        $adminToken = $this->loginAndGetToken('admin@nexus.test');
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->deleteJson("/api/v1/inventario/productos/{$product->id}")
            ->assertStatus(200);
    }

    public function test_pos_sale_validation_and_mysql_audit_without_mongodb(): void
    {
        $this->createUserWithRole('Personal de Mostrador', 'cajero@nexus.test');
        $token = $this->loginAndGetToken('cajero@nexus.test');

        $client = Client::create(['nombre' => 'Carlos Ruiz']);

        $zeroStockProduct = Product::create([
            'sku'           => 'ZERO-1',
            'name'          => 'Ibuprofeno Agotado',
            'price'         => 60.00,
            'category_id'   => $this->category->id,
            'provider_id'   => $this->provider->id,
            'is_controlled' => false,
        ]);

        $controlledProduct = Product::create([
            'sku'                   => 'CTRL-1',
            'name'                  => 'Clonazepam 2mg',
            'price'                 => 220.00,
            'category_id'           => $this->category->id,
            'provider_id'           => $this->provider->id,
            'is_controlled'         => true,
            'prescription_required' => true,
        ]);

        Batch::create([
            'product_id'      => $controlledProduct->id,
            'branch_id'       => $this->branch->id,
            'batch_number'    => 'L-CTRL-1',
            'stock'           => 5,
            'cost_price'      => 120,
            'selling_price'   => 220,
            'expiration_date' => now()->addMonths(8)->toDateString(),
        ]);

        // 1. Bloqueo por stock = 0
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/ventas', [
                'product_id' => $zeroStockProduct->id,
                'quantity'   => 1,
                'total'      => 60,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['stock']);

        // 2. Bloqueo por controlado sin cedula_medica
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/ventas', [
                'product_id' => $controlledProduct->id,
                'quantity'   => 1,
                'total'      => 220,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['cedula_medica']);

        // 3. Venta válida de medicamento controlado con cédula médica
        $saleResponse = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/ventas', [
                'product_id'     => $controlledProduct->id,
                'quantity'       => 2,
                'total'          => 440,
                'id_cliente'     => $client->id,
                'payment_method' => 'tarjeta',
                'cedula_medica'  => 'CED-998877',
            ]);

        $saleResponse->assertStatus(201)
            ->assertJsonPath('data.status', 'Surtida')
            ->assertJsonPath('data.status_flow', ['Solicitada', 'Validación', 'Surtida'])
            ->assertJsonPath('data.cedula_medica', 'CED-998877');

        $this->assertDatabaseHas('batches', [
            'product_id' => $controlledProduct->id,
            'stock'      => 3,
        ]);

        $this->assertDatabaseHas('audit_outboxes', [
            'sale_id' => $saleResponse->json('data.id_venta'),
            'status'  => 'recorded',
        ]);
        $this->assertEquals(1, AuditOutbox::count());
    }

    public function test_finance_and_users_are_restricted_to_admin(): void
    {
        $this->createUserWithRole('Personal de Mostrador', 'cajero@nexus.test');
        $this->createUserWithRole('admin', 'admin@nexus.test');

        $cajeroToken = $this->loginAndGetToken('cajero@nexus.test');
        $this->withHeader('Authorization', "Bearer {$cajeroToken}")
            ->getJson('/api/v1/finanzas/gastos')
            ->assertStatus(403);
        $this->withHeader('Authorization', "Bearer {$cajeroToken}")
            ->getJson('/api/v1/usuarios')
            ->assertStatus(403);

        $adminToken = $this->loginAndGetToken('admin@nexus.test');
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->postJson('/api/v1/finanzas/gastos', [
                'concepto' => 'Internet sucursal',
                'monto'    => 650,
            ])
            ->assertStatus(201);

        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->getJson('/api/v1/finanzas/gastos')
            ->assertStatus(200)
            ->assertJsonPath('meta.total_registros', 1);

        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->getJson('/api/v1/finanzas/reporte?mes=' . now()->month . '&anio=' . now()->year)
            ->assertStatus(200)
            ->assertJsonPath('resumen.total_egresos', 650);

        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->getJson('/api/v1/usuarios')
            ->assertStatus(200)
            ->assertJsonPath('meta.total_registros', 2);
    }

    public function test_pos_multi_item_cart_fifo_and_mixed_payment(): void
    {
        $this->createUserWithRole('admin', 'admin@nexus.test');
        $token = $this->loginAndGetToken('admin@nexus.test');

        $otherBranch = Branch::create(['name' => 'Sucursal Norte']);

        $multiBatchProduct = Product::create([
            'sku'           => 'MULTI-1',
            'name'          => 'Amoxicilina 500mg',
            'price'         => 100.00,
            'category_id'   => $this->category->id,
            'provider_id'   => $this->provider->id,
            'is_controlled' => false,
        ]);

        // Dos lotes en Sucursal Centro (FIFO debe consumir primero el de 2 meses)
        $batch1 = Batch::create([
            'product_id'      => $multiBatchProduct->id,
            'branch_id'       => $this->branch->id,
            'batch_number'    => 'L-FIFO-1',
            'stock'           => 3,
            'cost_price'      => 50,
            'selling_price'   => 100,
            'expiration_date' => now()->addMonths(2)->toDateString(),
        ]);

        $batch2 = Batch::create([
            'product_id'      => $multiBatchProduct->id,
            'branch_id'       => $this->branch->id,
            'batch_number'    => 'L-FIFO-2',
            'stock'           => 4,
            'cost_price'      => 50,
            'selling_price'   => 100,
            'expiration_date' => now()->addMonths(10)->toDateString(),
        ]);

        // Stock en otra sucursal que NO debe mezclarse al filtrar por $this->branch->id
        Batch::create([
            'product_id'      => $multiBatchProduct->id,
            'branch_id'       => $otherBranch->id,
            'batch_number'    => 'L-NORTE-1',
            'stock'           => 20,
            'cost_price'      => 50,
            'selling_price'   => 100,
            'expiration_date' => now()->addMonths(10)->toDateString(),
        ]);

        $controlledProduct = Product::create([
            'sku'                   => 'CTRL-CART',
            'name'                  => 'Diazepam 10mg',
            'price'                 => 250.00,
            'category_id'           => $this->category->id,
            'provider_id'           => $this->provider->id,
            'is_controlled'         => true,
            'prescription_required' => true,
        ]);

        Batch::create([
            'product_id'      => $controlledProduct->id,
            'branch_id'       => $this->branch->id,
            'batch_number'    => 'L-DZP-1',
            'stock'           => 5,
            'cost_price'      => 120,
            'selling_price'   => 250,
            'expiration_date' => now()->addMonths(6)->toDateString(),
        ]);

        // Verificar filtro branch_id en Inventario (3 + 4 = 7 en Centro, sin contar los 20 de Norte)
        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson("/api/v1/inventario/productos?sku=MULTI-1&branch_id={$this->branch->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.0.stock_total', 7);

        // Total = 5 * 100 + 1 * 250 = 750. Pago mixto: 300 tarjeta, 200 transferencia, 250 efectivo (paga con 300 -> cambio 50)
        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/ventas', [
                'branch_id'      => $this->branch->id,
                'payment_method' => 'mixto',
                'mixed_card'     => 300,
                'mixed_transfer' => 200,
                'mixed_cash'     => 250,
                'amount_paid'    => 300,
                'change_amount'  => 50,
                'cedula_medica'  => 'CED-776655',
                'cart'           => [
                    ['id' => $multiBatchProduct->id, 'quantity' => 5],
                    ['id' => $controlledProduct->id, 'quantity' => 1],
                ],
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.total', 750)
            ->assertJsonPath('data.amount_paid', 300)
            ->assertJsonPath('data.change_amount', 50)
            ->assertJsonPath('data.items_count', 2)
            ->assertJsonPath('data.status', 'Surtida')
            ->assertJsonPath('data.status_flow', ['Solicitada', 'Validación', 'Surtida'])
            ->assertJsonPath('data.cedula_medica', 'CED-776655');

        $this->assertEquals(0, $batch1->fresh()->stock);
        $this->assertEquals(2, $batch2->fresh()->stock);
        $this->assertDatabaseHas('batches', [
            'product_id' => $controlledProduct->id,
            'stock'      => 4,
        ]);
        $this->assertEquals(3, AuditOutbox::where('status', 'recorded')->count());
    }
}
