@extends('auth.layout')
@section('title', 'Daftar akun · '.config('app.name'))
@section('content')
<main class="login-layout">
    <section class="login-form-panel">
        <div class="login-compact-brand">@include('auth.brand')</div>
        <div class="login-form-wrap otp-card">
            <h1>{{ $statusOnly ? 'Status pendaftaran' : 'Daftar akun' }}</h1>
            @include('auth.errors')
            @if(!$ready)
                <p class="form-intro">Form pendaftaran belum siap. Administrator perlu menjalankan migrasi registrasi.</p>
            @elseif($row?->status === 'approved')
                <p class="access-notice" role="status">Akun disetujui. Masuk dengan username dan kata sandi Anda. Kode OTP akan dikirim ke Telegram yang tertaut.</p>
            @elseif($row?->status === 'rejected' && !$retry)
                <p class="access-notice" role="status">Pengajuan ditolak. Hubungi administrator bila perlu mendaftar kembali.</p>
                <p class="registration-link field-help"><a href="{{ route('register', ['baru' => 1]) }}">Ajukan kembali</a></p>
            @elseif($open)
                <p class="access-notice" role="status">{{ $row->status === 'linking' ? 'Verifikasi Telegram untuk mengirim pengajuan.' : 'Pengajuan menunggu persetujuan Superadmin.' }}</p>
                @if($telegramVerified)
                    <p class="form-intro">Telegram sudah diverifikasi dan akan ikut tertaut saat akun disetujui.</p>
                @elseif($telegramReady)
                    <p class="form-intro">Hubungkan Telegram dan masukkan kode verifikasi. Telegram ini akan menerima OTP setiap kali Anda login setelah akun disetujui.</p>
                    @if($deadline?->isFuture() && $row->attempts < 5)
                        @if($link)<p class="registration-link"><a class="access-button" href="{{ $link }}" target="_blank" rel="noopener noreferrer">Buka Bot Telegram</a></p>@endif
                        <form method="post" action="{{ route('register.confirm') }}" class="access-form" data-access-form>
                            @csrf
                            <div class="access-field"><label for="registration-code">Kode pengaitan Telegram</label><input id="registration-code" name="registration_code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></div>
                            <button class="access-button primary" data-submit-label="Memeriksa kode…" type="submit">Verifikasi Telegram</button>
                        </form>
                    @endif
                    @if(!$deadline || $deadline->lte(now()->addMinutes(9)))
                        <form method="post" action="{{ route('register.restart') }}" class="registration-link" data-access-form data-confirm="Buat tautan pengaitan Telegram?">
                            @csrf<button class="access-button" type="submit" data-submit-label="Membuat tautan…">{{ $deadline ? 'Buat tautan baru' : 'Hubungkan Telegram' }}</button>
                        </form>
                    @endif
                @elseif(!$originalSession)
                    <p class="form-intro">Gunakan browser yang dipakai saat mendaftar jika perlu menautkan Telegram.</p>
                @else
                    <p class="form-intro">Verifikasi Telegram belum tersedia. Hubungi administrator.</p>
                @endif
                <p class="registration-link field-help"><a href="{{ route('register.status') }}">Muat ulang status</a></p>
            @elseif($statusOnly)
                <p class="form-intro">{{ $row ? 'Masa berlaku pengajuan sudah habis. Silakan daftar kembali.' : 'Masukkan username dan kata sandi pendaftaran di halaman masuk untuk melihat status dari browser ini.' }}</p>
                @if($row)<p class="registration-link"><a class="access-button" href="{{ route('register') }}">Daftar kembali</a></p>@endif
            @elseif(!$canLink)
                <p class="form-intro">Registrasi belum tersedia. Hubungi administrator untuk menyiapkan Telegram.</p>
            @else
                <p class="form-intro">{{ $row && !$retry ? 'Pengajuan sebelumnya telah kedaluwarsa. Ajukan kembali.' : 'Isi data, buat kata sandi, lalu verifikasi Telegram untuk mengajukan akun.' }}</p>
                <form method="post" action="{{ route('register.start') }}" class="access-form" data-access-form data-registration-placement data-confirm="Ajukan pendaftaran akun dengan data ini?">
                    @csrf
                    <div class="access-field"><label for="name">Nama lengkap</label><input id="name" name="name" value="{{ old('name') }}" autocomplete="name" maxlength="120" required></div>
                    <div class="access-field"><label for="username">Username</label><input id="username" name="username" value="{{ old('username') }}" autocomplete="username" minlength="3" maxlength="50" @error('username') aria-invalid="true" @enderror required></div>
                    <div class="access-field"><label for="email">Email</label><input id="email" name="email" value="{{ old('email') }}" type="email" autocomplete="email" maxlength="255" required></div>
                    <div class="access-field"><label for="nik">NIK</label><input id="nik" name="nik" value="{{ old('nik') }}" maxlength="50" required></div>
                    <div class="access-field"><label for="jabatan">Jabatan</label><input id="jabatan" name="jabatan" value="{{ old('jabatan') }}" maxlength="120"></div>
                    @include('auth.registration-placement')
                    <div class="access-field"><label for="password">Kata sandi</label>@include('auth.password', ['autocomplete'=>'new-password','minimum'=>$passwordMinimum])</div>
                    <div class="access-field"><label for="password_confirmation">Ulangi kata sandi</label>@include('auth.password', ['field'=>'password_confirmation','autocomplete'=>'new-password','minimum'=>$passwordMinimum])</div>
                    <p id="password-help" class="field-help">Minimal {{ $passwordMinimum }} karakter dengan huruf dan angka.</p>
                    <button class="access-button primary" data-submit-label="Menyimpan data…" type="submit">Lanjut ke verifikasi Telegram</button>
                </form>
                <p class="registration-link field-help">Sudah mendaftar? <a href="{{ route('register.status') }}">Cek status pendaftaran</a></p>
            @endif
            <p class="registration-link field-help"><a href="{{ route('login') }}">Kembali ke halaman masuk</a></p>
        </div>
        <footer class="login-footer"><small class="login-developer-credit">{{ config('app.developer_credit') }}</small></footer>
    </section>
</main>
@endsection
