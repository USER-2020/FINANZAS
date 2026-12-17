import { useState } from 'react';
import { usePage } from '@inertiajs/react';
import ConfirmRecurringDialog, { type RecurringPayment } from '@/Components/recurring/ConfirmRecurringDialog';
import { Button } from '@/Components/ui/button';
import ResourceIndex, { ResourceColumn, ResourceField, ResourceRow } from './ResourceIndex';
import { PageProps } from '@/types';

type Props = PageProps<{ recurringTransactions: RecurringPayment[]; categories: ResourceRow[]; canConfirm: boolean; recentMovements: React.ComponentProps<typeof ConfirmRecurringDialog>['recentMovements']; today: string }>;

export default function RecurringTransactions({ auth, recurringTransactions, categories, canConfirm, recentMovements, today }: Props) {
    const url = usePage().url;
    const query = new URLSearchParams(url.split('?')[1]);
    const requested = recurringTransactions.find((item) => String(item.id) === query.get('payment')
        && item.next_date.slice(0, 10) === query.get('due') && item.status === 'Activo');
    const [selected, setSelected] = useState<RecurringPayment | null>(null);
    const [dismissed, setDismissed] = useState<string | null>(null);
    const payment = selected ?? (canConfirm && dismissed !== url ? requested : undefined);

    const fields: ResourceField[] = [
        { name: 'concept', label: 'Concepto', required: true },
        { name: 'type', label: 'Tipo', type: 'select', required: true, defaultValue: 'Gasto', options: ['Ingreso', 'Gasto'].map((value) => ({ label: value, value })) },
        { name: 'amount', label: 'Valor', type: 'number', required: true },
        { name: 'frequency', label: 'Frecuencia', type: 'select', required: true, defaultValue: 'Mensual', options: ['Semanal', 'Quincenal', 'Mensual', 'Anual'].map((value) => ({ label: value, value })) },
        { name: 'next_date', label: 'Próxima fecha', type: 'date', required: true },
        { name: 'category_id', label: 'Categoría', type: 'select', required: new URLSearchParams(window.location.search).get('onboarding') === '1', options: categories.map((item) => ({ label: item.name, value: String(item.id) })) },
        { name: 'account', label: 'Cuenta o medio de pago' },
        { name: 'status', label: 'Estado', type: 'select', required: true, defaultValue: 'Activo', options: ['Activo', 'Pausado'].map((value) => ({ label: value, value })) },
        { name: 'notes', label: 'Notas', type: 'textarea' },
    ];
    const columns: ResourceColumn[] = [
        { key: 'concept', header: 'Movimiento' },
        { key: 'type', header: 'Tipo' },
        { key: 'amount', header: 'Valor', type: 'money' },
        { key: 'frequency', header: 'Frecuencia' },
        { key: 'next_date', header: 'Próxima fecha', type: 'date' },
        { key: 'status', header: 'Estado', type: 'status' },
        ...(canConfirm ? [{
            key: 'confirm',
            header: 'Vencimiento',
            render: (row: ResourceRow) => row.status === 'Activo' && (
                <Button size="sm" variant="outline" onClick={() => setSelected(recurringTransactions.find((item) => item.id === row.id) ?? null)}>
                    {row.type === 'Gasto' ? 'Confirmar pago' : 'Confirmar ingreso'}
                </Button>
            ),
        }] : []),
    ];
    return (
        <>
            <ResourceIndex
                auth={auth}
                title="Movimientos recurrentes"
                description="Ten presente arriendo, suscripciones, nómina y cualquier ingreso o gasto que se repita."
                items={recurringTransactions}
                fields={fields}
                columns={columns}
                storeUrl="/recurring-transactions"
                resourceUrl="/recurring-transactions"
                searchPlaceholder="Buscar recurrentes..."
                headerActions={query.has('payment') && !requested ? (
                    <p role="status" className="max-w-xs text-sm text-muted-foreground">Ese vencimiento ya se confirmó o cambió de fecha.</p>
                ) : undefined}
            />
            {payment && (
                <ConfirmRecurringDialog key={`${payment.id}:${payment.next_date}`} payment={payment} today={today} recentMovements={recentMovements} onClose={() => {
                    setSelected(null);
                    setDismissed(url);
                }} />
            )}
        </>
    );
}
