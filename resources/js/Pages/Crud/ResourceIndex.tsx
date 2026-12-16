import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { driver, type PopoverDOM } from 'driver.js';
import 'driver.js/dist/driver.css';
import { motion } from 'framer-motion';
import { type CellContext, type ColumnDef } from '@tanstack/react-table';
import { Copy, Edit, Image, Plus, Trash2 } from 'lucide-react';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import PhoneInput from 'react-phone-input-2';
import toast from 'react-hot-toast';
import { AppLayout } from '@/Components/layout/AppLayout';
import { firstRecordDetails, openFirstRecord } from '@/Components/guidance/FirstRecordsDialog';
import { DataTable } from '@/Components/data-table/DataTable';
import { MoneyDisplay } from '@/Components/shared/MoneyDisplay';
import { PageHeader } from '@/Components/shared/PageHeader';
import { StatusBadge } from '@/Components/shared/StatusBadge';
import { DateTimePicker } from '@/Components/shared/DateTimePicker';
import { Button } from '@/Components/ui/button';
import { Checkbox } from '@/Components/ui/checkbox';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/Components/ui/select';
import { Switch } from '@/Components/ui/switch';
import { Textarea } from '@/Components/ui/textarea';
import { Card, CardContent } from '@/Components/ui/card';
import { formatDate, formatNumericInput, formatDateTimeInput, parseNumericInput } from '@/lib/format';
import { PageProps } from '@/types';
import { firstRecordFields } from '@/lib/firstRecordFields';

export type FieldOption = {
    label: string;
    value: string;
};

export type ResourceField = {
    name: string;
    label: string;
    type?: 'text' | 'number' | 'date' | 'color' | 'textarea' | 'select' | 'multiselect' | 'switchlist' | 'file' | 'password' | 'phone';
    options?: FieldOption[];
    required?: boolean;
    requiredOnCreate?: boolean;
    accept?: string;
    previewKey?: string;
    hidden?: boolean;
    defaultValue?: any;
    initialValue?: (row: ResourceRow) => any;
    syncFrom?: string;
    syncTransform?: (value: string, currentValue?: string) => string;
};

export type ResourceColumn = {
    key: string;
    header: string;
    type?: 'money' | 'status' | 'date' | 'image';
    render?: (row: ResourceRow) => ReactNode;
};

export type ResourceRow = Record<string, any> & {
    id: number;
};

type ResourceIndexProps = PageProps<{
    title: string;
    description: string;
    items: ResourceRow[];
    fields: ResourceField[];
    columns: ResourceColumn[];
    storeUrl: string;
    resourceUrl: string;
    searchPlaceholder?: string;
    tableToolbar?: ReactNode;
    headerActions?: ReactNode;
    canCreate?: boolean;
    canDelete?: boolean;
    repeatValues?: (row: ResourceRow) => Record<string, unknown>;
}>;

function emptyData(fields: ResourceField[]) {
    return fields.reduce<Record<string, any>>((carry, field) => {
        if (field.defaultValue !== undefined) {
            carry[field.name] = field.defaultValue;
            return carry;
        }

        carry[field.name] = field.type === 'file' ? null : field.type === 'multiselect' ? [] : '';
        return carry;
    }, {});
}

function valueFor(row: ResourceRow, key: string) {
    return key.split('.').reduce<any>((value, part) => value?.[part], row);
}

function formValue(row: ResourceRow, field: ResourceField) {
    if (field.type === 'file') {
        return null;
    }

    if (field.initialValue) {
        return field.initialValue(row);
    }

    const value = row[field.name] ?? field.defaultValue ?? '';

    if (field.type === 'date' && typeof value === 'string') {
        return formatDateTimeInput(value);
    }

    if (field.type === 'number') {
        return parseNumericInput(value);
    }

    return value;
}

function validationToastMessage(formErrors: Record<string, string>, fields: ResourceField[]) {
    const [fieldName, message] = Object.entries(formErrors)[0] ?? [];

    if (!fieldName || !message) {
        return 'Revisa los campos marcados antes de guardar.';
    }

    const field = fields.find((item) => item.name === fieldName);

    return field ? `${field.label}: ${message}` : message;
}

