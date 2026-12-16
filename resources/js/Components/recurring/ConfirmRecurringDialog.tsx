import { FormEvent, useRef } from 'react';
import { useForm } from '@inertiajs/react';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/Components/ui/select';
import InputError from '@/Components/InputError';
import { formatCOP, formatDate } from '@/lib/format';

export type RecurringPayment = {
    id: number;
    concept: string;
    type: string;
    amount: string;
    next_date: string;
    status: string;
};

type ExistingMovement = {
    id: number;
    concept: string;
    type: string;
    amount: string;
    movement_date: string;
};

export default function ConfirmRecurringDialog({ payment, today, recentMovements, onClose }: {
    payment: RecurringPayment;
    today: string;
    recentMovements: ExistingMovement[];
    onClose: () => void;
}) {
    const title = useRef<HTMLHeadingElement>(null);
    const form = useForm({
        due_date: payment.next_date.slice(0, 10),
        amount: payment.amount,
        movement_date: today,
        movement_id: '',
    });
    const candidates = recentMovements.filter((item) => item.type === payment.type && item.movement_date.slice(0, 10) <= today);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(route('recurring-transactions.confirm', payment.id), { preserveScroll: true, onSuccess: onClose });
    }

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent onOpenAutoFocus={(event) => {
                event.preventDefault();
                title.current?.focus();
            }}>
                <DialogHeader>
                    <DialogTitle ref={title} tabIndex={-1}>Confirmar {payment.type === 'Gasto' ? 'pago' : 'ingreso'}</DialogTitle>
                    <DialogDescription>{payment.concept} · {formatDate(form.data.due_date)}</DialogDescription>
                </DialogHeader>
                <DialogBody className="space-y-4">
                    <form id="confirm-recurring" onSubmit={submit} className="space-y-4">
                        {candidates.length > 0 && (
                            <div className="space-y-1">
                                <label className="text-sm" htmlFor="existing-recurring-movement">Movimiento</label>
                                <Select value={form.data.movement_id || 'new'} onValueChange={(value) => form.setData('movement_id', value === 'new' ? '' : value)}>
                                    <SelectTrigger id="existing-recurring-movement" className="[&>span]:truncate">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="new">Registrar un movimiento nuevo</SelectItem>
                                        {candidates.map((item) => (
                                            <SelectItem key={item.id} value={String(item.id)}>
                                                {item.concept} · {formatDate(item.movement_date)} · {formatCOP(item.amount)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.movement_id} />
                            </div>
                        )}
                        {!form.data.movement_id && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1">
                                    <label className="text-sm" htmlFor="recurring-amount">Valor</label>
                                    <Input id="recurring-amount" type="number" inputMode="decimal" min="0" step="0.01" required value={form.data.amount} onChange={(event) => form.setData('amount', event.target.value)} />
                                    <InputError message={form.errors.amount} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-sm" htmlFor="recurring-date">Fecha del movimiento</label>
                                    <Input id="recurring-date" type="date" max={today} required value={form.data.movement_date} onChange={(event) => form.setData('movement_date', event.target.value)} />
                                    <InputError message={form.errors.movement_date} />
                                </div>
                            </div>
                        )}
                        <InputError message={form.errors.due_date} />
                    </form>
                </DialogBody>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
                    <Button type="submit" form="confirm-recurring" disabled={form.processing}>Confirmar</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
