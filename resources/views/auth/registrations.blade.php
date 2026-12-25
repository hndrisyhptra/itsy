@extends('auth.layout')
@section('title', 'Pengajuan Akun · '.config('app.name'))
@section('body-class', 'account-page')
@section('content')
<header class="accounts-header">@include('auth.brand')<a class="access-button" href="{{ route('accounts.index') }}">← Kelola Akun</a></header>
<main class="accounts-content">
    <h1>Pengajuan Akun</h1>
    <p>Periksa identitas pemohon dan tentukan penugasannya sebelum menyetujui.</p>
    @include('auth.errors')
    <p class="registration-link field-help">Superadmin yang sudah tertaut dapat mengirim <code>/registrasi</code> ke chat pribadi bot untuk meninjau daftar dan menyetujui dari Telegram.</p>
    <div class="access-table-wrap">
        <table class="access-table"><thead><tr><th>Nama</th><th>ID pengajuan</th><th>Aksi</th></tr></thead><tbody>
            @forelse($rows as $row)
                <tr><td>{{ $row['name'] }}</td><td><code>{{ $row['id'] }}</code></td><td><a href="{{ route('accounts.registrations.review', $row['id']) }}">Tinjau</a></td></tr>
            @empty
                <tr><td colspan="3" class="accounts-empty">Tidak ada pengajuan yang menunggu persetujuan.</td></tr>
            @endforelse
        </tbody></table>
    </div>
    <nav class="account-form-actions" aria-label="Halaman pengajuan">
        @if($rows->previousPageUrl())<a class="access-button" href="{{ $rows->previousPageUrl() }}">Sebelumnya</a>@endif
        @if($rows->nextPageUrl())<a class="access-button" href="{{ $rows->nextPageUrl() }}">Berikutnya</a>@endif
    </nav>
</main>
@endsection
