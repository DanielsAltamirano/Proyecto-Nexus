<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ApiV1CatalogsTest extends TestCase
{
    use RefreshDatabase;

    protected Branch $defaultBranch;

    protected function setUp(): void
    {
        parent::setUp();

        Role::firstOrCreate(['name' => 'admin']);
        Role::firstOrCreate(['name' => 'superadmin']);
        Role::firstOrCreate(['name' => 'Personal de Mostrador']);
        Role::firstOrCreate(['name' => 'compras']);
        Role::firstOrCreate(['name' => 'Doctor']);
        Role::firstOrCreate(['name' => 'cliente']);

        $this->defaultBranch = Branch::create([
            'name'         => 'Sucursal Centro',
            'address'      => 'Av. Madero 100',
            'phone'        => '4431002000',
            'is_warehouse' => false,
        ]);
    }

    protected function createUserAndLogin(string $role, string $email): string
    {
        $user = User::create([
            'name'      => ucfirst($role),
            'email'     => $email,
            'password'  => Hash::make('secret123'),
            'branch_id' => $this->defaultBranch->id,
        ]);
        $user->assignRole($role);

        $response = $this->postJson('/api/v1/auth/login', [
            'email'    => $email,
            'password' => 'secret123',
        ]);

        $response->assertStatus(200)->assertJsonPath('success', true);

        return (string) $response->json('token');
    }

    public function test_catalog_endpoints_require_jwt_authentication(): void
    {
        $this->getJson('/api/v1/catalogos/categorias')->assertStatus(401);
        $this->getJson('/api/v1/catalogos/sucursales')->assertStatus(401);
    }

    public function test_catalog_endpoints_deny_unauthorized_role(): void
    {
        $token = $this->createUserAndLogin('cliente', 'cliente@nexus.test');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/catalogos/categorias')
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/catalogos/sucursales')
            ->assertStatus(403);
    }

    public function test_categories_endpoint_returns_ordered_categories_with_valid_jwt(): void
    {
        Category::create(['name' => 'Vitaminas', 'description' => 'Suplementos']);
        Category::create(['name' => 'Analgésicos', 'description' => 'Control del dolor']);
        Category::create(['name' => 'Dermocosmética', 'description' => null]);

        $token = $this->createUserAndLogin('Personal de Mostrador', 'mostrador@nexus.test');

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/catalogos/categorias');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.name', 'Analgésicos')
            ->assertJsonPath('data.0.description', 'Control del dolor')
            ->assertJsonPath('data.1.name', 'Dermocosmética')
            ->assertJsonPath('data.1.description', null)
            ->assertJsonPath('data.2.name', 'Vitaminas');
    }

    public function test_branches_endpoint_returns_ordered_active_branches_with_valid_jwt(): void
    {
        Branch::create([
            'name'         => 'Bodega Norte',
            'address'      => 'Periférico 500',
            'phone'        => '4432223344',
            'is_warehouse' => true,
        ]);
        Branch::create([
            'name'         => 'Almacén Sur',
            'address'      => 'Calzada Sur 20',
            'phone'        => '4435556677',
            'is_warehouse' => true,
        ]);
        $deletedBranch = Branch::create([
            'name'         => 'Sucursal Cerrada',
            'is_warehouse' => false,
        ]);
        $deletedBranch->delete();

        $token = $this->createUserAndLogin('compras', 'compras@nexus.test');

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/catalogos/sucursales');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.name', 'Almacén Sur')
            ->assertJsonPath('data.0.is_warehouse', true)
            ->assertJsonPath('data.1.name', 'Bodega Norte')
            ->assertJsonPath('data.2.name', 'Sucursal Centro')
            ->assertJsonPath('data.2.is_warehouse', false);
    }
}
