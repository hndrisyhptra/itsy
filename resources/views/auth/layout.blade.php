<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#9FA1FF">
    <meta name="robots" content="noindex,nofollow">
    <link rel="icon" type="image/x-icon" href="{{ asset('favicon.ico') }}?v=1">
    <title>@yield('title', "Masuk · it's Area 3")</title>
    @vite('resources/js/area3/auth.ts')
</head>
<body class="access-page @yield('body-class')">
@yield('content')
@if (request()->routeIs('accounts.*'))
    <footer class="account-developer-footer"><small class="login-developer-credit">{{ config('app.developer_credit') }}</small></footer>
@endif
</body>
</html>
