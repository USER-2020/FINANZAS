import { useState, type FormEventHandler } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Play, Wallet } from 'lucide-react';

import InputError from '@/Components/InputError';
import { BudgetProgress } from '@/Components/dashboard/BudgetProgress';
import { Button } from '@/Components/ui/button';
import { Checkbox } from '@/Components/ui/checkbox';
import { Input } from '@/Components/ui/input';

import './login.css';

type LoginProps = {
    status?: string;
    canResetPassword: boolean;
};

function FinanceShowcase() {
    return (
        <aside className="login-showcase" aria-labelledby="showcase-title">
            <div className="login-showcase-content">
                <h2 id="showcase-title">Tu dinero,<br /><em>en orden.</em></h2>
                <p>Registra tus gastos, organiza tus presupuestos y sigue tus metas de ahorro.</p>

                <div className="login-preview">
                    <div className="login-preview-header">
                        <div className="login-preview-icon"><Wallet size={20} aria-hidden="true" /></div>
                        <div>
                            <h3>Presupuesto mensual</h3>
                            <p>Datos de ejemplo · COP</p>
                        </div>
                    </div>
                    <BudgetProgress label="Alimentación" spent={480000} budget={600000} />
                    <BudgetProgress label="Transporte" spent={150000} budget={300000} />
                </div>

                <a className="login-video-link" href="/videos/finanzas-os-recorrido.mp4" target="_blank" rel="noopener noreferrer">
                    <span><Play size={15} fill="currentColor" aria-hidden="true" /></span>
                    Ver recorrido <span className="sr-only">(se abre en otra pestaña)</span>
                    <small>14 s</small>
                </a>
            </div>
        </aside>
    );
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });
    const [showPassword, setShowPassword] = useState(false);

    const submit: FormEventHandler<HTMLFormElement> = (event) => {
        event.preventDefault();
        post(route('login'));
    };

    return (
        <main className="login-shell">
            <Head title="Iniciar sesión" />
            <div className="login-layout">
                <section className="login-access" aria-labelledby="login-title">
                    <div className="login-access-content">
                        <div className="login-logo">
                            <img src="/pwa/icon-192.png" width="44" height="44" alt="" />
                            Finanzas OS
                        </div>
                        <header className="login-heading">
                            <h1 id="login-title">Iniciar sesión</h1>
                            <p>Accede a tu espacio financiero.</p>
                        </header>

                        {status && <div className="login-status" role="status">{status}</div>}

                        <form onSubmit={submit} className="login-form">
                            <div className="login-field">
                                <label htmlFor="email">Correo electrónico</label>
                                <div className="login-control">
                                    <Mail size={18} aria-hidden="true" />
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        value={data.email}
                                        onChange={(event) => setData('email', event.target.value)}
                                        autoComplete="username"
                                        autoCapitalize="none"
                                        placeholder="tu@correo.com"
                                        aria-invalid={!!errors.email}
                                        aria-describedby={errors.email ? 'email-error' : undefined}
                                        required
                                    />
                                </div>
                                <InputError id="email-error" role="alert" message={errors.email} />
                            </div>

                            <div className="login-field">
                                <label htmlFor="password">Contraseña</label>
                                <div className="login-control login-password">
                                    <LockKeyhole size={18} aria-hidden="true" />
                                    <Input
                                        id="password"
                                        name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={data.password}
                                        onChange={(event) => setData('password', event.target.value)}
                                        autoComplete="current-password"
                                        aria-invalid={!!errors.password}
                                        aria-describedby={errors.password ? 'password-error' : undefined}
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="login-password-toggle"
                                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                        onClick={() => setShowPassword((visible) => !visible)}
                                    >
                                        {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                                    </button>
                                </div>
                                <InputError id="password-error" role="alert" message={errors.password} />
                            </div>

                            <div className="login-options">
                                <label htmlFor="remember">
                                    <Checkbox id="remember" checked={data.remember} onCheckedChange={(checked) => setData('remember', checked === true)} />
                                    Recordarme
                                </label>
                                {canResetPassword && <Link href={route('password.request')}>¿Olvidaste tu contraseña?</Link>}
                            </div>

                            <Button className="login-submit" type="submit" disabled={processing}>
                                {processing ? 'Ingresando…' : 'Entrar'}
                                {!processing && <ArrowRight size={19} aria-hidden="true" />}
                            </Button>
                        </form>
                    </div>
                </section>
                <FinanceShowcase />
            </div>
        </main>
    );
}
