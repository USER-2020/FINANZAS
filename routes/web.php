<?php

use App\Models\Department;
use App\Models\Client;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\AdminModuleAccessController;
use App\Http\Controllers\DocumentationController;
use App\Http\Controllers\FinancialMovementController;
use App\Http\Controllers\InventoryItemController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PurchaseController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SitemapController;
use App\Http\Controllers\SuperAdminVideoController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\PersonalCategoryController;
use App\Http\Controllers\PersonalBudgetController;
use App\Http\Controllers\SavingsGoalController;
use App\Http\Controllers\RecurringTransactionController;
use App\Http\Controllers\DriverTourController;
use App\Http\Controllers\InvoiceScanController;
use App\Http\Controllers\BlogController;
use App\Models\FinancialMovement;
use App\Models\InventoryItem;
use App\Models\Purchase;
use App\Models\User;
use App\Models\PersonalBudget;
use App\Models\PersonalCategory;
use App\Models\SavingsGoal;
use App\Models\RecurringTransaction;
use App\Models\TourCompletion;
use App\Services\PersonalFinance\DuePayments;
use App\Support\FirstRecords;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| contains the "web" middleware group. Now create something great!
|
*/

Route::get('/', function () {
    if (Auth::check()) {
        return redirect()->route('dashboard');
    }

    return Inertia::render('Auth/Login', [
        'canResetPassword' => Route::has('password.request'),
        'status' => session('status'),
    ]);
});

Route::get('/sitemap.xml', [SitemapController::class, 'index'])->name('sitemap');
Route::get('/videos/share/{video}', [SuperAdminVideoController::class, 'showPublic'])->name('videos.share.show');

