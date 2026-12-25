<?php

namespace App\Http\Controllers;

use App\Services\AccountPlacement;
use App\Services\AccountRegistration;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

final class AccountRegistrationController extends Controller
{
    public function show(Request $request, AccountRegistration $service)
    {
        abort_unless(AccountRegistration::enabled(), 404);
        $ready = AccountRegistration::ready();
        $session = $request->session()->get(AccountRegistration::SESSION);
        $row = $ready && $session ? $service->submission($session['id']) : null;
        $open = $row && in_array($row->status, ['linking', 'pending'], true) && now()->lt($row->expires_at);
        $telegramVerified = $open && $service->telegramVerified($row);
        $telegramReady = $open && ! $telegramVerified && AccountRegistration::telegramReady();
        $deadline = $telegramReady ? $service->telegramDeadline($row) : null;
        $link = $deadline?->isFuture() && $row->link_hash && isset($session['token'])
            ? 'https://t.me/'.config('telegram.username').'?start=reg_'.$session['token'] : null;
        $retry = $row?->status === 'rejected' && $request->boolean('baru');

        return view('auth.register', compact('ready', 'row', 'open', 'telegramVerified', 'telegramReady', 'deadline', 'link', 'retry'));
    }

    public function start(Request $request, AccountRegistration $service)
    {
        abort_unless(AccountRegistration::ready(), 503, 'Migrasi registrasi belum diterapkan.');
        foreach (['username', 'email'] as $field) {
            if (is_string($value = $request->input($field))) {
                $request->merge([$field => Str::lower($value)]);
            }
        }
        $placementRules = app(AccountPlacement::class)->rules();
        $input = $request->validate([
            'name' => ['required', 'string', 'max:120', 'regex:/\A[^\p{C}<>]+\z/u'],
            'email' => ['required', 'email', 'max:255'],
            'username' => array_slice($placementRules['username'], 0, -1),
            'nik' => ['required', 'string', 'max:50', 'regex:/\A[A-Za-z0-9._-]+\z/'],
            'jabatan' => ['nullable', 'string', 'max:120', 'regex:/\A[^\p{C}<>]+\z/u'],
            'password' => [...AuthController::passwordRules(), 'not_regex:/\x00/'],
        ]);
        $current = $request->session()->get(AccountRegistration::SESSION);
        $row = $current ? $service->submission($current['id']) : null;
        abort_if($row && $row->status === 'pending' && now()->lt($row->expires_at), 409, 'Pengajuan aktif sedang ditinjau.');
        $request->session()->regenerate(true);
        $request->session()->put(AccountRegistration::SESSION, $service->start($input));

        return redirect()->route('register');
    }

    public function confirm(Request $request, AccountRegistration $service)
    {
        abort_unless(AccountRegistration::telegramReady(), 503, 'Pengaitan Telegram belum tersedia.');
        $session = $request->session()->get(AccountRegistration::SESSION);
        abort_unless($session, 404);
        $input = $request->validate(['registration_code' => ['required', 'string', 'regex:/^[0-9]{6}$/D']]);
        if (! $service->confirm($session['id'], $input['registration_code'])) {
            throw ValidationException::withMessages(['registration_code' => 'Kode tidak valid, kedaluwarsa, atau Telegram sudah terhubung ke akun lain.']);
        }

        return redirect()->route('register');
    }

    public function restart(Request $request, AccountRegistration $service)
    {
        abort_unless(AccountRegistration::telegramReady(), 503, 'Pengaitan Telegram belum tersedia.');
        $session = $request->session()->get(AccountRegistration::SESSION);
        abort_unless($session, 404);
        $session['token'] = $service->restart($session['id']);
        $request->session()->put(AccountRegistration::SESSION, $session);

        return redirect()->route('register');
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless(($request->attributes->get('area3.account')['code'] ?? null) === 'SUPERADMIN', 403);
        abort_unless(AccountRegistration::enabled(), 404);
    }

    public function index(Request $request, AccountRegistration $service)
    {
        $this->authorizeAdmin($request);
        abort_unless(Schema::hasTable('account_registrations'), 503, 'Migrasi registrasi belum diterapkan.');
        $request->validate(['page' => 'nullable|integer|min:1|max:10000']);
        $rows = DB::table('account_registrations')->where('status', 'pending')->where('expires_at', '>', now())
            ->orderByDesc('created_at')->orderBy('id')->simplePaginate(20, ['id', 'applicant']);
        $rows->through(fn ($row) => ['id' => $row->id, 'name' => $service->applicant($row)['name']]);

        return view('auth.registrations', compact('rows'));
    }

    public function review(Request $request, AccountRegistration $service, string $registration)
    {
        $this->authorizeAdmin($request);
        $row = $service->submission($registration);
        abort_unless($row && $row->status === 'pending' && now()->lt($row->expires_at), 404);
        $applicant = array_diff_key($service->applicant($row), ['password' => true]);
        $display = ['id' => $row->id, 'telegram_name' => $row->telegram_name, 'telegram_username' => $row->telegram_username,
            'telegram_verified' => $service->telegramVerified($row)];

        return view('auth.registration-review', ['row' => (object) $display, 'applicant' => $applicant, 'roles' => $service->roles()] + app(AccountPlacement::class)->options());
    }

    public function decide(Request $request, AccountRegistration $service, string $registration)
    {
        $this->authorizeAdmin($request);
        $rules = $request->input('decision') === 'approve' ? [
            'role' => ['required', Rule::in(array_keys($service->roles()))],
            'scope' => 'required|in:BRANCH,REGION',
            'branch_id' => 'required_if:scope,BRANCH|nullable|integer|min:1',
            'region_id' => 'required_if:scope,REGION|nullable|integer|min:1',
            'unit' => 'required|in:KONSTRUKSI,OPERATION',
        ] : [];
        $input = $request->validate(['decision' => 'required|in:approve,reject'] + $rules);
        abort_unless(AccountRegistration::ready(), 503, 'Migrasi registrasi belum diterapkan.');
        $service->decide($registration, (int) $request->user()->getKey(), $input['decision'] === 'approve', $input);

        return redirect()->route('accounts.registrations')->with('status', $input['decision'] === 'approve' ? 'Pengajuan disetujui. Akun aktif.' : 'Pengajuan ditolak.');
    }
}
