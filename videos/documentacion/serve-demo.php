<?php

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Foundation\Vite;
use Illuminate\Http\Request;

if (getenv('APP_ENV') !== 'testing' || basename(getenv('DOCUMENTATION_DB')) !== 'documentation.sqlite') {
    http_response_code(403);
    exit;
}

$public = realpath(__DIR__.'/../../public');
$file = realpath($public.parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
if ($file && str_starts_with($file, $public.DIRECTORY_SEPARATOR) && is_file($file) && pathinfo($file, PATHINFO_EXTENSION) !== 'php') {
    return false;
}

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$kernel = $app->make(Kernel::class);
$kernel->bootstrap();
$app->make(Vite::class)->useHotFile(getenv('DOCUMENTATION_DB').'.hot');
$request = Request::capture();
$response = $kernel->handle($request)->send();
$kernel->terminate($request, $response);
