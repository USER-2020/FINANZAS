const button = text => ({ text, selector: 'button' });
const link = text => ({ text, selector: 'a' });
const target = selector => ({ selector });
const heading = text => ({ text, selector: 'h1,h2,h3,[role="heading"]' });
const dialog = target('[role="dialog"]');
const search = target('main input[placeholder^="Buscar"], main input[type="search"]');
const edit = target('button[aria-label="Editar"]');
const notifications = target('button[aria-label="Abrir centro de notificaciones"]');
const help = target('button[aria-label="Ver guía de este módulo"]');
const prefs = target('#notificaciones');
const shot = (focus, ...actions) => ({ focus, actions });
const click = element => ({ click: element });
const fill = (element, value) => ({ fill: element, value });
const openForm = (trigger = button('Nuevo')) => [shot(trigger), shot(dialog, click(trigger))];
const editForm = () => openForm(edit);
const scene = (path, ...shots) => ({ path, shots });

export const scenes = {
    inicio: [
        scene('/login', shot(target('#email'), fill(target('#email'), 'admin@finanzas.test')), scene('/dashboard', shot(target('main h1')))),
        scene('/login', shot(link('¿Olvidaste tu contraseña?')), scene('/forgot-password', shot(target('form')))),
        {
            ...scene('/dashboard',
                shot(button('Empezar guía')),
                shot(target('.first-record-popover'), click(button('Empezar guía')))),
            profile: 'onboarding',
        },
    ],
    dashboard: [
        scene('/dashboard', shot(target('main button[role="combobox"]')), shot(heading('Ingresos del periodo'))),
        scene('/dashboard', shot(heading('Vencimientos')), scene('/recurring-transactions', shot(dialog, click(button('Confirmar pago'))))),
    ],
    movimientos: [
        scene('/financial-movements', ...openForm()),
        scene('/financial-movements', shot(search, fill(search, 'Mercado')), shot(button('Limpiar filtros'))),
        scene('/financial-movements', shot(target('[aria-label="Repetir movimiento"]')), shot(dialog, click(edit))),
    ],
    captura: [
        scene('/financial-movements?scan=1', shot(dialog), shot(button('Leer factura'), { receipt: true })),
        scene('/financial-movements?scan=1', shot(dialog, { receipt: true }, click(button('Leer factura')), { wait: button('Confirmar gasto') }), shot(button('Confirmar gasto'))),
    ],
    presupuestos: [
        scene('/budgets', ...openForm()),
        scene('/budgets', shot(target('main table')), shot(dialog, click(notifications))),
    ],
    ahorro: [
        scene('/savings-goals', ...openForm()),
        scene('/savings-goals', shot(dialog, click(edit)), shot(button('Guardar'))),
    ],
    recurrentes: [
        scene('/recurring-transactions', ...openForm()),
        {
            ...scene('/recurring-transactions?create=1&onboarding=1',
                shot(target('.first-record-popover')),
                shot(target('.first-record-popover'), fill(target('[data-onboarding-field="concept"] input'), 'Arriendo'), click(button('Siguiente campo')))),
            profile: 'recurringOnboarding',
        },
        scene('/recurring-transactions', ...openForm(button('Confirmar pago'))),
        scene('/profile#notificaciones', shot(prefs), shot(button('Guardar preferencias'))),
    ],
    categorias: [
        scene('/categories', ...openForm()),
        scene('/categories', shot(search, fill(search, 'Alimentación')), shot(dialog, click(edit))),
    ],
    reportes: [
        scene('/reports', shot(search, fill(search, 'Cierre')), shot(target('main table'))),
        scene('/reports', ...openForm()),
    ],
    efectivo: [
        scene('/cash-counter', shot(target('main input[type="number"]'), fill(target('main input[type="number"]'), '4')), shot(heading('Resumen del conteo'))),
        scene('/cash-counter', shot(target('main input[type="number"]'), fill(target('main input[type="number"]'), '4')), shot(button('Limpiar conteo'), click(button('Limpiar conteo')))),
    ],
    departamentos: [
        scene('/departments', shot(target('main table')), shot(dialog, click(edit))),
        scene('/departments', shot(button('Cargar departamentos')), shot(target('main table'), { accept: true }, click(button('Cargar departamentos')), { wait: target('button[title="Los departamentos base ya fueron cargados."]') })),
    ],
    compras: [scene('/purchases', ...openForm()), scene('/purchases', ...editForm())],
    inventario: [scene('/inventory-items', ...openForm()), scene('/inventory-items', ...editForm())],
    'panel-global': [
        scene('/dashboard', shot(target('main h1')), shot(heading('Clientes activos'))),
        scene('/dashboard', shot(link('Clientes')), scene('/clients', shot(target('main table')))),
    ],
    clientes: [scene('/clients', ...openForm()), scene('/clients', ...editForm())],
    usuarios: [scene('/users', ...openForm()), scene('/users', ...editForm())],
    'usuarios-cliente': [scene('/users', ...openForm()), scene('/users', ...editForm())],
    accesos: [
        scene('/module-access', shot(search, fill(search, 'Admin de demostración')), shot(dialog, click(edit))),
        scene('/module-access', shot(target('[role="dialog"] [role="switch"]'), click(edit)), shot(button('Guardar'))),
    ],
    videos: [
        scene('/admin-videos', shot(heading('Videos del super admin')), shot(target('main video'), { play: true })),
        scene('/admin-videos', shot(button('Copiar enlace')), shot(link('Abrir ruta pública'))),
    ],
    perfil: [
        scene('/profile', shot(heading('Información de perfil')), shot(button('Guardar'))),
        scene('/profile', shot(heading('Seguridad')), shot(button('Ajustes'), click(button('Ajustes')))),
        scene('/profile', shot(button('Eliminar cuenta')), shot(dialog, click(button('Eliminar cuenta')))),
    ],
    notificaciones: [
        scene('/dashboard', shot(notifications), shot(button('Marcar leídas'), click(notifications))),
        scene('/profile#notificaciones', shot(prefs), shot(button('Guardar preferencias'))),
        scene('/profile#notificaciones', shot(target('label[for="budget_alerts"]')), shot(button('Guardar preferencias'))),
    ],
    ayuda: [
        scene('/documentacion', shot(search, fill(search, 'recurrentes')), scene('/documentacion/recurrentes', shot(link('Abrir módulo')))),
        scene('/financial-movements', shot(help), shot(target('.driver-popover'), click(help))),
    ],
};