Route::get('/dashboard', function (Request $request) {
    $user = Auth::user();

    if ($user->hasRole('super_admin')) {
        return Inertia::render('Dashboard', [
            'isSuperAdmin' => true,
            'superAdminMetrics' => [
                'clients' => Client::query()->count(),
                'users' => User::query()->count(),
                'tenantUsers' => User::query()->whereNotNull('client_id')->count(),
                'superAdmins' => User::role('super_admin')->count(),
            ],
        ]);
    }

    $allowedPeriods = ['all', 'weekly', 'monthly', 'yearly', 'custom'];
    $period = in_array($request->string('period')->value(), $allowedPeriods, true)
        ? $request->string('period')->value()
        : 'monthly';

    $dateFrom = $request->string('from')->value();
    $dateTo = $request->string('to')->value();

    $rangeStart = null;
    $rangeEnd = null;
    $periodLabel = 'Mensual';

    try {
        if ($period === 'weekly') {
            $rangeStart = now()->startOfWeek(Carbon::MONDAY);
            $rangeEnd = now()->endOfWeek(Carbon::SUNDAY);
            $periodLabel = 'Semanal';
        } elseif ($period === 'monthly') {
            $rangeStart = now()->startOfMonth();
            $rangeEnd = now()->endOfMonth();
            $periodLabel = 'Mensual';
        } elseif ($period === 'yearly') {
            $rangeStart = now()->startOfYear();
            $rangeEnd = now()->endOfYear();
            $periodLabel = 'Anual';
        } elseif ($period === 'custom') {
            $rangeStart = $dateFrom ? Carbon::parse($dateFrom)->startOfDay() : null;
            $rangeEnd = $dateTo ? Carbon::parse($dateTo)->endOfDay() : null;
            $periodLabel = 'Rango personalizado';
        } else {
            $periodLabel = 'Todas';
        }
    } catch (\Throwable) {
        $period = 'monthly';
        $rangeStart = now()->startOfMonth();
        $rangeEnd = now()->endOfMonth();
        $dateFrom = '';
        $dateTo = '';
        $periodLabel = 'Mensual';
    }

    $applyDateRange = function ($query, string $column) use ($rangeStart, $rangeEnd) {
        if ($rangeStart) {
            $query->where($column, '>=', $rangeStart->toDateString());
        }

        if ($rangeEnd) {
            $query->where($column, '<=', $rangeEnd->toDateString());
        }

        return $query;
    };

    $clientId = $user->client_id;
    $userId = $user->id;
    $movementsQuery = FinancialMovement::query()
        ->where('client_id', $clientId)
        ->where('user_id', $userId);

    $periodIncome = (float) $applyDateRange(
        (clone $movementsQuery)->where('type', 'Ingreso'),
        'movement_date',
    )->sum('amount');

    $previousPeriodIncome = 0;

    if ($rangeStart && $rangeEnd) {
        $periodDays = $rangeStart->diffInDays($rangeEnd) + 1;
        $previousRangeStart = $rangeStart->copy()->subDays($periodDays);
        $previousRangeEnd = $rangeStart->copy()->subDay();

        $previousPeriodIncome = (float) (clone $movementsQuery)
            ->where('type', 'Ingreso')
            ->whereBetween('movement_date', [$previousRangeStart->toDateString(), $previousRangeEnd->toDateString()])
            ->sum('amount');
    }

    $periodExpenses = (float) $applyDateRange(
        (clone $movementsQuery)->where('type', 'Gasto'),
        'movement_date',
    )->sum('amount');

    $pendingPurchases = $applyDateRange(
        Purchase::query()->where('client_id', $clientId)->where('user_id', $userId)->where('status', 'Pendiente'),
        'requested_at',
    );
    $pendingPurchasesAmount = (float) (clone $pendingPurchases)->sum('total_amount');
    $pendingPurchasesCount = (clone $pendingPurchases)->count();
    $lowInventoryCount = InventoryItem::query()
        ->where('client_id', $clientId)
        ->where('user_id', $userId)
        ->whereColumn('quantity', '<=', 'minimum_stock')
        ->count();
    $activeBudgets = PersonalBudget::query()
        ->where('client_id', $clientId)
        ->where('user_id', $userId)
        ->where('status', 'Activo')
        ->whereDate('start_date', '<=', now()->toDateString())
        ->where(function ($query) {
            $query->whereNull('end_date')->orWhereDate('end_date', '>=', now()->toDateString());
        });
    $totalBudget = (float) (clone $activeBudgets)->sum('amount');
    $budgetCategoryIds = (clone $activeBudgets)->whereNotNull('category_id')->pluck('category_id');
    $budgetSpent = (float) $applyDateRange(
        (clone $movementsQuery)->where('type', 'Gasto')->when($budgetCategoryIds->isNotEmpty(), fn ($query) => $query->whereIn('category_id', $budgetCategoryIds)),
        'movement_date',
    )->sum('amount');
    $goalStats = SavingsGoal::query()
        ->where('client_id', $clientId)
        ->where('user_id', $userId)
        ->whereIn('status', ['Activa', 'Completada'])
        ->selectRaw('COALESCE(SUM(current_amount), 0) as current_amount, COALESCE(SUM(target_amount), 0) as target_amount')
        ->first();
    $recurringCount = RecurringTransaction::query()->where('client_id', $clientId)->where('user_id', $userId)->where('status', 'Activo')->count();

    if ($period === 'all') {
        $chartStart = now()->startOfMonth()->subMonths(5);
        $chartEnd = now()->endOfMonth();
        $chartBucket = 'month';
    } elseif ($period === 'yearly') {
        $chartStart = now()->startOfYear();
        $chartEnd = now()->endOfYear();
        $chartBucket = 'month';
    } elseif ($period === 'weekly') {
        $chartStart = now()->startOfWeek(Carbon::MONDAY);
        $chartEnd = now()->endOfWeek(Carbon::SUNDAY);
        $chartBucket = 'day';
    } elseif ($period === 'custom') {
        $chartStart = $rangeStart?->copy() ?? now()->startOfMonth();
        $chartEnd = $rangeEnd?->copy() ?? now()->endOfMonth();
        $chartBucket = $chartStart->diffInDays($chartEnd) > 62 ? 'month' : 'day';
    } else {
        $chartStart = now()->startOfMonth();
        $chartEnd = now()->endOfMonth();
        $chartBucket = 'day';
    }

    $chartMovements = FinancialMovement::query()
        ->where('client_id', $clientId)
        ->where('user_id', $userId)
        ->whereBetween('movement_date', [$chartStart->toDateString(), $chartEnd->toDateString()])
        ->get(['type', 'amount', 'movement_date']);

    $groupedChartMovements = $chartMovements->groupBy(function (FinancialMovement $movement) use ($chartBucket) {
        return $chartBucket === 'month'
            ? $movement->movement_date->format('Y-m')
            : $movement->movement_date->format('Y-m-d');
    });

    $cashFlow = collect();
    $cursor = $chartBucket === 'month' ? $chartStart->copy()->startOfMonth() : $chartStart->copy()->startOfDay();

    while ($cursor <= $chartEnd) {
        $key = $chartBucket === 'month' ? $cursor->format('Y-m') : $cursor->format('Y-m-d');
        $rows = $groupedChartMovements->get($key, collect());

        $cashFlow->push([
            'month' => $chartBucket === 'month'
                ? $cursor->copy()->locale('es')->isoFormat('MMM')
                : $cursor->copy()->locale('es')->isoFormat('DD MMM'),
            'ingresos' => (float) $rows->where('type', 'Ingreso')->sum('amount'),
            'gastos' => (float) $rows->where('type', 'Gasto')->sum('amount'),
        ]);

        $cursor = $chartBucket === 'month' ? $cursor->addMonth() : $cursor->addDay();
    }

    $sectors = PersonalCategory::query()
        ->where('personal_categories.client_id', $clientId)
        ->where('personal_categories.user_id', $userId)
        ->leftJoin('financial_movements', function ($join) use ($rangeStart, $rangeEnd) {
            $join->on('personal_categories.id', '=', 'financial_movements.category_id')
                ->whereColumn('financial_movements.client_id', 'personal_categories.client_id')
                ->where('financial_movements.user_id', Auth::id())
                ->where('financial_movements.type', 'Gasto');

            if ($rangeStart) {
                $join->where('financial_movements.movement_date', '>=', $rangeStart->toDateString());
            }

            if ($rangeEnd) {
                $join->where('financial_movements.movement_date', '<=', $rangeEnd->toDateString());
            }
        })
        ->select('personal_categories.name')
        ->selectRaw('COALESCE(SUM(financial_movements.amount), 0) as value')
        ->groupBy('personal_categories.id', 'personal_categories.name')
        ->havingRaw('value > 0')
        ->orderByDesc('value')
        ->limit(6)
        ->get();

    $latestMovements = FinancialMovement::query()
        ->where('client_id', $clientId)
        ->where('user_id', $userId)
        ->with(['department:id,name', 'category:id,name'])
        ->when($rangeStart, fn ($query) => $query->where('movement_date', '>=', $rangeStart->toDateString()))
        ->when($rangeEnd, fn ($query) => $query->where('movement_date', '<=', $rangeEnd->toDateString()))
        ->latest('movement_date')
        ->limit(8)
        ->get(['id', 'department_id', 'category_id', 'concept', 'amount', 'status', 'movement_date']);

    return Inertia::render('Dashboard', [
        'metrics' => [
            'monthlyIncome' => $periodIncome,
            'previousMonthlyIncome' => $previousPeriodIncome,
            'monthlyExpenses' => $periodExpenses,
            'pendingPurchasesAmount' => $pendingPurchasesAmount,
            'pendingPurchasesCount' => $pendingPurchasesCount,
            'netFlow' => $periodIncome - $periodExpenses,
            'totalBudget' => $totalBudget,
            'budgetSpent' => $budgetSpent,
            'goalsCurrent' => (float) ($goalStats->current_amount ?? 0),
            'goalsTarget' => (float) ($goalStats->target_amount ?? 0),
            'recurringCount' => $recurringCount,
            'lowInventoryCount' => $lowInventoryCount,
        ],
        'cashFlow' => $cashFlow,
        'sectors' => $sectors,
        'latestMovements' => $latestMovements,
        'duePayments' => DuePayments::dashboard($user),
        'filters' => [
            'period' => $period,
            'from' => $dateFrom,
            'to' => $dateTo,
            'label' => $periodLabel,
        ],
        'departments' => Department::query()
            ->where('client_id', $clientId)
            ->withSum([
                'financialMovements as spent' => fn ($query) => $query
                    ->where('client_id', $clientId)
                    ->where('user_id', $userId)
                    ->where('type', 'Gasto')
                    ->when($rangeStart, fn ($query) => $query->where('movement_date', '>=', $rangeStart->toDateString()))
                    ->when($rangeEnd, fn ($query) => $query->where('movement_date', '<=', $rangeEnd->toDateString())),
            ], 'amount')
            ->orderBy('name')
            ->get(['id', 'name', 'manager', 'monthly_budget', 'status']),
    ]);
})->middleware(['auth', 'active', 'menu', 'verified'])->name('dashboard');

