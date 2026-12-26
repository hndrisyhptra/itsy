@extends('auth.layout')
@section('title', 'Tinjau Pengajuan Akun · '.config('app.name'))
@section('body-class', 'account-page')
@section('content')
<header class="accounts-header">@include('auth.brand')<a class="access-button" href="{{ route('accounts.registrations') }}">← Pengajuan Akun</a></header>
<main class="accounts-content account-editor">
    <h1>Tinjau pengajuan akun</h1>
    @include('auth.errors')
    <div class="access-table-wrap"><table class="access-table"><tbody>
        @foreach(['name'=>'Nama','username'=>'Username','nik'=>'NIK pegawai','email'=>'Email kerja','jabatan'=>'Jabatan'] as $key => $label)
            <tr><th scope="row">{{ $label }}</th><td>{{ $applicant[$key] ?? '—' }}</td></tr>
        @endforeach
        @if($requestedAccess !== null)
            <tr><th scope="row">Akses yang diminta</th><td>{{ $requestedAccess['label'] }}</td></tr>
        @endif
        <tr><th scope="row">Telegram</th><td>@if($row->telegram_verified) {{ $row->telegram_name }} @if($row->telegram_username) (&#64;{{ $row->telegram_username }})@endif @else Belum terverifikasi @endif</td></tr>
        <tr><th scope="row">ID pengajuan</th><td><code>{{ $row->id }}</code></td></tr>
    </tbody></table></div>
    @if(!$row->telegram_verified)
        <p class="access-notice">Pemohon perlu memverifikasi Telegram sebelum akun dapat disetujui.</p>
    @endif
    <form class="access-form account-form" method="post" action="{{ route('accounts.registrations.decide', $row->id) }}" data-access-form data-registration-placement data-confirm="Setujui identitas dan penugasan ini untuk mengaktifkan akun?">
        @csrf<input type="hidden" name="decision" value="approve">
        @if($requestedAccess === null)
            @include('auth.registration-placement')
        @endif
        <div class="account-form-actions"><button type="submit" class="access-button primary" @if($row->telegram_verified) data-submit-label="Menyetujui…" @else disabled @endif>Setujui dan aktifkan akun</button></div>
    </form>
    <form class="access-form" method="post" action="{{ route('accounts.registrations.decide', $row->id) }}" data-access-form data-confirm="Tolak pengajuan akun ini?">
        @csrf<input type="hidden" name="decision" value="reject">
        <button type="submit" class="access-button" data-submit-label="Menolak…">Tolak pengajuan</button>
    </form>
</main>
@endsection
