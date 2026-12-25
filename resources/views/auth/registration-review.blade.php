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
        <tr><th scope="row">Telegram</th><td>@if($row->telegram_verified) {{ $row->telegram_name }} @if($row->telegram_username) (&#64;{{ $row->telegram_username }})@endif @else Belum terverifikasi @endif</td></tr>
        <tr><th scope="row">ID pengajuan</th><td><code>{{ $row->id }}</code></td></tr>
    </tbody></table></div>
    <form class="access-form account-form" method="post" action="{{ route('accounts.registrations.decide', $row->id) }}" data-access-form data-registration-placement data-confirm="Setujui identitas dan penugasan ini untuk mengaktifkan akun?">
        @csrf<input type="hidden" name="decision" value="approve">
        <div class="account-grid">
            <div class="access-field"><label for="role">Peran</label><select id="role" name="role" required><option value="">Pilih peran</option>@foreach($roles as $code => $role)<option value="{{ $code }}" data-units="{{ $role['units'] }}" data-scopes="{{ $role['scopes'] }}" @selected(old('role') === $code)>{{ $role['name'] }} ({{ $code }})</option>@endforeach</select></div>
            <div class="access-field"><label for="unit">Unit kerja</label><select id="unit" name="unit" required><option value="">Pilih unit kerja</option>@foreach($workUnits as $unit)<option value="{{ $unit->code }}" @selected(old('unit') === $unit->code)>{{ $unit->name }}</option>@endforeach</select></div>
            <div class="access-field"><label for="scope">Cakupan akses</label><select id="scope" name="scope" required><option value="BRANCH">Branch</option><option value="REGION" @selected(old('scope') === 'REGION')>Region</option></select></div>
            <div class="access-field"><label for="branch_id">Branch (cakupan Branch)</label><select id="branch_id" name="branch_id"><option value="">Pilih Branch</option>@foreach($branches as $branch)<option value="{{ $branch->id_branch }}" @selected((string) old('branch_id') === (string) $branch->id_branch)>{{ $branch->name }} ({{ $branch->id_branch }})</option>@endforeach</select></div>
            <div class="access-field"><label for="region_id">Region (cakupan Region)</label><select id="region_id" name="region_id"><option value="">Pilih Region</option>@foreach($regions as $region)<option value="{{ $region->id_region }}" @selected((string) old('region_id') === (string) $region->id_region)>{{ $region->name }} ({{ $region->id_region }})</option>@endforeach</select></div>
        </div>
        <div class="account-form-actions"><button type="submit" class="access-button primary" data-submit-label="Menyetujui…">Setujui dan aktifkan akun</button></div>
    </form>
    <form class="access-form" method="post" action="{{ route('accounts.registrations.decide', $row->id) }}" data-access-form data-confirm="Tolak pengajuan akun ini?">
        @csrf<input type="hidden" name="decision" value="reject">
        <button type="submit" class="access-button" data-submit-label="Menolak…">Tolak pengajuan</button>
    </form>
</main>
@endsection
