import { router, usePage } from '@inertiajs/react';
import { ArrowRight, BookOpen, Building2, Check, Landmark, PiggyBank, RefreshCw, Target, WalletCards } from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { FirstRecordStep, PageProps } from '@/types';

export const firstRecordDetails = {
    categories: {
        title: 'Crea tu primera categoría',
        description: 'Empieza con una categoría de gasto como «Mercado». Así podrás asociar cada gasto y entender mejor en qué usas tu dinero.',
        icon: BookOpen,
    },
    departments: {
        title: 'Crea tu primer departamento',
        description: 'Crea un área real de tu espacio, como «Hogar» o «Operación», para organizar el gasto y su presupuesto mensual.',
        icon: Landmark,
    },
    'financial-movements': {
        title: 'Registra tu primer gasto',
        description: 'Registra un gasto real e indica el valor, fecha y medio de pago. Puedes clasificarlo con una categoría y un departamento si ya los tienes.',
        icon: WalletCards,
    },
    budgets: {
        title: 'Define tu primer presupuesto',
        description: 'Por ejemplo, puedes asignar $400.000 al mercado de este mes. Escribe un nombre, define un límite y selecciona desde cuándo quieres medirlo.',
        icon: Target,
    },
    'savings-goals': {
        title: 'Crea tu primera meta de ahorro',
        description: 'Por ejemplo, para un fondo de emergencia de $1.000.000, define ese objetivo e indica cuánto llevas ahorrado. Puedes empezar en $0.',
        icon: PiggyBank,
    },
    'recurring-transactions': {
        title: 'Configura tu primer movimiento recurrente',
        description: 'Programa un gasto o ingreso fijo, como arriendo, suscripción o nómina, con su frecuencia y próxima fecha de vencimiento.',
        icon: RefreshCw,
    },
    clients: {
        title: 'Crea tu primer cliente',
        description: 'Escribe el nombre de la organización y los datos de su administrador inicial. Por ejemplo, un comercio puede usar el correo de su responsable operativo. Al guardar se envía el correo de bienvenida al administrador.',
        icon: Building2,
    },
} satisfies Record<FirstRecordStep, { title: string; description: string; icon: typeof Target }>;

export function openFirstRecord(step: FirstRecordStep) {
    const params = new URLSearchParams({ create: '1', onboarding: '1' });
    if (step === 'financial-movements') params.set('type', 'Gasto');
    router.visit(`/${step}?${params}`, { replace: true });
}

export function FirstRecordsDialog() {
    const { firstRecords = [] } = usePage<PageProps>().props;
    const first = firstRecords[0];
    if (!first) return null;

    const allSteps: FirstRecordStep[] = first === 'clients'
        ? ['clients']
        : ['financial-movements', 'budgets', 'savings-goals', 'recurring-transactions'];
    const completedCount = allSteps.filter(step => !firstRecords.includes(step)).length;
    const progress = Math.round((completedCount / allSteps.length) * 100);

    return (
        <Dialog open onOpenChange={() => {}}>
            <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle className="pr-8 text-2xl">Bienvenido a Finanzas OS</DialogTitle>
                        <DialogDescription>Completa estos pasos con datos reales de tu espacio. Hasta terminarlos, el resto de la plataforma permanecerá bloqueado.</DialogDescription>
                </DialogHeader>
                <DialogBody>
                    {first !== 'clients' && (
                        <div className="mb-5 rounded-xl border border-cyan-300/15 bg-cyan-300/[0.05] px-4 py-3 text-sm text-slate-300">
                            <p className="font-medium text-cyan-200">Puedes organizar mejor tus registros</p>
                            <p className="mt-1 leading-relaxed">Las categorías describen el tipo de gasto, como Mercado o Arriendo; los departamentos indican el área, como Hogar o Trabajo. Puedes crearlos desde sus módulos cuando quieras, pero no bloquean esta guía inicial.</p>
                        </div>
                    )}
                    <div className="mb-5 space-y-2">
                        <div className="flex items-center justify-between text-xs text-white/55">
                            <span>Progreso del onboarding</span>
                            <span>{completedCount} de {allSteps.length} completados</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-cyan-400 transition-all" style={{ width: `${progress}%` }} />
                        </div>
                    </div>
                    <ol className="space-y-2 px-0.5">
                        {allSteps.map(step => {
                            const { icon: Icon, title } = firstRecordDetails[step];
                            const completed = !firstRecords.includes(step);
                            return (
                                <li key={step} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${completed ? 'border-emerald-300/20 bg-emerald-300/[0.07] text-white/60' : 'border-white/10 bg-white/[0.03] text-white'}`}>
                                    {completed ? <Check className="h-4 w-4 shrink-0 text-emerald-300" /> : <Icon className="h-4 w-4 shrink-0 text-emerald-300" />}
                                    <span className="flex-1">{title}</span>
                                    {completed && <span className="text-xs text-emerald-300">Completado</span>}
                                </li>
                            );
                        })}
                    </ol>
                </DialogBody>
                <DialogFooter>
                    <Button type="button" onClick={() => openFirstRecord(first)}>Empezar guía <ArrowRight className="h-4 w-4" /></Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
