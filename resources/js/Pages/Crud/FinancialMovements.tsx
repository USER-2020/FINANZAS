import { useMemo, useState } from 'react';
import { format, endOfMonth, endOfWeek, endOfYear, isWithinInterval, parseISO, startOfMonth, startOfWeek, startOfYear } from 'date-fns';
import ResourceIndex, { ResourceColumn, ResourceField, ResourceRow } from './ResourceIndex';
import { DataTableFilters } from '@/Components/data-table/DataTableFilters';
import { DateTimePicker } from '@/Components/shared/DateTimePicker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/Components/ui/select';
import { PageProps } from '@/types';
import { InvoiceScanner } from '@/Components/invoices/InvoiceScanner';

type Props = PageProps<{
    movements: ResourceRow[];
    departments: ResourceRow[];
    categories: ResourceRow[];
    paymentMethods: ResourceRow[];
}>;

const statuses = ['Pendiente', 'Aprobado', 'Pagado', 'Rechazado', 'Cancelado'];
const periodOptions = [
    { label: 'Todas', value: 'all' },
    { label: 'Semanal', value: 'weekly' },
    { label: 'Mensual', value: 'monthly' },
    { label: 'Anual', value: 'yearly' },
    { label: 'Rango de fechas', value: 'custom' },
] as const;

type PeriodFilter = (typeof periodOptions)[number]['value'];

export default function FinancialMovements({ auth, movements, departments, categories, paymentMethods }: Props) {
    const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const query = new URLSearchParams(window.location.search);
    const openScannerFromMenu = query.get('scan') === '1';
    const quickExpense = query.get('create') === '1' && query.get('type') === 'Gasto';
    const today = format(new Date(), 'yyyy-MM-dd');

    const departmentOptions = departments.map((department) => ({ label: department.name, value: String(department.id) }));
    const categoryOptions = categories.map((category) => ({ label: category.name, value: String(category.id) }));
    const paymentMethodOptions = paymentMethods.map((paymentMethod) => ({ label: paymentMethod.name, value: paymentMethod.code }));

    const fields: ResourceField[] = [
        { name: 'concept', label: 'Concepto', required: true },
        { name: 'category_id', label: 'Categoría', type: 'select', required: new URLSearchParams(window.location.search).get('onboarding') === '1', options: categoryOptions },
        { name: 'department_id', label: 'Departamento', type: 'select', required: new URLSearchParams(window.location.search).get('onboarding') === '1', options: departmentOptions },
        { name: 'type', label: 'Tipo', type: 'select', required: true, defaultValue: quickExpense ? 'Gasto' : 'Ingreso', options: ['Ingreso', 'Gasto'].map((value) => ({ label: value, value })) },
        { name: 'amount', label: 'Valor', type: 'number', required: true },
        { name: 'movement_date', label: 'Fecha', type: 'date', required: true, defaultValue: quickExpense ? today : undefined },
        { name: 'status', label: 'Estado', type: 'select', required: true, defaultValue: quickExpense ? 'Pagado' : undefined, options: statuses.map((value) => ({ label: value, value })) },
        { name: 'payment_method', label: 'Medio de pago', type: 'select', options: paymentMethodOptions },
        { name: 'account', label: 'Cuenta o billetera' },
        { name: 'image', label: 'Imagen', type: 'file', accept: 'image/*', previewKey: 'image_url' },
        { name: 'description', label: 'Descripción', type: 'textarea' },
    ];

    const columns: ResourceColumn[] = [
        { key: 'image_url', header: 'Imagen', type: 'image' },
        { key: 'concept', header: 'Movimiento' },
        { key: 'department.name', header: 'Departamento' },
        { key: 'category.name', header: 'Categoría' },
        { key: 'type', header: 'Tipo' },
        { key: 'amount', header: 'Valor', type: 'money' },
        { key: 'status', header: 'Estado', type: 'status' },
        { key: 'movement_date', header: 'Fecha', type: 'date' },
    ];

    const filteredMovements = useMemo(() => {
        if (periodFilter === 'all') {
            return movements;
        }

        const now = new Date();
        const intervals = {
            weekly: { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) },
            monthly: { start: startOfMonth(now), end: endOfMonth(now) },
            yearly: { start: startOfYear(now), end: endOfYear(now) },
        } as const;

        return movements.filter((movement) => {
            if (!movement.movement_date) {
                return false;
            }

            const movementDate = parseISO(String(movement.movement_date));

            if (periodFilter === 'custom') {
                const from = dateFrom ? parseISO(dateFrom) : null;
                const to = dateTo ? parseISO(dateTo) : null;

                if (from && movementDate < from) {
                    return false;
                }

                if (to && movementDate > to) {
                    return false;
                }

                return true;
            }

            return isWithinInterval(movementDate, intervals[periodFilter]);
        });
    }, [movements, periodFilter, dateFrom, dateTo]);

    const tableToolbar = (
        <DataTableFilters>
            <div className="space-y-2">
                <span className="text-xs font-medium uppercase tracking-normal text-muted-foreground">Período</span>
                <Select value={periodFilter} onValueChange={(value) => setPeriodFilter(value as PeriodFilter)}>
                    <SelectTrigger>
                        <SelectValue placeholder="Seleccionar período" />
                    </SelectTrigger>
                    <SelectContent>
                        {periodOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                                {option.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="space-y-2">
                <span className="text-xs font-medium uppercase tracking-normal text-muted-foreground">Desde</span>
                <DateTimePicker value={dateFrom} disabled={periodFilter !== 'custom'} onChange={setDateFrom} placeholder="dd/mm/aaaa" />
            </div>

            <div className="space-y-2">
                <span className="text-xs font-medium uppercase tracking-normal text-muted-foreground">Hasta</span>
                <DateTimePicker value={dateTo} disabled={periodFilter !== 'custom'} onChange={setDateTo} placeholder="dd/mm/aaaa" />
            </div>

            <div className="flex items-end">
                <button
                    type="button"
                    className="h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 text-sm text-white/85 transition hover:bg-white/10"
                    onClick={() => {
                        setPeriodFilter('all');
                        setDateFrom('');
                        setDateTo('');
                    }}
                >
                    Limpiar filtros
                </button>
            </div>
        </DataTableFilters>
    );

    return (
        <ResourceIndex
            auth={auth}
            title="Finanzas"
            description="Registra ingresos, gastos, estados y medios de pago."
            items={filteredMovements}
            fields={fields}
            columns={columns}
            storeUrl="/financial-movements"
            resourceUrl="/financial-movements"
            searchPlaceholder="Buscar movimientos..."
            repeatValues={(row) => ({
                concept: row.concept,
                category_id: row.category_id ? String(row.category_id) : '',
                department_id: row.department_id ? String(row.department_id) : '',
                type: row.type,
                amount: String(row.amount),
                movement_date: today,
                status: row.type === 'Gasto' ? 'Pagado' : 'Aprobado',
                payment_method: paymentMethods.some((method) => method.code === row.payment_method) ? row.payment_method : '',
                account: row.account ?? '',
                description: row.description ?? '',
            })}
            headerActions={<InvoiceScanner categories={categories} initialOpen={openScannerFromMenu} />}
            tableToolbar={tableToolbar}
        />
    );
}
