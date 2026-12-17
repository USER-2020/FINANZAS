<?php

use App\Models\BlogArticle;
use App\Models\Client;
use App\Models\Department;
use App\Models\FinancialMovement;
use App\Models\InventoryItem;
use App\Models\PersonalBudget;
use App\Models\PersonalCategory;
use App\Models\Purchase;
use App\Models\RecurringTransaction;
use App\Models\Report;
use App\Models\SavingsGoal;
use App\Models\TourCompletion;
use App\Models\User;
use App\Services\PersonalFinance\FinancePreferences;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

if (! $app->environment('testing') || config('database.default') !== 'sqlite'
    || config('database.connections.sqlite.database') !== getenv('DOCUMENTATION_DB')
    || basename(getenv('DOCUMENTATION_DB')) !== 'documentation.sqlite') {
    throw new RuntimeException('La demostración requiere una base SQLite temporal.');
}

$kernel = $app->make(Kernel::class);
if ($kernel->call('migrate', ['--seed' => true, '--force' => true]) !== 0) {
    throw new RuntimeException($kernel->output());
}

$admin = User::where('email', 'admin@finanzas.test')->firstOrFail();
$super = User::where('email', 'superadmin@finanzas.test')->firstOrFail();
$admin->update(['name' => 'Admin de demostración']);
$super->update(['name' => 'Super admin de demostración']);
$accountant = User::where('email', 'contador@finanzas.test')->firstOrFail();
$accountant->update(['name' => 'Contabilidad demo']);
$client = Client::findOrFail($admin->client_id);
$client->update(['name' => 'Cliente de demostración']);
Client::create(['name' => 'Comercio de ejemplo', 'slug' => 'comercio-demo', 'status' => 'Activo']);
$owner = ['user_id' => $admin->id, 'client_id' => $client->id];
$localToday = CarbonImmutable::today(FinancePreferences::for($admin)['timezone']);
$categoryId = DB::table('personal_categories')->where('user_id', $admin->id)->where('name', 'Alimentación')->value('id');

Department::create([...$owner, 'name' => 'Operaciones demo', 'code' => 'DEMO', 'monthly_budget' => 900000, 'status' => 'Activo']);
FinancialMovement::create([...$owner, 'concept' => 'Mercado de ejemplo', 'category_id' => $categoryId, 'type' => 'Gasto', 'amount' => 185000, 'status' => 'Pagado', 'movement_date' => today()]);
FinancialMovement::create([...$owner, 'concept' => 'Ingreso de ejemplo', 'type' => 'Ingreso', 'amount' => 2450000, 'status' => 'Pagado', 'movement_date' => today()]);
PersonalBudget::create([...$owner, 'category_id' => $categoryId, 'name' => 'Mercado del mes', 'amount' => 200000, 'period' => 'Mensual', 'start_date' => today()->startOfMonth(), 'status' => 'Activo']);
SavingsGoal::create([...$owner, 'name' => 'Fondo de emergencia', 'target_amount' => 1000000, 'current_amount' => 350000, 'status' => 'Activa']);
RecurringTransaction::create([...$owner, 'concept' => 'Internet de ejemplo', 'type' => 'Gasto', 'amount' => 89000, 'frequency' => 'Mensual', 'next_date' => $localToday, 'status' => 'Activo']);
RecurringTransaction::create([...$owner, 'concept' => 'Ingreso quincenal de ejemplo', 'type' => 'Ingreso', 'amount' => 1250000, 'frequency' => 'Quincenal', 'next_date' => $localToday, 'status' => 'Activo']);
Report::create([...$owner, 'title' => 'Cierre de ejemplo', 'type' => 'Financiero', 'status' => 'Pendiente']);
Purchase::create([...$owner, 'item' => 'Material de oficina', 'quantity' => 4, 'unit_price' => 35000, 'total_amount' => 140000, 'requested_at' => today(), 'status' => 'Pendiente']);
InventoryItem::create([...$owner, 'name' => 'Archivador de ejemplo', 'sku' => 'DEMO-001', 'quantity' => 18, 'unit_cost' => 15000, 'status' => 'Disponible']);

BlogArticle::create([
    'author_id' => $super->id,
    'title' => 'Organiza tus gastos quincenales',
    'slug' => 'gastos-quincenales-demo',
    'excerpt' => 'Prepara tu próxima quincena con un calendario de ingresos y gastos.',
    'content' => "Anota las fechas de tus próximos ingresos y gastos fijos.\n\nRevisa cada movimiento cuando ocurra y ajusta el plan con el importe real.",
    'status' => 'published',
    'published_at' => now()->subDay(),
]);

$onboarding = User::factory()->create(['email' => 'guia@finanzas.test', 'name' => 'Cuenta de demostración', 'client_id' => $client->id, 'status' => 'Activo']);
$onboarding->assignRole('admin');
$recurringDemo = User::factory()->create(['email' => 'guia-recurrente@finanzas.test', 'name' => 'Cuenta de demostración', 'client_id' => $client->id, 'status' => 'Activo']);
$recurringDemo->assignRole('admin');
$recurringOwner = ['client_id' => $client->id, 'user_id' => $recurringDemo->id];
$housing = PersonalCategory::create([...$recurringOwner, 'name' => 'Vivienda', 'type' => 'Gasto', 'color' => '#34d399', 'status' => 'Activo']);
$home = Department::create([...$recurringOwner, 'name' => 'Hogar', 'code' => 'DEMO-HOGAR', 'monthly_budget' => 1000000, 'status' => 'Activo']);
FinancialMovement::create([...$recurringOwner, 'concept' => 'Arriendo', 'department_id' => $home->id, 'category_id' => $housing->id, 'type' => 'Gasto', 'amount' => 500000, 'status' => 'Pagado', 'movement_date' => today()]);
PersonalBudget::create([...$recurringOwner, 'category_id' => $housing->id, 'name' => 'Vivienda mensual', 'amount' => 800000, 'period' => 'Mensual', 'start_date' => today()->startOfMonth(), 'status' => 'Activo']);
SavingsGoal::create([...$recurringOwner, 'name' => 'Fondo de emergencia', 'target_amount' => 1000000, 'current_amount' => 0, 'status' => 'Activa']);

foreach ([$admin, $super] as $user) {
    foreach (array_column(App\Support\Navigation::forUser($user), 'key') as $key) {
        TourCompletion::create(['user_id' => $user->id, 'tour_key' => $key, 'version' => getenv('DOCUMENTATION_TOUR_VERSION'), 'completed_at' => now()]);
    }
}

if ($kernel->call('finance:reminders') !== 0) {
    throw new RuntimeException($kernel->output());
}
