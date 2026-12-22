@extends('auth.layout')
@section('title', "Verifikasi Telegram · it's Area 3")
@section('content')
<main class="login-layout">
    <section class="login-form-panel">
        <div class="login-compact-brand">@include('auth.brand')</div>
        <div class="login-form-wrap otp-card">
            <div class="otp-mark" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-3 7-9V6l-7-3-7 3v7c0 6 7 9 7 9Z"/><path d="m9 12 2 2 4-4"/></svg>
            </div>
            <h1>Verifikasi dua langkah</h1>
            @include('auth.errors')
            @if($linked)
                <p class="form-intro">Masukkan 6 digit dari chat pribadi bot IT’S. Kode berlaku {{ $codeValidMinutes }} menit.</p>
                <form method="post" action="{{ route('login.telegram.verify') }}" class="access-form otp-form" data-access-form>
                    @csrf
                    <div class="access-field">
                        <label for="otp_code">Kode Telegram</label>
                        <div class="otp-entry" data-otp-entry>
                            <input id="otp_code" name="otp_code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" spellcheck="false" required autofocus>
                            <div class="otp-digits" aria-hidden="true">
                                @for ($digit = 0; $digit < 6; $digit++)
                                    <span data-otp-digit></span>
                                @endfor
                            </div>
                        </div>
                    </div>
                    <button class="access-button primary" type="submit" data-submit-label="Memeriksa kode…">Verifikasi</button>
                </form>
                <form method="post" action="{{ route('login.telegram.send') }}" class="otp-resend" data-access-form data-otp-resend="{{ $waitSeconds }}">
                    @csrf
                    <button class="access-button otp-resend-button" type="submit" data-submit-label="Mengirim kode…" @disabled($waitSeconds > 0)>Kirim ulang kode</button>
                    <span class="otp-countdown" data-otp-countdown aria-hidden="true">{{ $waitSeconds > 0 ? sprintf('%02d:%02d', intdiv($waitSeconds, 60), $waitSeconds % 60) : '' }}</span>
                    <span class="otp-sr-only" role="status" data-otp-ready>{{ $waitSeconds > 0 ? 'Pengiriman ulang tersedia dalam '.$waitSeconds.' detik.' : '' }}</span>
                    <noscript><p class="field-help">Muat ulang halaman setelah jeda untuk mengirim ulang kode.</p></noscript>
                </form>
            @elseif($enrolling)
                <p class="form-intro">Buka tautan yang diberikan administrator, tekan Start di chat pribadi bot, lalu masukkan kode pendaftaran Anda.</p>
                <form method="post" action="{{ route('login.telegram.enroll') }}" class="access-form" data-access-form>
                    @csrf
                    <div class="access-field">
                        <label for="enrollment_code">Kode pendaftaran</label>
                        <input id="enrollment_code" name="enrollment_code" autocomplete="off" autocapitalize="off" spellcheck="false" pattern="[a-f0-9]{32}" maxlength="32" required>
                    </div>
                    <button class="access-button primary" type="submit">Konfirmasi Telegram</button>
                </form>
            @else
                <p class="form-intro">Telegram akun ini belum siap untuk verifikasi. Hubungi administrator untuk mendaftarkan atau memulihkan pengaitan.</p>
            @endif
            <p class="field-help otp-back"><a href="{{ route('login') }}">Kembali ke halaman masuk</a></p>
        </div>
        <footer class="login-footer"><small class="login-developer-credit">{{ config('app.developer_credit') }}</small></footer>
    </section>
</main>
@endsection
