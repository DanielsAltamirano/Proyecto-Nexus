<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Category;

class CatalogController extends Controller
{
    /**
     * Listar Categorías (GET /api/v1/catalogos/categorias)
     * Retorna el catálogo de categorías ordenado alfabéticamente por nombre.
     */
    public function categories()
    {
        $categories = Category::orderBy('name', 'asc')
            ->get(['id', 'name', 'description'])
            ->map(function (Category $category) {
                return [
                    'id'          => $category->id,
                    'name'        => $category->name,
                    'description' => $category->description,
                ];
            })
            ->values();

        return response()->json([
            'success' => true,
            'data'    => $categories,
        ], 200);
    }

    /**
     * Listar Sucursales (GET /api/v1/catalogos/sucursales)
     * Retorna el catálogo de sucursales activas ordenado alfabéticamente por nombre.
     */
    public function branches()
    {
        $branches = Branch::orderBy('name', 'asc')
            ->get(['id', 'name', 'address', 'phone', 'is_warehouse'])
            ->map(function (Branch $branch) {
                return [
                    'id'           => $branch->id,
                    'name'         => $branch->name,
                    'address'      => $branch->address,
                    'phone'        => $branch->phone,
                    'is_warehouse' => (bool) $branch->is_warehouse,
                ];
            })
            ->values();

        return response()->json([
            'success' => true,
            'data'    => $branches,
        ], 200);
    }
}
