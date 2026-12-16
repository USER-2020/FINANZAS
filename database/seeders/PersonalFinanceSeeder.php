<?php

namespace Database\Seeders;

use App\Models\PersonalCategory;
use App\Models\Department;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class PersonalFinanceSeeder extends Seeder
{
    /**
     * Catálogo inicial para una persona natural. Los departamentos describen
     * el contexto del gasto y las categorías el detalle de la operación.
     */
    public static function departments(): array
    {
        return [
            ['name' => 'Hogar', 'notes' => 'Vivienda y gastos de la casa.'],
            ['name' => 'Transporte', 'notes' => 'Movilidad diaria y vehículo.'],
            ['name' => 'Personal', 'notes' => 'Salud, educación, ocio y compras personales.'],
            ['name' => 'Finanzas', 'notes' => 'Deudas, comisiones, ahorro e inversiones.'],
            ['name' => 'Trabajo', 'notes' => 'Gastos relacionados con la actividad laboral.'],
            ['name' => 'Ingresos', 'notes' => 'Origen de los ingresos y entradas de dinero.'],
        ];
    }

    public static function categories(): array
    {
        return [
            ['name' => 'Arriendo', 'type' => 'Gasto', 'color' => '#38bdf8'],
            ['name' => 'Mercado', 'type' => 'Gasto', 'color' => '#34d399'],
            ['name' => 'Servicios públicos', 'type' => 'Gasto', 'color' => '#22d3ee'],
            ['name' => 'Internet y telefonía', 'type' => 'Gasto', 'color' => '#60a5fa'],
            ['name' => 'Aseo y mantenimiento', 'type' => 'Gasto', 'color' => '#2dd4bf'],
            ['name' => 'Transporte público', 'type' => 'Gasto', 'color' => '#a78bfa'],
            ['name' => 'Gasolina', 'type' => 'Gasto', 'color' => '#818cf8'],
            ['name' => 'Parqueadero y peajes', 'type' => 'Gasto', 'color' => '#c084fc'],
            ['name' => 'Salud', 'type' => 'Gasto', 'color' => '#fb7185'],
            ['name' => 'Educación', 'type' => 'Gasto', 'color' => '#f472b6'],
            ['name' => 'Restaurantes', 'type' => 'Gasto', 'color' => '#fbbf24'],
            ['name' => 'Entretenimiento', 'type' => 'Gasto', 'color' => '#f59e0b'],
            ['name' => 'Suscripciones', 'type' => 'Gasto', 'color' => '#fb923c'],
            ['name' => 'Compras personales', 'type' => 'Gasto', 'color' => '#f97316'],
            ['name' => 'Tarjeta de crédito', 'type' => 'Gasto', 'color' => '#e879f9'],
            ['name' => 'Préstamos y cuotas', 'type' => 'Gasto', 'color' => '#f43f5e'],
            ['name' => 'Comisiones bancarias', 'type' => 'Gasto', 'color' => '#94a3b8'],
            ['name' => 'Ahorro', 'type' => 'Gasto', 'color' => '#14b8a6'],
            ['name' => 'Inversiones', 'type' => 'Gasto', 'color' => '#0ea5e9'],
            ['name' => 'Salario', 'type' => 'Ingreso', 'color' => '#10b981'],
            ['name' => 'Honorarios', 'type' => 'Ingreso', 'color' => '#06b6d4'],
            ['name' => 'Bonificaciones', 'type' => 'Ingreso', 'color' => '#0d9488'],
            ['name' => 'Ingresos extra', 'type' => 'Ingreso', 'color' => '#3b82f6'],
            ['name' => 'Rendimientos', 'type' => 'Ingreso', 'color' => '#8b5cf6'],
            ['name' => 'Otros ingresos', 'type' => 'Ingreso', 'color' => '#60a5fa'],
        ];
    }

    public function run(): void
    {
        $usersByClient = User::query()
            ->whereNotNull('client_id')
            ->where('status', 'Activo')
            ->orderBy('id')
            ->get()
            ->groupBy('client_id');

        foreach ($usersByClient as $clientId => $users) {
            $owner = $users->first();

            foreach (self::departments() as $department) {
                Department::firstOrCreate(
                    ['client_id' => $clientId, 'name' => $department['name']],
                    [
                        'code' => Str::slug($department['name']).'-'.Str::uuid(),
                        'user_id' => $owner->id,
                        'manager' => $owner->name,
                        'monthly_budget' => 0,
                        'status' => 'Activo',
                        'notes' => $department['notes'],
                    ],
                );
            }

            foreach ($users as $user) {
                foreach (self::categories() as $category) {
                PersonalCategory::firstOrCreate(
                    ['client_id' => $user->client_id, 'user_id' => $user->id, 'name' => $category['name']],
                    [...$category, 'status' => 'Activo'],
                );
                }
            }
        }
    }
}
