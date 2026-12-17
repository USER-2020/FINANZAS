<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\InteractsWithTenant;
use App\Models\FinancialMovement;
use App\Models\PersonalCategory;
use App\Services\PersonalFinance\FinancePreferences;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use App\Models\RecurringTransaction;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RecurringTransactionController extends Controller
{
    use InteractsWithTenant;

    public function index(Request $request): Response
    {
        $this->ensureOperationalAccess($request);
        $todayDate = CarbonImmutable::today(FinancePreferences::for($request->user())['timezone']);
        $today = $todayDate->toDateString();
        $canConfirm = FinancePreferences::canUse($request->user(), 'financial-movements');
        $recentMovements = $canConfirm
            ? $request->user()->financialMovements()->where('client_id', $this->currentClientId($request))
                ->whereIn('status', ['Aprobado', 'Pagado'])->whereDate('movement_date', '<=', $today)
                ->whereNotIn('id', DB::table('recurring_confirmations')->whereNotNull('financial_movement_id')->select('financial_movement_id'))
                ->latest('movement_date')->latest('id')->limit(50)->get(['id', 'concept', 'type', 'amount', 'movement_date'])
            : [];

        return Inertia::render('Crud/RecurringTransactions', [
            'canConfirm' => $canConfirm,
            'recentMovements' => $recentMovements,
            'today' => $today,
            'recurringTransactions' => $this->scopeToAuthenticatedUser($this->scopeToCurrentClient(RecurringTransaction::query()->with('category:id,name')->latest(), $request), $request)->get(),
            'categories' => $this->scopeToAuthenticatedUser($this->scopeToCurrentClient(PersonalCategory::query()->orderBy('name'), $request), $request)->get(['id', 'name']),
        ]);
    }

    public function store(Request $request)
    {
        $this->ensureOperationalAccess($request);
        RecurringTransaction::create([...$this->validated($request), 'client_id' => $this->currentClientId($request), 'user_id' => $request->user()->id]);
        return back()->with('success', 'Movimiento recurrente creado.');
    }

    public function update(Request $request, RecurringTransaction $recurringTransaction)
    {
        $this->ensureOperationalAccess($request);
        $this->ensureSameClient($recurringTransaction, $request);
        $this->ensureOwnedByAuthenticatedUser($recurringTransaction, $request);
        $data = $this->validated($request);
        DB::transaction(function () use ($request, $recurringTransaction, $data) {
            $recurring = RecurringTransaction::query()->forOwner($request->user())->lockForUpdate()->findOrFail($recurringTransaction->id);
            $recurring->fill($data);
            if ($recurring->isDirty('next_date') && DB::table('recurring_confirmations')
                ->where('recurring_transaction_id', $recurring->id)->where('due_date', $recurring->next_date->toDateString())->exists()) {
                throw ValidationException::withMessages(['next_date' => 'Ese vencimiento ya se confirmó. Selecciona otra fecha.']);
            }
            if ($recurring->isDirty(['next_date', 'frequency'])) {
                $recurring->anchor_date = $recurring->next_date;
            }
            $recurring->save();
        });
        return back()->with('success', 'Movimiento recurrente actualizado.');
    }

    public function destroy(RecurringTransaction $recurringTransaction)
    {
        $request = request();
        $this->ensureOperationalAccess($request);
        $this->ensureSameClient($recurringTransaction, $request);
        $this->ensureOwnedByAuthenticatedUser($recurringTransaction, $request);
        $recurringTransaction->delete();
        return back()->with('success', 'Movimiento recurrente eliminado.');
    }

    public function confirm(Request $request, RecurringTransaction $recurringTransaction)
    {
        $this->ensureOperationalAccess($request);
        $this->ensureSameClient($recurringTransaction, $request);
        $this->ensureOwnedByAuthenticatedUser($recurringTransaction, $request);
        abort_unless(FinancePreferences::canUse($request->user(), 'financial-movements'), 403);

        $todayDate = CarbonImmutable::today(FinancePreferences::for($request->user())['timezone']);
        $today = $todayDate->toDateString();
        $data = $request->validate([
            'due_date' => ['required', 'date_format:Y-m-d'],
            'movement_id' => ['nullable', 'integer'],
            'amount' => ['required_without:movement_id', 'nullable', 'numeric', 'min:0', 'max:9999999999999.99'],
            'movement_date' => ['required_without:movement_id', 'nullable', 'date_format:Y-m-d', 'before_or_equal:'.$today],
        ]);

        $dueDate = CarbonImmutable::createFromFormat('!Y-m-d', $data['due_date'], $todayDate->getTimezone());
        if ($dueDate->format('Y-m') !== $todayDate->format('Y-m') || $dueDate->isAfter($todayDate)) {
            throw ValidationException::withMessages([
                'due_date' => 'Solo puedes confirmar vencimientos del mes actual que ya hayan llegado.',
            ]);
        }

        DB::transaction(function () use ($request, $recurringTransaction, $data, $today) {
            $recurring = RecurringTransaction::query()->forOwner($request->user())->lockForUpdate()->findOrFail($recurringTransaction->id);
            $due = $data['due_date'];
            $confirmations = DB::table('recurring_confirmations');
            if ((clone $confirmations)->where('recurring_transaction_id', $recurring->id)->where('due_date', $due)->exists()) {
                return;
            }

            if ($recurring->status !== 'Activo' || $recurring->next_date->toDateString() !== $due) {
                throw ValidationException::withMessages(['due_date' => 'El vencimiento cambió. Vuelve a abrirlo para revisar la fecha.']);
            }

            if (! empty($data['movement_id'])) {
                $movement = $request->user()->financialMovements()
                    ->where('client_id', $recurring->client_id)->where('type', $recurring->type)
                    ->whereDate('movement_date', '<=', $today)->whereIn('status', ['Aprobado', 'Pagado'])
                    ->lockForUpdate()->find($data['movement_id']);

                if (! $movement || (clone $confirmations)->where('financial_movement_id', $movement->id)->exists()) {
                    throw ValidationException::withMessages(['movement_id' => 'El movimiento seleccionado ya no está disponible para este vencimiento.']);
                }
            } else {
                $movement = FinancialMovement::create([
                    'client_id' => $recurring->client_id,
                    'user_id' => $recurring->user_id,
                    'category_id' => $recurring->category_id,
                    'concept' => $recurring->concept,
                    'type' => $recurring->type,
                    'amount' => $data['amount'],
                    'movement_date' => $data['movement_date'],
                    'status' => $recurring->type === 'Gasto' ? 'Pagado' : 'Aprobado',
                    'account' => $recurring->account,
                    'description' => $recurring->notes,
                ]);
            }

            $confirmations->insert([
                'recurring_transaction_id' => $recurring->id,
                'due_date' => $due,
                'financial_movement_id' => $movement->id,
                'created_at' => now(),
            ]);

            $recurring->anchor_date ??= $recurring->next_date;
            $recurring->next_date = $recurring->nextOccurrence();
            $recurring->save();
        });

        return redirect()->route('recurring-transactions.index')->with('success', 'Vencimiento confirmado. Actualizamos la próxima fecha.');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'category_id' => [
                'nullable',
                Rule::exists('personal_categories', 'id')->where(fn ($query) => $query->where('client_id', $this->currentClientId($request))->where('user_id', $request->user()->id)),
            ],
            'concept' => ['required', 'string', 'max:160'],
            'type' => ['required', 'in:Ingreso,Gasto'],
            'amount' => ['required', 'numeric', 'min:0'],
            'frequency' => ['required', 'in:Semanal,Quincenal,Mensual,Anual'],
            'next_date' => ['required', 'date'],
            'account' => ['nullable', 'string', 'max:120'],
            'status' => ['required', 'in:Activo,Pausado'],
            'notes' => ['nullable', 'string'],
        ]);
    }
}
