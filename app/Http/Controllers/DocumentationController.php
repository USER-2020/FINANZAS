<?php

namespace App\Http\Controllers;

use App\Support\Navigation;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DocumentationController extends Controller
{
    public function __invoke(Request $request, ?string $guide = null): Response
    {
        $user = $request->user();
        $scope = $user->isSuperAdmin() ? 'super' : 'tenant';
        $modules = array_column(Navigation::forUser($user), 'key');
        $catalog = json_decode(file_get_contents(resource_path('documentation/guides.json')), true, flags: JSON_THROW_ON_ERROR);
        $available = collect($catalog)->filter(fn (array $item) => ($item['scope'] ?? $scope) === $scope
            && (! isset($item['module']) || in_array($item['module'], $modules, true))
            && (! isset($item['role']) || $user->hasRole($item['role']))
        )->values();

        $selected = $guide === null ? null : $available->firstWhere('id', $guide);
        abort_if($guide !== null && $selected === null, 404);

        if ($selected !== null) {
            $selected['video'] = $this->mediaUrl($selected['id'], 'mp4');
            $selected['preview'] = $this->mediaUrl($selected['id'], 'jpg');
        }

        return Inertia::render('Documentation', [
            'guides' => $available->map(fn (array $item) => [
                ...collect($item)->only(['id', 'group', 'title', 'summary'])->all(),
                'topics' => array_column($item['flows'], 0),
                'preview' => $this->mediaUrl($item['id'], 'jpg'),
            ]),
            'guide' => $selected,
        ]);
    }

    private function mediaUrl(string $id, string $extension): ?string
    {
        $path = "videos/documentacion/{$id}.{$extension}";

        return is_file(public_path($path)) ? asset($path) : null;
    }
}
