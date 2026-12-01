<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use App\Models\User;
use App\Services\JwtService;

class AuthController extends Controller
{
    protected JwtService $jwtService;

    public function __construct(JwtService $jwtService)
    {
        $this->jwtService = $jwtService;
    }

    /**
     * Iniciar Sesión (POST /api/v1/auth/login)
     * Autentica un usuario y genera token JWT.
     * Argumento: JSON { "email": "admin@nexuserp.com", "password": "123" }
     * Responsable: Daniels J. Altamirano
     */
    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Credenciales incorrectas.',
            ], 401);
        }

        $user->loadMissing('branch', 'roles');
        $token = $this->jwtService->generateToken($user);

        return response()->json([
            'success'     => true,
            'message'     => 'Autenticación exitosa.',
            'token'       => $token,
            'token_type'  => 'Bearer',
            'expires_in'  => 86400,
            'user'        => $this->formatUser($user),
        ], 200);
    }

    /**
     * Perfil autenticado (GET /api/v1/auth/me)
     */
    public function me(Request $request)
    {
        /** @var User $user */
        $user = $request->user();
        $user->loadMissing('branch', 'roles');

        return response()->json([
            'success' => true,
            'user'    => $this->formatUser($user),
        ], 200);
    }

    /**
     * Cerrar Sesión (POST /api/v1/auth/logout)
     */
    public function logout(Request $request)
    {
        return response()->json([
            'success' => true,
            'message' => 'Sesión cerrada correctamente.',
        ], 200);
    }

    protected function formatUser(User $user): array
    {
        return [
            'id'          => $user->id,
            'name'        => $user->name,
            'email'       => $user->email,
            'phone'       => $user->phone,
            'branch_id'   => $user->branch_id,
            'branch_name' => optional($user->branch)->name,
            'roles'       => $user->getRoleNames()->values()->all(),
        ];
    }
}
