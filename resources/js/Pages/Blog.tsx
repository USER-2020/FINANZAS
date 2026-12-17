import { FormEvent, useEffect, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowRight, BookOpen, Clock3, Heart, MessageCircle, Pencil, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { AppLayout } from '@/Components/layout/AppLayout';
import { PageHeader } from '@/Components/shared/PageHeader';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { Textarea } from '@/Components/ui/textarea';
import { PageProps } from '@/types';

type Author = { id: number; name: string } | null;
type Comment = { id: number; body: string; created_at: string | null; user: Author };
type Article = {
    id: number;
    title: string;
    slug: string;
    excerpt: string | null;
    content?: string;
    status: 'draft' | 'published';
    published_at: string | null;
    author: Author;
    comments_count: number;
    reactions_count: number;
    user_reacted?: boolean;
    comments?: Comment[];
};

type Props = PageProps<{ articles: Article[]; article: Article | null; canManage: boolean }>;

function dateLabel(value: string | null) {
    return value ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(value)) : 'Borrador';
}

function paragraphs(content: string) {
    return content.split(/\n\s*\n/).map((paragraph, index) => <p key={index} className="whitespace-pre-line leading-7 text-slate-300">{paragraph}</p>);
}

export default function Blog({ auth, articles, article, canManage }: Props) {
    const [editing, setEditing] = useState<Article | null>(null);
    const form = useForm({ title: '', excerpt: '', content: '', status: 'draft', published_at: '' });
    const commentForm = useForm({ body: '' });

    useEffect(() => {
        if (!editing) return;
        form.setData({
            title: editing.title,
            excerpt: editing.excerpt ?? '',
            content: editing.content ?? '',
            status: editing.status,
            published_at: editing.published_at ? editing.published_at.slice(0, 16) : '',
        });
    }, [editing]);

    function startNew() {
        setEditing({ id: 0, title: '', slug: '', excerpt: '', content: '', status: 'draft', published_at: null, author: null, comments_count: 0, reactions_count: 0 });
        form.reset();
    }

    function submitArticle(event: FormEvent) {
        event.preventDefault();
        if (editing?.id) {
            form.patch(route('blog.articles.update', editing.id), { preserveScroll: true, onSuccess: () => setEditing(null) });
        } else {
            form.post(route('blog.articles.store'), { preserveScroll: true, onSuccess: () => setEditing(null) });
        }
    }

    function submitComment(event: FormEvent) {
        event.preventDefault();
        if (!article) return;
        commentForm.post(route('blog.articles.comments.store', article.id), { preserveScroll: true, onSuccess: () => commentForm.reset() });
    }

    return (
        <AppLayout user={auth.user}>
            <Head title={article ? `${article.title} · Blog` : 'Blog'} />
            <div className="mx-auto max-w-7xl space-y-6">
                <PageHeader
                    eyebrow="Ideas y educación financiera"
                    title="Blog"
                    description="Consejos, novedades y prácticas para tomar mejores decisiones con tu dinero."
                    actions={canManage ? <Button onClick={startNew}><Plus className="h-4 w-4" /> Nuevo artículo</Button> : undefined}
                />

                {!canManage && (
                    <section className="relative overflow-hidden rounded-3xl border border-emerald-300/20 bg-gradient-to-br from-emerald-300/[0.16] via-cyan-300/[0.08] to-slate-950/70 p-6 shadow-[0_18px_60px_rgba(16,185,129,0.08)] sm:p-8">
                        <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-cyan-300/10 blur-3xl" />
                        <div className="relative max-w-2xl">
                            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-200">
                                <Sparkles className="h-3.5 w-3.5" /> Aprende y avanza
                            </div>
                            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Ideas claras para tomar mejores decisiones con tu dinero.</h2>
                            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Encuentra consejos prácticos, novedades de Finanzas OS y conversaciones para organizar tus ingresos, gastos y metas.</p>
                            <div className="mt-5 flex flex-wrap gap-2 text-xs text-emerald-100/80">
                                {['Hábitos financieros', 'Presupuesto', 'Ahorro', 'Novedades'].map(topic => <span key={topic} className="rounded-full border border-white/10 bg-slate-950/30 px-3 py-1.5">{topic}</span>)}
                            </div>
                        </div>
                    </section>
                )}

                {canManage && editing && (
                    <Card className="border-emerald-300/20 bg-emerald-300/[0.04]">
                        <CardHeader>
                            <CardTitle>{editing.id ? 'Editar artículo' : 'Nuevo artículo'}</CardTitle>
                            <CardDescription>Los borradores solo son visibles para el superadmin. Publica cuando esté listo.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={submitArticle} className="grid gap-4">
                                <Input required placeholder="Título del artículo" value={form.data.title} onChange={event => form.setData('title', event.target.value)} />
                                <Input placeholder="Resumen breve" value={form.data.excerpt} onChange={event => form.setData('excerpt', event.target.value)} />
                                <Textarea required rows={12} placeholder="Escribe el contenido. Separa párrafos con una línea en blanco." value={form.data.content} onChange={event => form.setData('content', event.target.value)} />
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className="space-y-2 text-sm"><span>Estado</span><select className="h-10 w-full rounded-md border border-input bg-white/5 px-3" value={form.data.status} onChange={event => form.setData('status', event.target.value)}><option value="draft">Borrador</option><option value="published">Publicado</option></select></label>
                                    <label className="space-y-2 text-sm"><span>Publicar desde (opcional)</span><Input type="datetime-local" value={form.data.published_at} onChange={event => form.setData('published_at', event.target.value)} /></label>
                                </div>
                                <div className="flex gap-2"><Button type="submit" disabled={form.processing}>{editing.id ? 'Guardar cambios' : 'Crear artículo'}</Button><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancelar</Button></div>
                            </form>
                        </CardContent>
                    </Card>
                )}

                {articles.length === 0 && !canManage ? (
                    <Card className="overflow-hidden border-white/10 bg-gradient-to-br from-slate-950/80 to-cyan-950/20">
                        <CardContent className="flex min-h-80 flex-col items-center justify-center px-6 text-center">
                            <div className="grid h-16 w-16 place-items-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-300 shadow-[0_0_35px_rgba(52,211,153,0.12)]"><BookOpen className="h-8 w-8" /></div>
                            <h2 className="mt-5 text-xl font-semibold text-white">Estamos preparando el primer artículo</h2>
                            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">Muy pronto encontrarás aquí contenido útil para ordenar tus finanzas. Vuelve a visitarnos y participa en la conversación.</p>
                            <div className="mt-5 inline-flex items-center gap-2 text-sm text-emerald-300"><Clock3 className="h-4 w-4" /> Próximamente nuevas historias</div>
                        </CardContent>
                    </Card>
                ) : <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.5fr)]">
                    <Card>
                        <CardHeader className="border-b border-white/[0.06]"><CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-emerald-300" /> Artículos</CardTitle><CardDescription>{articles.length} publicados{canManage ? ' y borradores' : ''}</CardDescription></CardHeader>
                        <CardContent className="space-y-2">
                            {articles.map(item => (
                                <Link key={item.id} href={route('blog.article', item.slug)} className={`block rounded-xl border p-4 transition ${article?.id === item.id ? 'border-emerald-300/45 bg-emerald-300/10' : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.06]'}`}>
                                    <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-300/20 to-cyan-300/10 text-emerald-300"><BookOpen className="h-4 w-4" /></span><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h2 className="font-medium text-white">{item.title}</h2>{item.status === 'draft' && <span className="rounded-full bg-amber-300/10 px-2 py-1 text-xs text-amber-200">Borrador</span>}</div><p className="mt-1 line-clamp-2 text-sm leading-5 text-muted-foreground">{item.excerpt || 'Sin resumen.'}</p></div><ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" /></div>
                                    <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground"><span>{dateLabel(item.published_at)}</span><span>{item.reactions_count} reacciones</span><span>{item.comments_count} comentarios</span></div>
                                </Link>
                            ))}
                            {articles.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay artículos publicados.</p>}
                        </CardContent>
                    </Card>

                    {article ? (
                        <Card>
                            <CardHeader>
                                <div className="flex items-start justify-between gap-4"><div><p className="text-sm text-emerald-300">{article.status === 'published' ? 'Publicado' : 'Borrador'} · {dateLabel(article.published_at)}</p><CardTitle className="mt-2 text-3xl">{article.title}</CardTitle><CardDescription className="mt-2">Por {article.author?.name ?? 'Finanzas OS'}</CardDescription></div>{canManage && <div className="flex gap-2"><Button size="icon" variant="outline" aria-label="Editar artículo" title="Editar artículo" onClick={() => setEditing(article)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="destructive" aria-label="Eliminar artículo" title="Eliminar artículo" onClick={() => router.delete(route('blog.articles.destroy', article.id))}><Trash2 className="h-4 w-4" /></Button></div>}</div>
                            </CardHeader>
                            <CardContent className="space-y-6"><div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">{article.content ? paragraphs(article.content) : <p className="text-muted-foreground">Este borrador aún no tiene contenido.</p>}</div>
                                {article.status === 'published' && <><div className="flex items-center gap-3 border-b border-white/10 pb-5"><Button variant={article.user_reacted ? 'default' : 'outline'} onClick={() => router.post(route('blog.articles.reactions.store', article.id), {}, { preserveScroll: true })}><Heart className={`h-4 w-4 ${article.user_reacted ? 'fill-current' : ''}`} /> {article.reactions_count}</Button><span className="text-sm text-muted-foreground">¿Te resultó útil?</span></div>
                                    <section className="space-y-4"><div className="flex items-center gap-2"><MessageCircle className="h-5 w-5 text-cyan-300" /><h2 className="text-xl font-semibold text-white">Comentarios</h2></div><form onSubmit={submitComment} className="flex gap-2"><Textarea required rows={3} placeholder="Comparte tu opinión o pregunta…" value={commentForm.data.body} onChange={event => commentForm.setData('body', event.target.value)} /><Button type="submit" size="icon" aria-label="Publicar comentario" title="Publicar comentario" disabled={commentForm.processing}><Send className="h-4 w-4" /></Button></form><div className="space-y-3">{(article.comments ?? []).map(comment => <div key={comment.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4"><div className="flex justify-between gap-3 text-xs text-muted-foreground"><span className="font-medium text-white">{comment.user?.name ?? 'Usuario'}</span><span>{dateLabel(comment.created_at)}</span></div><p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-300">{comment.body}</p></div>)}{!(article.comments?.length) && <p className="text-sm text-muted-foreground">Sé la primera persona en comentar.</p>}</div></section></>}
                            </CardContent>
                        </Card>
                    ) : <Card><CardContent className="flex min-h-72 flex-col items-center justify-center gap-3 text-center"><BookOpen className="h-10 w-10 text-emerald-300" /><p className="text-muted-foreground">Selecciona un artículo para leerlo.</p></CardContent></Card>}
                </div>}
            </div>
        </AppLayout>
    );
}
