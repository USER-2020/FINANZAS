<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\InteractsWithTenant;
use App\Models\Department;
use App\Models\User;
use Database\Seeders\DepartmentsSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DepartmentController extends Controller
{
    use InteractsWithTenant;

    public function index(Request $request): Response
    {
        $this->ensureOperationalAccess($request);

        $templateCodes = collect(DepartmentsSeeder::definitions())
            ->pluck('code')
            ->all();

        $templatesImported = $this->scopeToCurrentClient(Department::query(), $request)
            ->whereIn('code', $templateCodes)
            ->distinct('code')
            ->count('code') === count($templateCodes);

        return Inertia::render('Crud/Departments', [
            'departments' => $this->scopeToCurrentClient(Department::query()->latest(), $request)->get(),
            'users' => $this->scopeToCurrentClient(User::query()->where('status', 'Activo')->orderBy('name'), $request)->get(['id', 'name', 'email']),
            'canCreateDepartments' => $this->canCreateDepartments($request),
            'canDeleteDepartments' => $this->canDeleteDepartments($request),
            'templatesImported' => $templatesImported,
        ]);
    }

    public function store(Request $request)
    {
        $this->ensureOperationalAccess($request);
        abort_unless($this->canCreateDepartments($request) || $request->boolean('onboarding') || str_contains((string) $request->headers->get('referer'), 'onboarding=1'), 403);

        $data = $this->validated($request);

        Department::create([
            ...$data,
            'code' => Str::limit(Str::slug($data['name']), 80, '').'-'.Str::uuid(),
            'client_id' => $this->currentClientId($request),
            'user_id' => $request->user()->id,
        ]);

        return back()->with('success', 'Departamento creado.');
    }

    public function update(Request $request, Department $department)
    {
        $this->ensureOperationalAccess($request);
        $this->ensureSameClient($department, $request);
        abort_unless($this->canCreateDepartments($request), 403);

        $department->update($this->validated($request, $department));

        return back()->with('success', 'Departamento actualizado.');
    }

    public function destroy(Department $department)
    {
        $request = request();
        $this->ensureOperationalAccess($request);
        $this->ensureSameClient($department, $request);
        abort_unless($this->canDeleteDepartments($request), 403);

        $department->delete();

        return back()->with('success', 'Departamento eliminado.');
    }

    public function importTemplates(Request $request)
    {
        $this->ensureOperationalAccess($request);
        abort_unless($this->canCreateDepartments($request), 403);

        $created = 0;
        $clientId = $this->currentClientId($request);
        $userId = $request->user()->id;

        foreach (DepartmentsSeeder::definitions() as $template) {
            $department = Department::firstOrCreate(
                [
                    'client_id' => $clientId,
                    'code' => $template['code'],
                ],
                [
                    ...$template,
                    'user_id' => $userId,
                ],
            );

            if ($department->wasRecentlyCreated) {
                $created++;
            }
        }

        return back()->with(
            'success',
            $created > 0
                ? "Se cargaron {$created} departamentos base."
                : 'Los departamentos base ya estaban cargados.',
        );
    }

    private function validated(Request $request, ?Department $department = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'manager' => ['required', 'string', Rule::in(
                $this->scopeToCurrentClient(User::query()->where('status', 'Activo'), $request)->pluck('name')->all()
            )],
            'monthly_budget' => ['required', 'numeric', 'min:0'],
            'status' => ['required', 'string', 'max:50'],
            'notes' => ['nullable', 'string'],
        ]);
    }

    private function canCreateDepartments(Request $request): bool
    {
        return $request->user()->hasAnyRole(['admin', 'jefe_departamento']);
    }

    private function canDeleteDepartments(Request $request): bool
    {
        return $request->user()->hasRole('admin');
    }
}