function applyFieldDefaults(currentData: Record<string, any>, fields: ResourceField[]) {
    return fields.reduce<Record<string, any>>((carry, field) => {
        const value = carry[field.name];

        if ((value === '' || value === null || value === undefined) && field.defaultValue !== undefined) {
            carry[field.name] = field.defaultValue;
        }

        return carry;
    }, { ...currentData });
}

function syncedFieldValue(sourceValue: string, field: ResourceField, currentValue?: string) {
    return field.syncTransform ? field.syncTransform(sourceValue, currentValue) : sourceValue;
}

export default function ResourceIndex({
    auth,
    title,
    description,
    items,
    fields,
    columns,
    storeUrl,
    resourceUrl,
    searchPlaceholder = 'Buscar...',
    tableToolbar,
    headerActions,
    canCreate = true,
    canDelete = true,
    repeatValues,
}: ResourceIndexProps) {
    const { props: { firstRecords = [] }, url } = usePage<PageProps>();
    const params = new URLSearchParams(url.split('?')[1]);
    const stepIndex = params.get('onboarding') === '1' ? firstRecords.findIndex(step => resourceUrl === `/${step}`) : -1;
    const step = stepIndex >= 0 ? firstRecordDetails[firstRecords[stepIndex]] : null;
    const nextStep = step ? firstRecords[stepIndex + 1] : undefined;
    const [open, setOpen] = useState(false);
    const [leavingGuide, setLeavingGuide] = useState(false);
    const [editing, setEditing] = useState<ResourceRow | null>(null);
    const [filePreviewUrls, setFilePreviewUrls] = useState<Record<string, string>>({});
    const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
    const { data, setData, post, put, processing, errors, reset, clearErrors, transform } = useForm<Record<string, any>>(emptyData(fields));
    const hasFileFields = fields.some((field) => field.type === 'file');
    const formRef = useRef<HTMLFormElement>(null);
    const [guidedFieldIndex, setGuidedFieldIndex] = useState(0);
    const guidedForm = Boolean(open && step && !editing);
    const visibleFields = fields.filter((field) => !field.hidden);
    const guidedField = guidedForm ? visibleFields[guidedFieldIndex] : undefined;
    const guidedTarget = guidedForm ? guidedField?.name ?? 'save' : null;
    const isGuidedRequired = Boolean(guidedField?.required || guidedField?.requiredOnCreate);
    const canAdvance = !processing && (!isGuidedRequired || fieldHasValue(data[guidedField?.name ?? '']));
    const nextAllowed = useRef(canAdvance);
    const nextButton = useRef<PopoverDOM['nextButton'] | null>(null);

    function fieldHasValue(value: unknown) {
        if (typeof value === 'string') return value.trim() !== '';
        if (Array.isArray(value)) return value.length > 0;
        return value != null;
    }

    function advanceField() {
        setGuidedFieldIndex(Math.min(guidedFieldIndex + 1, visibleFields.length));
    }

    useEffect(() => {
        if (!guidedTarget) return;

        let cue: ReturnType<typeof driver> | undefined;
        let removeViewportListeners: (() => void) | undefined;
        const observer = new MutationObserver(attachCue);

        function attachCue() {
            const field = formRef.current?.querySelector<HTMLElement>(`[data-onboarding-field="${guidedTarget}"]`);
            if (!field) return;
            const target = field.querySelector<HTMLElement>('input:not([type="hidden"]):not([type="color"]), textarea, [role="combobox"], button') ?? field;
            observer.disconnect();

            const form = formRef.current;
            const previousFocus = document.activeElement;
            const isMobile = window.matchMedia('(max-width: 639px)').matches;
            const viewportHeight = () => window.visualViewport?.height ?? window.innerHeight;
            const popoverSide = () => {
                if (!isMobile) return 'right' as const;
                if (guidedTarget === 'save') return 'top' as const;

                const rect = target.getBoundingClientRect();
                const estimatedHeight = 190;
                const spaceAbove = rect.top;
                const spaceBelow = viewportHeight() - rect.bottom;

                // Keep the Driver.js card on the side with enough room. This
                // prevents it from covering the focused input while typing.
                if (spaceBelow >= estimatedHeight) return 'bottom' as const;
                if (spaceAbove >= estimatedHeight) return 'top' as const;
                return spaceAbove > spaceBelow ? 'top' as const : 'bottom' as const;
            };
            const description = guidedField
                ? firstRecordFields[firstRecords[stepIndex]][guidedField.name]
                : nextStep ? 'Guarda el registro para abrir el siguiente paso.' : 'Guarda el registro para finalizar la guía.';
            cue = driver({
                animate: false,
                allowClose: true,
                allowKeyboardControl: false,
                overlayClickBehavior: 'none',
                overlayOpacity: 0.12,
                stagePadding: 3,
                popoverClass: 'first-record-popover',
                prevBtnText: 'Anterior',
                nextBtnText: 'Siguiente campo',
                onPopoverRender: ({ wrapper, nextButton: button }) => {
                    // Keep the native Driver.js popover inside Radix's focus scope.
                    if (form) {
                        form.appendChild(wrapper);
                        if (typeof wrapper.showPopover === 'function') {
                            wrapper.setAttribute('popover', 'manual');
                            wrapper.showPopover();
                        }
                    }
                    wrapper.setAttribute('aria-live', 'polite');
                    button.disabled = !nextAllowed.current;
                    nextButton.current = button;
                },
            });
            target.scrollIntoView({ block: isMobile ? 'center' : 'nearest', inline: 'nearest' });
            cue.highlight({
                element: target,
                popover: {
                    title: guidedField?.label ?? 'Revisa y guarda el registro',
                    description,
                    side: popoverSide(),
                    align: 'center',
                    showProgress: true,
                    progressText: guidedField ? `Campo ${guidedFieldIndex + 1} de ${visibleFields.length}` : 'Revisión final',
                    showButtons: guidedField
                        ? (guidedFieldIndex > 0 ? ['previous', 'next'] : ['next'])
                        : ['previous'],
                    onPrevClick: () => setGuidedFieldIndex(index => Math.max(0, index - 1)),
                    onNextClick: () => {
                        if (nextAllowed.current) setGuidedFieldIndex(Math.min(guidedFieldIndex + 1, visibleFields.length));
                    },
                },
            });
            const refreshCue = () => cue?.refresh();
            window.addEventListener('resize', refreshCue);
            window.visualViewport?.addEventListener('resize', refreshCue);
            removeViewportListeners = () => {
                window.removeEventListener('resize', refreshCue);
                window.visualViewport?.removeEventListener('resize', refreshCue);
            };
            if (previousFocus instanceof HTMLElement && formRef.current?.contains(previousFocus)) {
                previousFocus.focus({ preventScroll: true });
            }
        }

        observer.observe(document.body, { childList: true, subtree: true });
        attachCue();
        return () => {
            observer.disconnect();
            removeViewportListeners?.();
            nextButton.current = null;
            cue?.destroy();
        };
        // Only remount Driver.js when the highlighted field changes.
    }, [guidedTarget]);

    useEffect(() => {
        nextAllowed.current = canAdvance;
        if (nextButton.current) nextButton.current.disabled = !canAdvance;
    }, [canAdvance]);

    useEffect(() => {
        if (!open) setGuidedFieldIndex(0);
    }, [open]);

    useEffect(() => {
        if (canCreate && new URLSearchParams(window.location.search).get('create') === '1') {
            setOpen(true);
        }
    }, []);

    useEffect(() => {
        if (!open) {
            setEditing(null);
            reset();
            clearErrors();
            setFilePreviewUrls((currentUrls) => {
                Object.values(currentUrls).forEach((url) => URL.revokeObjectURL(url));
                return {};
            });
            setVisiblePasswords({});
        }
    }, [open]);

    useEffect(() => {
        return () => {
            Object.values(filePreviewUrls).forEach((url) => URL.revokeObjectURL(url));
        };
    }, [filePreviewUrls]);

    const tableColumns = useMemo<ColumnDef<ResourceRow>[]>(
        () => [
            ...columns.map((column) => ({
                accessorKey: column.key,
                header: column.header,
                cell: ({ row }: CellContext<ResourceRow, unknown>) => {
                    if (column.render) {
                        return column.render(row.original);
                    }

                    const value = valueFor(row.original, column.key);

                    if (column.type === 'money') {
                        return <MoneyDisplay value={Number(value ?? 0)} />;
                    }

                    if (column.type === 'status') {
                        return <StatusBadge status={String(value ?? 'Pendiente')} />;
                    }

                    if (column.type === 'date') {
                        return formatDate(value);
                    }

                    if (column.type === 'image') {
                        return value ? (
                            <a href={String(value)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-[#FFD000] hover:text-white">
                                <img src={String(value)} alt="" className="h-10 w-10 rounded-md border border-white/10 object-cover" />
                                Ver
                            </a>
                        ) : (
                            <span className="inline-flex items-center gap-2 text-sm text-white/50">
                                <Image className="h-4 w-4" />
                                Sin imagen
                            </span>
                        );
                    }

                    return value ?? '-';
                },
            })),
            {
                id: 'actions',
                header: '',
                cell: ({ row }) => (
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="icon" onClick={() => edit(row.original)} aria-label="Editar">
                            <Edit className="h-4 w-4" />
                        </Button>
                        {canCreate && repeatValues && (
                            <Button type="button" variant="outline" size="icon" aria-label="Repetir movimiento" title="Repetir movimiento" onClick={() => {
                                setEditing(null);
                                setData({ ...emptyData(fields), ...repeatValues(row.original) });
                                setOpen(true);
                            }}>
                                <Copy className="h-4 w-4" />
                            </Button>
                        )}
                        {canDelete ? (
                            <Button type="button" variant="destructive" size="icon" onClick={() => destroy(row.original)} aria-label="Eliminar">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        ) : null}
                    </div>
                ),
            },
        ],
        [canCreate, canDelete, columns, fields, repeatValues],
    );

    function edit(row: ResourceRow) {
        setEditing(row);
        fields.forEach((field) => {
            setData(field.name, formValue(row, field));
        });
        setOpen(true);
    }

    function destroy(row: ResourceRow) {
        toast(
            (confirmationToast) => (
                <div className="space-y-3">
                    <div>
                        <p className="text-sm font-semibold text-white">Eliminar registro</p>
                        <p className="text-sm text-white/70">Esta acción no se puede deshacer.</p>
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => toast.dismiss(confirmationToast.id)}>
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                                toast.dismiss(confirmationToast.id);
                                router.delete(`${resourceUrl}/${row.id}`, {
                                    preserveScroll: true,
                                    onError: () => toast.error('No se pudo eliminar el registro. Intenta nuevamente.'),
                                });
                            }}
                        >
                            Eliminar
                        </Button>
                    </div>
                </div>
            ),
            { duration: Infinity },
        );
    }

    function submit(event: FormEvent) {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);
                if (step && !editing) advanceGuide();
            },
            onError: (formErrors: Record<string, string>) => {
                if (guidedForm) {
                    const invalid = visibleFields.findIndex(field => formErrors[field.name]);
                    if (invalid !== -1) setGuidedFieldIndex(invalid);
                }
                toast.error(validationToastMessage(formErrors, fields));
            },
            onFinish: () => transform((currentData) => currentData),
        };

        transform((currentData) => applyFieldDefaults(currentData, fields));

        if (editing) {
            if (hasFileFields) {
                transform((currentData) => ({ ...applyFieldDefaults(currentData, fields), _method: 'put' }));
                post(`${resourceUrl}/${editing.id}`, {
                    ...options,
                    forceFormData: true,
                });
                return;
            }

            put(`${resourceUrl}/${editing.id}`, options);
            return;
        }

        post(guidedForm ? `${storeUrl}?onboarding=1` : storeUrl, { ...options, forceFormData: hasFileFields });
    }

    function advanceGuide() {
        if (nextStep) openFirstRecord(nextStep);
        else leaveGuide();
    }

    function leaveGuide() {
        if (leavingGuide) return;
        setLeavingGuide(true);
        router.post(route('first-records.close'), {}, { onFinish: () => setLeavingGuide(false) });
    }

    function changeDialog(open: boolean) {
        if (!open && step && !editing) {
            // El onboarding inicial es obligatorio: no se puede cerrar a mitad del flujo.
            return;
        }
        setOpen(open);
    }

    function toggleMultiselectValue(fieldName: string, optionValue: string, checked: boolean | 'indeterminate') {
        const values = Array.isArray(data[fieldName]) ? data[fieldName] : [];

        setData(
            fieldName,
            checked === true ? Array.from(new Set([...values, optionValue])) : values.filter((value: string) => value !== optionValue),
        );
    }

    function updateFileField(fieldName: string, file: File | null) {
        setData(fieldName, file);
        setFilePreviewUrls((currentUrls) => {
            const nextUrls = { ...currentUrls };

            if (nextUrls[fieldName]) {
                URL.revokeObjectURL(nextUrls[fieldName]);
                delete nextUrls[fieldName];
            }

            if (file) {
                nextUrls[fieldName] = URL.createObjectURL(file);
            }

            return nextUrls;
        });
    }

    function updateFieldValue(fieldName: string, value: any) {
        const nextData = { ...data, [fieldName]: value };

        fields
            .filter((field) => field.syncFrom === fieldName)
            .forEach((field) => {
                nextData[field.name] = syncedFieldValue(String(value ?? ''), field, String(nextData[field.name] ?? ''));
            });

        setData(nextData);

        if (guidedField?.name === fieldName && ['select', 'date'].includes(guidedField.type ?? '') && fieldHasValue(value)) {
            advanceField();
        }
    }

    function togglePasswordVisibility(fieldName: string) {
        setVisiblePasswords((current) => ({
            ...current,
            [fieldName]: !current[fieldName],
        }));
    }

    return (
        <AppLayout user={auth.user}>
            <Head title={title} />

            <div className="mx-auto flex max-w-7xl flex-col gap-6">
                <PageHeader
                    title={title}
                    description={description}
                    actions={
                        <>
                            {headerActions}
                            {canCreate ? (
                                <Button type="button" onClick={() => setOpen(true)}>
                                    <Plus className="h-4 w-4" />
                                    Nuevo
                                </Button>
                            ) : null}
                        </>
                    }
                />

                <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
                    <Card className="overflow-hidden">
                        <div className="flex flex-col gap-2 border-b border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <p className="text-sm font-medium text-white">Registros</p>
                                <p className="text-xs text-muted-foreground">{items.length} {items.length === 1 ? 'registro disponible' : 'registros disponibles'}</p>
                            </div>
                            <div className="text-xs text-muted-foreground">Busca, filtra y administra desde aquí</div>
                        </div>
                        <CardContent className="p-5">
                            <DataTable columns={tableColumns} data={items} searchPlaceholder={searchPlaceholder} toolbarContent={tableToolbar} />
                        </CardContent>
                    </Card>
                </motion.div>
            </div>

            <Dialog open={open} onOpenChange={changeDialog}>
                <DialogContent
                    className={`sm:max-w-2xl ${step && !editing ? '[&>button:last-child]:hidden' : ''}`}
                    data-onboarding-tour={guidedForm ? '' : undefined}
                    onKeyDown={event => {
                        // Let Radix manage Tab in the form and in its portalled controls.
                        if (guidedForm && event.key === 'Tab') event.stopPropagation();
                    }}
                >
                    <form ref={formRef} onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-5"
                        onBlur={(event) => {
                            if (!guidedField || !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) return;
                            const field = event.target.closest('[data-onboarding-field]');
                            if (field?.getAttribute('data-onboarding-field') !== guidedTarget || field.contains(event.relatedTarget)) return;
                            if (!(event.relatedTarget instanceof HTMLElement) || !event.relatedTarget.closest('[data-onboarding-field]:not([data-onboarding-field="save"])')) return;
                            if (fieldHasValue(data[guidedField.name])) advanceField();
                        }}
                        onKeyDown={(event) => {
                            if (event.key !== 'Enter' || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement) || !guidedField) return;
                            if (event.target.closest('[data-onboarding-field]')?.getAttribute('data-onboarding-field') !== guidedTarget) return;
                            if (['file', 'color'].includes(event.target.type)) return;
                            event.preventDefault();
                            if (!isGuidedRequired || fieldHasValue(data[guidedField.name])) advanceField();
                        }}
                    >
                        <DialogHeader>
                            <DialogTitle>{editing ? 'Editar registro' : step?.title ?? 'Nuevo registro'}</DialogTitle>
                            <DialogDescription>{!editing && step ? step.description : 'Completa los datos y guarda los cambios.'}</DialogDescription>
                        </DialogHeader>

                        <DialogBody>
                        <div className="grid gap-4 px-0.5 sm:grid-cols-2">
                            {fields
                                .filter((field) => !field.hidden)
                                .map((field) => (
                                <label key={field.name} data-onboarding-field={guidedForm ? field.name : undefined}
                                    className={field.type === 'textarea' || field.type === 'multiselect' || field.type === 'switchlist' ? 'space-y-2 sm:col-span-2' : 'space-y-2'}>
                                    <span className="text-sm font-medium text-white">
                                        {field.label}
                                        {(field.required || (!editing && field.requiredOnCreate)) && <span className="text-[#FFD000]"> *</span>}
                                    </span>
                                    {field.type === 'textarea' ? (
                                        <Textarea value={data[field.name] ?? ''} onChange={(event) => updateFieldValue(field.name, event.target.value)} />
                                    ) : field.type === 'color' ? (
                                        <div className="flex h-10 items-center gap-3 rounded-md border border-input bg-white/5 px-2 transition focus-within:border-emerald-300/60 focus-within:ring-2 focus-within:ring-emerald-300/15">
                                            <div className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/20 shadow-sm" style={{ backgroundColor: String(data[field.name] || '#34d399') }}>
                                                <Input
                                                    type="color"
                                                    value={String(data[field.name] || '#34d399')}
                                                    onChange={(event) => updateFieldValue(field.name, event.target.value)}
                                                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                                    aria-label={`Selector de ${field.label.toLowerCase()}`}
                                                />
                                                <span className="pointer-events-none h-2 w-2 rounded-full bg-white/70 shadow-sm" />
                                            </div>
                                            <span className="text-xs font-medium uppercase tracking-[0.14em] text-white/45">HEX</span>
                                            <Input
                                                type="text"
                                                value={data[field.name] ?? ''}
                                                onChange={(event) => updateFieldValue(field.name, event.target.value)}
                                                placeholder="#34d399"
                                                className="h-9 flex-1 border-0 bg-transparent px-1 font-mono text-sm uppercase shadow-none focus-visible:ring-0"
                                            />
                                        </div>
                                    ) : field.type === 'phone' ? (
                                        <PhoneInput
                                            country="co"
                                            value={String(data[field.name] ?? '')}
                                            onChange={(value) => updateFieldValue(field.name, value)}
                                            inputClass="react-phone-input"
                                            buttonClass="react-phone-flag-button"
                                            dropdownClass="react-phone-dropdown"
                                            containerClass="react-phone-container"
                                            enableSearch
                                            disableSearchIcon
                                            specialLabel=""
                                        />
                                    ) : field.type === 'file' ? (
                                        <div className="space-y-3">
                                            {(filePreviewUrls[field.name] || editing?.[field.previewKey ?? `${field.name}_url`]) && (
                                                <a
                                                    href={filePreviewUrls[field.name] || editing?.[field.previewKey ?? `${field.name}_url`]}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="block w-fit"
                                                >
                                                    <img
                                                        src={filePreviewUrls[field.name] || editing?.[field.previewKey ?? `${field.name}_url`]}
                                                        alt=""
                                                        className="h-28 w-full max-w-xs rounded-md border border-white/10 object-cover"
                                                    />
                                                </a>
                                            )}
                                            <Input
                                                type="file"
                                                accept={field.accept ?? 'image/*'}
                                                onChange={(event) => updateFileField(field.name, event.target.files?.[0] ?? null)}
                                            />
                                        </div>
                                    ) : field.type === 'select' ? (
                                        <Select value={String(data[field.name] || 'none')} onValueChange={(value) => updateFieldValue(field.name, value === 'none' ? '' : value)}>
                                            <SelectTrigger>
                                                <SelectValue placeholder={`Seleccionar ${field.label.toLowerCase()}`} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="none">Sin seleccionar</SelectItem>
                                                {(field.options ?? []).map((option) => (
                                                    <SelectItem key={option.value} value={option.value}>
                                                        {option.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    ) : field.type === 'multiselect' ? (
                                        <div className="grid max-h-48 gap-2 overflow-y-auto rounded-md border border-white/10 bg-white/5 p-3 sm:grid-cols-2">
                                            {(field.options ?? []).map((option) => (
                                                <span key={option.value} className="flex items-center gap-2 text-sm text-white/85">
                                                    <Checkbox
                                                        checked={Array.isArray(data[field.name]) && data[field.name].includes(option.value)}
                                                        onCheckedChange={(checked) => toggleMultiselectValue(field.name, option.value, checked)}
                                                    />
                                                    {option.label}
                                                </span>
                                            ))}
                                        </div>
                                    ) : field.type === 'switchlist' ? (
                                        <div className="space-y-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/8 to-white/4 p-4">
                                            <div className="grid gap-3 sm:grid-cols-2">
                                                {(field.options ?? []).map((option) => {
                                                    const isChecked = Array.isArray(data[field.name]) && data[field.name].includes(option.value);

                                                    return (
                                                        <div
                                                            key={option.value}
                                                            className={`rounded-xl border p-3 transition ${
                                                                isChecked
                                                                    ? 'border-cyan-400/40 bg-cyan-500/10 shadow-[0_0_0_1px_rgba(34,211,238,0.15)]'
                                                                    : 'border-white/10 bg-white/5'
                                                            }`}
                                                        >
                                                            <div className="flex items-center justify-between gap-3">
                                                                <div>
                                                                    <p className="text-sm font-medium text-white">{option.label}</p>
                                                                    <p className="text-xs text-white/55">Mostrar modulo en el menu lateral.</p>
                                                                </div>
                                                                <Switch
                                                                    checked={isChecked}
                                                                    onCheckedChange={(checked) => toggleMultiselectValue(field.name, option.value, checked)}
                                                                />
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ) : field.type === 'date' ? (
                                        <DateTimePicker
                                            value={data[field.name] ?? ''}
                                            onChange={(value) => updateFieldValue(field.name, value)}
                                            placeholder={`Seleccionar ${field.label.toLowerCase()}`}
                                        />
                                    ) : field.type === 'password' ? (
                                        <div className="relative">
                                            <Input
                                                type={visiblePasswords[field.name] ? 'text' : 'password'}
                                                value={data[field.name] ?? ''}
                                                onChange={(event) => updateFieldValue(field.name, event.target.value)}
                                                className="pr-11"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => togglePasswordVisibility(field.name)}
                                                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-white/60 transition hover:text-white"
                                                aria-label={visiblePasswords[field.name] ? 'Ocultar contrasena' : 'Mostrar contrasena'}
                                            >
                                                {visiblePasswords[field.name] ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
                                            </button>
                                        </div>
                                    ) : (
                                        <Input
                                            type={field.type === 'number' ? 'text' : field.type ?? 'text'}
                                            inputMode={field.type === 'number' ? 'decimal' : undefined}
                                            value={field.type === 'number' ? formatNumericInput(data[field.name] ?? '') : data[field.name] ?? ''}
                                            onChange={(event) =>
                                                updateFieldValue(field.name, field.type === 'number' ? parseNumericInput(event.target.value) : event.target.value)
                                            }
                                        />
                                    )}
                                    {errors[field.name] && <p className="text-xs text-red-300">{errors[field.name]}</p>}
                                </label>
                            ))}
                        </div>
                        </DialogBody>

                        <DialogFooter>
                            {(!step || editing) && (
                                <Button type="button" variant="outline" onClick={() => changeDialog(false)} disabled={processing}>
                                    Cancelar
                                </Button>
                            )}
                            <Button type="submit" data-onboarding-field={guidedForm ? 'save' : undefined} disabled={processing || leavingGuide}>
                                {processing ? 'Guardando...' : step && !editing ? (nextStep ? 'Guardar y continuar' : 'Guardar y finalizar') : 'Guardar'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
