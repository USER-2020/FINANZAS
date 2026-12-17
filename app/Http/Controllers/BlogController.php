<?php

namespace App\Http\Controllers;

use App\Models\BlogArticle;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class BlogController extends Controller
{
    public function index(Request $request, ?string $article = null): Response
    {
        $user = $request->user();
        $query = BlogArticle::query()->with('author:id,name')->withCount(['comments', 'reactions']);

        if (! $user->isSuperAdmin()) {
            $query->published();
        }

        $articles = $query->latest('published_at')->latest('id')->get();
        $selected = $article === null
            ? $articles->first()
            : $articles->firstWhere('slug', $article);

        abort_if($article !== null && $selected === null, 404);

        if ($selected) {
            $selected->load([
                'author:id,name',
                'comments' => fn ($comments) => $comments->with('user:id,name')->latest(),
            ]);
            $selected->setAttribute('user_reacted', $selected->reactions()->where('user_id', $user->id)->exists());
        }

        return Inertia::render('Blog', [
            'articles' => $articles->map(fn (BlogArticle $item) => $this->articleData($item))->values()->all(),
            'article' => $selected ? $this->articleData($selected, true) : null,
            'canManage' => $user->isSuperAdmin(),
        ]);
    }

    public function store(Request $request)
    {
        $this->ensureSuperAdmin($request);
        $data = $this->validated($request);
        $article = BlogArticle::create([
            ...$data,
            'author_id' => $request->user()->id,
            'slug' => $this->uniqueSlug($data['title']),
            'published_at' => $data['status'] === 'published' ? ($data['published_at'] ?? now()) : null,
        ]);

        return redirect()->route('blog.article', $article->slug)->with('success', 'Artículo creado.');
    }

    public function update(Request $request, BlogArticle $article)
    {
        $this->ensureSuperAdmin($request);
        $data = $this->validated($request);
        $article->update([
            ...$data,
            'published_at' => $data['status'] === 'published' ? ($data['published_at'] ?? $article->published_at ?? now()) : null,
        ]);

        return redirect()->route('blog.article', $article->slug)->with('success', 'Artículo actualizado.');
    }

    public function destroy(Request $request, BlogArticle $article)
    {
        $this->ensureSuperAdmin($request);
        $article->delete();

        return redirect()->route('blog')->with('success', 'Artículo eliminado.');
    }

    public function comment(Request $request, BlogArticle $article)
    {
        $data = $request->validate(['body' => ['required', 'string', 'min:2', 'max:2000']]);
        abort_unless($article->status === 'published' && $article->published_at?->isPast(), 404);

        $article->comments()->create(['user_id' => $request->user()->id, 'body' => $data['body']]);

        return back()->with('success', 'Comentario publicado.');
    }

    public function react(Request $request, BlogArticle $article)
    {
        abort_unless($article->status === 'published' && $article->published_at?->isPast(), 404);
        $reaction = $article->reactions()->where('user_id', $request->user()->id)->first();

        if ($reaction) {
            $reaction->delete();
        } else {
            $article->reactions()->create(['user_id' => $request->user()->id, 'type' => 'like']);
        }

        return back();
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'excerpt' => ['nullable', 'string', 'max:500'],
            'content' => ['required', 'string', 'max:50000'],
            'status' => ['required', Rule::in(['draft', 'published'])],
            'published_at' => ['nullable', 'date'],
        ]);
    }

    private function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'articulo';
        $slug = $base;
        $counter = 2;

        while (BlogArticle::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter++;
        }

        return $slug;
    }

    private function articleData(BlogArticle $article, bool $detail = false): array
    {
        $data = [
            'id' => $article->id,
            'title' => $article->title,
            'slug' => $article->slug,
            'excerpt' => $article->excerpt,
            'status' => $article->status,
            'published_at' => $article->published_at?->toIso8601String(),
            'author' => $article->author?->only(['id', 'name']),
            'comments_count' => $article->comments_count ?? $article->comments()->count(),
            'reactions_count' => $article->reactions_count ?? $article->reactions()->count(),
        ];

        if ($detail) {
            $data['content'] = $article->content;
            $data['user_reacted'] = (bool) $article->getAttribute('user_reacted');
            $data['comments'] = $article->comments->map(fn ($comment) => [
                'id' => $comment->id,
                'body' => $comment->body,
                'created_at' => $comment->created_at?->toIso8601String(),
                'user' => $comment->user?->only(['id', 'name']),
            ])->values()->all();
        }

        return $data;
    }

    private function ensureSuperAdmin(Request $request): void
    {
        abort_unless($request->user()?->isSuperAdmin(), 403);
    }
}
