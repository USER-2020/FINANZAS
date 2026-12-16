import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { gsap } from 'showcase-gsap';
import { BudgetProgress } from '@/Components/dashboard/BudgetProgress';
import { FinancialCard } from '@/Components/dashboard/FinancialCard';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Checkbox } from '@/Components/ui/checkbox';
import { Input } from '@/Components/ui/input';
import logo from '../../public/pwa/icon-192.png';
import '../../resources/css/app.css';
import './showcase.css';

function Access() {
    return (
        <Card>
            <CardHeader>
                <LockKeyhole className="access-icon" />
                <CardTitle>Iniciar sesión</CardTitle>
            </CardHeader>
            <CardContent className="fields">
                <label>Correo electrónico<Input type="email" value="demo@example.com" readOnly /></label>
                <label>Contraseña<Input type="password" value="cuentademo" readOnly /></label>
                <label className="remember"><Checkbox /> Recordarme</label>
                <Button className="entry-button">Entrar <ArrowRight size={20} /></Button>
            </CardContent>
        </Card>
    );
}

function Movements() {
    return (
        <div className="metric-grid">
            <FinancialCard title="Ingresos del mes" amount={3200000} />
            <FinancialCard title="Gastos del mes" amount={1840000} />
            <FinancialCard title="Flujo neto del mes" amount={1360000} />
        </div>
    );
}

function Budgets() {
    return (
        <Card>
            <CardHeader><CardTitle>Presupuesto mensual</CardTitle></CardHeader>
            <CardContent className="budget-list">
                <BudgetProgress label="Alimentación" spent={480000} budget={600000} />
                <BudgetProgress label="Transporte" spent={150000} budget={300000} />
                <BudgetProgress label="Entretenimiento" spent={120000} budget={200000} />
            </CardContent>
        </Card>
    );
}

flushSync(() => {
    createRoot(document.querySelector('#brand')!).render(<><img src={logo} alt="" /> Finanzas OS</>);
    createRoot(document.querySelector('#access-ui')!).render(<Access />);
    createRoot(document.querySelector('#movements-ui')!).render(<Movements />);
    createRoot(document.querySelector('#budgets-ui')!).render(<Budgets />);
});

const timeline = gsap.timeline({ paused: true });
for (const [scene, start] of [['access', 0], ['movements', 4], ['budgets', 9]] as const) {
    timeline.fromTo(
        `#${scene} .demo`,
        { x: 30, opacity: 0.3 },
        { x: 0, opacity: 1, duration: 0.65, ease: 'power3.out' },
        start,
    );
    timeline.fromTo(
        `#${scene} em`,
        { x: -12, opacity: 0.65 },
        { x: 0, opacity: 1, duration: 0.6, ease: 'power2.out' },
        start + 0.12,
    );
}
timeline.fromTo('#access-ui .entry-button', { scale: 1 }, { scale: 0.975, duration: 0.17, repeat: 1, yoyo: true }, 3.15);
timeline.fromTo('#movements-ui .brand-card', { y: 22, opacity: 0.55 }, { y: 0, opacity: 1, duration: 0.48, stagger: 0.33 }, 4.45);
timeline.fromTo('#budgets-ui .budget-list > div', { y: 16, opacity: 0.55 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.28 }, 9.55);
timeline.to('#budgets-ui', { scale: 1.025, duration: 2.1, ease: 'sine.inOut' }, 11.85);

window.__timelines = { 'finanzas-os': timeline };
