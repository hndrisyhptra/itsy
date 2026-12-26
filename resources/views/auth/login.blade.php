@extends('auth.layout')
@section('content')
<main class="login-layout">
    <section class="login-form-panel">
        <div class="login-compact-brand">@include('auth.brand')</div>
        <div class="login-form-wrap">
            <span class="form-kicker">AREA 3 WORKSPACE</span>
            <h1>{{ $setup ? 'Siapkan akses pertama' : 'Semangat Pagi...!!' }}</h1>
            <p class="form-intro">{{ $setup ? 'Buat akun Superadmin untuk mulai mengelola pengguna dan menjalankan alur proyek.' : 'Masuk dengan akun Anda untuk melanjutkan Swakelola.' }}</p>
            @include('auth.errors')
            @if(session('registration_pending'))
                <div class="access-notice" role="alert" tabindex="-1" data-error-summary>
                    <strong>{{ session('registration_linking') ? 'Verifikasi Telegram belum selesai.' : 'Akun belum disetujui.' }}</strong>
                    <p>
                        {{ session('registration_linking') ? 'Selesaikan verifikasi dari browser pendaftaran.' : 'Pengajuan Anda masih menunggu persetujuan admin.' }}<br>
                        Jika Urgent bisa hubungi
                        <a href="https://t.me/hndrisyhptra" target="_blank" rel="noopener noreferrer">@hndrisyhptra</a> /
                        <a href="https://t.me/aufardp" target="_blank" rel="noopener noreferrer">@aufardp</a>
                    </p>
                    <a href="{{ route('register.status') }}">Cek status pendaftaran</a>
                </div>
            @endif
            <form method="post" action="{{ $setup ? route('setup') : route('login') }}" class="access-form" data-access-form @if($setup) data-confirm="Buat akun Superadmin pertama dengan data ini?" @endif>
                @csrf
                @if($setup)<div class="access-field"><label for="name">Nama lengkap</label><input id="name" name="name" value="{{ old('name') }}" autocomplete="name" required maxlength="255" placeholder="Nama administrator" autofocus></div>@endif
                <div class="access-field"><label for="username">Username</label><input id="username" name="username" value="{{ old('username') }}" autocomplete="username" required minlength="3" maxlength="50" pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,49}" placeholder="Username Anda" @if(!$setup) autofocus @endif></div>
                @if($setup)<div class="access-field"><label for="email">Email</label><input id="email" name="email" type="email" value="{{ old('email') }}" autocomplete="email" required maxlength="255" placeholder="nama@perusahaan.co.id"></div><details class="setup-placement"><summary>NIK & penempatan (opsional)</summary>@include('auth.placement')</details>@endif
                <div class="access-field"><label for="password">Kata sandi</label>@include('auth.password', ['autocomplete' => $setup ? 'new-password' : 'current-password', 'showPasswordHelp' => $setup])</div>
                @if($setup)
                    <div class="access-field"><label for="password_confirmation">Ulangi kata sandi</label>@include('auth.password', ['field' => 'password_confirmation', 'autocomplete' => 'new-password'])</div>
                    <p id="password-help" class="field-help">Minimal 12 karakter, mengandung huruf dan angka. Maksimal 72 byte.</p>
                @else
                    <div class="login-options"><label class="checkbox-label"><input type="checkbox" name="remember" value="1" @checked(old('remember'))> Ingat saya</label></div>
                @endif
                <button 
    class="access-button primary" 
    type="submit" 
    data-submit-label="{{ $setup ? 'Membuat akun…' : 'Memeriksa akun…' }}"
    style="position: relative; display: flex; justify-content: center; align-items: center;"
>
    <span style="text-align: center;">{{ $setup ? 'Buat akun & mulai' : 'LOGIN' }}</span>
    <span aria-hidden="true" style="position: absolute; right: 16px;">→</span>
</button>
            </form>
            @if(!$setup && config('account_registration.enabled'))<p class="field-help registration-link">Belum punya akun? <a href="{{ route('register') }}">Daftar akun</a></p>@endif
            <div class="login-help"><span class="help-icon">?</span><div><strong>Butuh bantuan akses?</strong><p>Hubungi administrator untuk akun, penugasan Branch, atau approval akun.</p></div></div>
            @if($setup)<p class="setup-note">Penyiapan ini hanya tersedia dari komputer lokal saat belum ada pengguna. Anda dapat menambahkan akun lain setelah masuk.</p>@endif
        </div>
        <footer class="login-footer"><small class="login-developer-credit">{{ config('app.developer_credit') }}</small></footer>
    </section>
</main>
@endsection
