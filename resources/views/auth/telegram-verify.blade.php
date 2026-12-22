@extends('auth.layout')
@section('title', "Verifikasi Telegram · it's Area 3")
@section('content')
<main class="login-layout">
    <section class="login-form-panel">
        <div class="login-compact-brand">@include('auth.brand')</div>
        <div class="login-form-wrap">
            <h1>Verifikasi dua langkah</h1>
            @include('auth.errors')
            @if($linked)
                <p class="form-intro">Minta kode dari bot IT’S, lalu masukkan kode yang diterima di chat pribadi Telegram.</p>
                <form method="post" action="{{ route('login.telegram.verify') }}" class="access-form" data-access-form>
                    @csrf
                    <div class="access-field">
                        <label for="otp_code">Kode Telegram</label>
                        <input id="otp_code" name="otp_code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required autofocus>
                    </div>
                    <button class="access-button primary" type="submit" data-submit-label="Memeriksa kode…">Verifikasi</button>
                </form>
                <form method="post" action="{{ route('login.telegram.send') }}" class="access-form" data-access-form>
                    @csrf
                    <button class="access-button" type="submit" data-submit-label="Mengirim kode…">Kirim kode ke Telegram</button>
                </form>
                <p class="field-help">Kode berlaku 3 menit. Tunggu 60 detik sebelum meminta kode baru.</p>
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
            <p class="field-help"><a href="{{ route('login') }}">Kembali ke halaman masuk</a></p>
        </div>
        <footer class="login-footer"><small class="login-developer-credit">{{ config('app.developer_credit') }}</small></footer>
    </section>
</main>
@endsection
