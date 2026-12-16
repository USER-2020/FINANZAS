import { FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Switch } from '@/Components/ui/switch';
import InputError from '@/Components/InputError';

export type FinancePreferences = {
    email_before_due: boolean;
    email_on_due: boolean;
    weekly_email: boolean;
    budget_alerts: boolean;
    timezone: string;
    hour: string;
};

const preferences = [
    ['email_before_due', 'Correo tres días antes de un vencimiento'],
    ['email_on_due', 'Correo el día del vencimiento'],
    ['weekly_email', 'Resumen por correo los lunes'],
    ['budget_alerts', 'Avisos de presupuesto en la campana'],
] as const;

export default function FinancePreferencesForm({ initial }: { initial: FinancePreferences }) {
    const form = useForm(initial);
    const timezones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];

    function submit(event: FormEvent) {
        event.preventDefault();
        form.patch(route('profile.finance-preferences.update'), { preserveScroll: true });
    }

    return (
        <form onSubmit={submit} className="space-y-4">
            {preferences.map(([key, label]) => (
                <div key={key}>
                    <label className="flex items-center justify-between gap-4 text-sm" htmlFor={key}>
                        {label}
                        <Switch id={key} checked={form.data[key]} onCheckedChange={(checked) => form.setData(key, checked)} />
                    </label>
                    <InputError message={form.errors[key]} />
                </div>
            ))}
            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label className="mb-1 block text-sm" htmlFor="finance-timezone">Zona horaria</label>
                    <Input id="finance-timezone" list="finance-timezones" value={form.data.timezone} required onChange={(event) => form.setData('timezone', event.target.value)} />
                    <datalist id="finance-timezones">
                        {timezones.map((zone) => <option key={zone} value={zone} />)}
                    </datalist>
                    <InputError message={form.errors.timezone} />
                </div>
                <div>
                    <label className="mb-1 block text-sm" htmlFor="finance-hour">Hora del correo</label>
                    <Input id="finance-hour" type="time" value={form.data.hour} required onChange={(event) => form.setData('hour', event.target.value)} />
                    <InputError message={form.errors.hour} />
                </div>
            </div>
            <Button type="submit" disabled={form.processing}>Guardar preferencias</Button>
        </form>
    );
}
