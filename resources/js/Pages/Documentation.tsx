import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, BookOpen, Play, Search } from 'lucide-react';
import { AppLayout } from '@/Components/layout/AppLayout';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { PageProps } from '@/types';

type GuideCard = {
    id: string;
    group: string;
    title: string;
    summary: string;
    topics: string[];
    preview: string | null;
};

type Guide = Omit<GuideCard, 'topics'> & {
    href?: string;
    video: string | null;
    flows: [title: string, ...steps: string[]][];
};

function searchText(text: string) {
    return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export default function Documentation({ auth, guides, guide }: PageProps<{ guides: GuideCard[]; guide: Guide | null }>) {
    const [search, setSearch] = useState('');
    const terms = searchText(search).trim().split(/\s+/);
    const groups = new Map<string, GuideCard[]>();
    for (const item of guides) {
        const text = searchText([item.group, item.title, item.summary, ...item.topics].join(' '));
        if (terms.every(term => text.includes(term))) {
            const group = groups.get(item.group) ?? [];
            group.push(item);
            groups.set(item.group, group);
        }
    }

    return (
        <AppLayout user={auth.user}>
            <Head title={guide ? `${guide.title} · Documentación` : 'Documentación'} />
            <div className="mx-auto max-w-6xl">
                {guide ? (
                    <article>
                        <Link href={route('documentation')} className="inline-flex items-center gap-2 text-sm text-emerald-300 hover:underline">
                            <ArrowLeft className="h-4 w-4" /> Todas las guías
                        </Link>
                        <div className="my-6 flex flex-wrap items-end justify-between gap-4">
                            <div>
                                <p className="text-sm font-medium text-emerald-300">{guide.group}</p>
                                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{guide.title}</h1>
                                <p className="mt-3 text-muted-foreground">{guide.summary}</p>
                            </div>
                            {guide.href && guide.href !== '/documentacion' && (
                                <Button asChild variant="outline">
                                    <Link href={guide.href}>Abrir módulo <ArrowRight className="h-4 w-4" /></Link>
                                </Button>
                            )}
                        </div>
                        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                            {guide.video && (
                                <video key={guide.id} controls playsInline preload="metadata" poster={guide.preview ?? undefined} aria-label={`Video de ${guide.title}`} className="aspect-video w-full rounded-2xl border border-white/10 bg-slate-950">
                                    <source src={guide.video} type="video/mp4" />
                                    Tu navegador no puede reproducir este video.
                                </video>
                            )}
                            <div className="grid gap-3">
                                {guide.flows.map(([title, ...steps]) => (
                                    <section key={title} className="rounded-2xl border border-white/10 bg-slate-950/55 p-5">
                                        <h2 className="font-semibold text-white">{title}</h2>
                                        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-emerald-300">
                                            {steps.map(step => <li key={step} className="pl-1">{step}</li>)}
                                        </ol>
                                    </section>
                                ))}
                            </div>
                        </div>
                    </article>
                ) : (
                    <>
                        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Documentación</h1>
                        <p className="mt-3 text-muted-foreground">Guías paso a paso y videos para usar Finanzas OS.</p>
                        <div className="relative my-7 max-w-lg">
                            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input type="search" value={search} onChange={event => setSearch(event.target.value)} aria-label="Buscar guías" placeholder="Buscar un módulo o una tarea…" className="pl-9" />
                        </div>
                        <div className="space-y-8">
                            {Array.from(groups, ([group, items]) => (
                                <section key={group}>
                                    <h2 className="mb-3 text-lg font-semibold text-white">{group}</h2>
                                    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                                        {items.map(item => (
                                            <Link key={item.id} href={route('documentation', { guide: item.id })} className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-950/55 transition hover:border-emerald-300/45 hover:bg-emerald-400/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300">
                                                {item.preview && (
                                                    <div className="relative aspect-video overflow-hidden border-b border-white/10 bg-slate-950">
                                                        <img src={item.preview} alt="" width={800} height={450} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                                                        <span aria-hidden="true" className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-slate-950/85 text-white transition group-hover:bg-emerald-300 group-hover:text-slate-950">
                                                            <Play className="h-4 w-4 fill-current" />
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="flex items-start gap-3 p-4">
                                                    {!item.preview && <BookOpen className="mt-1 h-4 w-4 shrink-0 text-emerald-300" />}
                                                    <div className="flex-1">
                                                        <h3 className="font-medium text-white">{item.title}</h3>
                                                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.summary}</p>
                                                    </div>
                                                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-emerald-300" />
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                </section>
                            ))}
                            {groups.size === 0 && <p role="status" className="text-muted-foreground">No hay guías que coincidan con tu búsqueda.</p>}
                        </div>
                    </>
                )}
            </div>
        </AppLayout>
    );
}