Route::middleware(['auth', 'active', 'menu', 'onboarding'])->group(function () {
    Route::get('blog', [BlogController::class, 'index'])->name('blog');
    Route::get('blog/{article}', [BlogController::class, 'index'])->where('article', '[a-z0-9-]+')->name('blog.article');
    Route::post('blog/articles', [BlogController::class, 'store'])->name('blog.articles.store');
    Route::patch('blog/articles/{article}', [BlogController::class, 'update'])->name('blog.articles.update');
    Route::delete('blog/articles/{article}', [BlogController::class, 'destroy'])->name('blog.articles.destroy');
    Route::post('blog/articles/{article}/comments', [BlogController::class, 'comment'])->name('blog.articles.comments.store');
    Route::post('blog/articles/{article}/reactions', [BlogController::class, 'react'])->name('blog.articles.reactions.store');
    Route::get('documentacion/{guide?}', DocumentationController::class)->name('documentation');
    Route::post('first-records/close', function (Request $request) {
        abort_if(FirstRecords::pending($request->user()) !== [], 422, 'Completa los registros iniciales para desbloquear la plataforma.');

        TourCompletion::query()->upsert([[
            'user_id' => $request->user()->id,
            'tour_key' => FirstRecords::KEY,
            'version' => FirstRecords::VERSION,
            'completed_at' => now(),
        ]], ['user_id', 'tour_key', 'version'], ['completed_at']);

        return redirect()->route('dashboard')->with('firstRecordsClosed', true);
    })->name('first-records.close');
    Route::post('driver-tours/{tourKey}/complete', [DriverTourController::class, 'complete'])->name('driver-tours.complete');
    Route::post('api/invoices/scan', [InvoiceScanController::class, 'scan'])->middleware('throttle:6,1')->name('invoices.scan');
    Route::resource('clients', ClientController::class)->except(['create', 'show', 'edit']);
    Route::get('admin-videos', [SuperAdminVideoController::class, 'index'])->name('admin-videos.index');
    Route::get('module-access', [AdminModuleAccessController::class, 'index'])->name('module-access.index');
    Route::put('module-access/{user}', [AdminModuleAccessController::class, 'update'])->name('module-access.update');
    Route::post('departments/import-templates', [DepartmentController::class, 'importTemplates'])->name('departments.import-templates');
    Route::resource('departments', DepartmentController::class)->except(['create', 'show', 'edit']);
    Route::resource('financial-movements', FinancialMovementController::class)->except(['create', 'show', 'edit']);
    Route::get('financial-movements/{financialMovement}/image', [FinancialMovementController::class, 'image'])->name('financial-movements.image');
    Route::resource('categories', PersonalCategoryController::class)->parameters(['categories' => 'category'])->except(['create', 'show', 'edit']);
    Route::resource('budgets', PersonalBudgetController::class)->parameters(['budgets' => 'budget'])->except(['create', 'show', 'edit']);
    Route::resource('savings-goals', SavingsGoalController::class)->parameters(['savings-goals' => 'savingsGoal'])->except(['create', 'show', 'edit']);
    Route::post('recurring-transactions/{recurringTransaction}/confirm', [RecurringTransactionController::class, 'confirm'])->name('recurring-transactions.confirm');
    Route::resource('recurring-transactions', RecurringTransactionController::class)->parameters(['recurring-transactions' => 'recurringTransaction'])->except(['create', 'show', 'edit']);
    Route::resource('purchases', PurchaseController::class)->except(['create', 'show', 'edit']);
    Route::resource('inventory-items', InventoryItemController::class)->except(['create', 'show', 'edit']);
    Route::get('inventory-items/{inventoryItem}/image', [InventoryItemController::class, 'image'])->name('inventory-items.image');
    Route::resource('reports', ReportController::class)->except(['create', 'show', 'edit']);
    Route::get('cash-counter', fn () => Inertia::render('CashCounter'))->name('cash-counter');
    Route::resource('users', UserController::class)->except(['create', 'show', 'edit']);

    Route::patch('/notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'read'])->whereUuid('notification')->name('notifications.read');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile/finance-preferences', [ProfileController::class, 'updateFinancePreferences'])->name('profile.finance-preferences.update');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
