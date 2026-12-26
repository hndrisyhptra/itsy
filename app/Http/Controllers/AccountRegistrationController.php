<?php

namespace App\Http\Controllers;

use App\Services\AccountPlacement;
use App\Services\AccountRegistration;
use App\Services\WorkUnitAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

final class AccountRegistrationController extends Controller
{
    private const PASSWORD_MINIMUM = 8;

    public function show(Request $request, AccountRegistration $service)
    {
        abort_unless(AccountRegistration::enabled(), 404);
        $ready = AccountRegistration::ready();
        $session = $request->session()->get(AccountRegistration::SESSION);
        $row = $ready && $session ? $service->submission($session['id']) : null;
        $statusOnly = $request->routeIs('register.status');
        $originalSession = ! ($session['status_only'] ?? false);
        $open = $row && in_array($row->status, ['linking', 'pending'], true) && now()->lt($row->expires_at);
        $telegramVerified = $open && $service->telegramVerified($row);
        $canLink = $ready && AccountRegistration::telegramReady();
        $telegramReady = $open && $originalSession && ! $telegramVerified && $canLink;
        $deadline = $telegramReady ? $service->telegramDeadline($row) : null;
        $link = $deadline?->isFuture() && $row->link_hash && isset($session['token'])
            ? 'https://t.me/'.config('telegram.username').'?start=reg_'.$session['token'] : null;
        $retry = $row?->status === 'rejected' && $request->boolean('baru');

        $showForm = $canLink && ! $open && ! $statusOnly && $row?->status !== 'approved'
            && ($row?->status !== 'rejected' || $retry);

        return view('auth.register', compact('ready', 'row', 'open', 'telegramVerified', 'telegramReady', 'deadline', 'link', 'retry', 'statusOnly', 'originalSession', 'canLink') + [
            'passwordMinimum' => self::PASSWORD_MINIMUM,
        ] + ($showForm ? $this->placementOptions($service) : []));
    }

    public function start(Request $request, AccountRegistration $service)
    {
        abort_unless(AccountRegistration::ready(), 503, 'Migrasi registrasi belum diterapkan.');
        abort_unless(AccountRegistration::telegramReady(), 503, 'Registrasi belum tersedia. Hubungi administrator untuk menyiapkan Telegram.');
        foreach (['username', 'email'] as $field) {
            if (is_string($value = $request->input($field))) {
                $request->merge([$field => Str::lower($value)]);
            }
        }
        $input = $request->validate([
            'name' => ['required', 'string', 'max:120', 'regex:/\A[^\p{C}<>]+\z/u'],
            'email' => ['required', 'email', 'max:255'],
            'username' => app(AccountPlacement::class)->usernameFormatRules(),
            'nik' => ['required', 'string', 'max:50', 'regex:/\A[A-Za-z0-9._-]+\z/'],
            'jabatan' => ['nullable', 'string', 'max:120', 'regex:/\A[^\p{C}<>]+\z/u'],
            'password' => [...AuthController::passwordRules(minimum: self::PASSWORD_MINIMUM), 'not_regex:/\x00/'],
        ] + $this->placementRules($service, required: true));
        $current = $request->session()->get(AccountRegistration::SESSION);
        $row = $current ? $service->submission($current['id'], ['status', 'expires_at']) : null;
        abort_if($row && in_array($row->status, ['linking', 'pending'], true) && now()->lt($row->expires_at), 409, 'Selesaikan pengajuan yang masih aktif.');
        $conflicts = $service->identityConflicts($input);
        if ($conflicts) {
            throw ValidationException::withMessages(array_intersect_key([
                'username' => 'Tidak bisa daftar karena username sudah terpakai.',
                'nik' => 'Tidak bisa daftar karena NIK sudah terdaftar.',
            ], array_flip($conflicts)));
        }
        $submission = $service->start($input);
        $request->session()->regenerate(true);
        $request->session()->put(AccountRegistration::SESSION, $submission);

        return redirect()->route('register');
    }

    public function confirm(Request $request, AccountRegistration $service)
    {
        abort_unless(AccountRegistration::telegramReady(), 503, 'Pengaitan Telegram belum tersedia.');
        $session = $request->session()->get(AccountRegistration::SESSION);
        abort_unless($session, 404);
        abort_if($session['status_only'] ?? false, 403, 'Lanjutkan pengaitan Telegram dari browser pendaftaran.');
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
        abort_if($session['status_only'] ?? false, 403, 'Lanjutkan pengaitan Telegram dari browser pendaftaran.');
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
        $row = $service->submission($registration, ['id', 'status', 'expires_at', 'applicant', 'telegram_name', 'telegram_username', 'chat_hash', 'chat_cipher', 'code_hash']);
        abort_unless($row && $row->status === 'pending' && now()->lt($row->expires_at), 404);
        $applicant = array_diff_key($service->applicant($row), ['password' => true]);
        $display = ['id' => $row->id, 'telegram_name' => $row->telegram_name, 'telegram_username' => $row->telegram_username,
            'telegram_verified' => $service->telegramVerified($row)];

        $requestedAccess = $applicant['requested_access'] ?? null;

        return view('auth.registration-review', ['row' => (object) $display, 'applicant' => $applicant, 'requestedAccess' => $requestedAccess]
            + ($requestedAccess === null ? $this->placementOptions($service) : []));
    }

    private function placementOptions(AccountRegistration $service): array
    {
        $options = app(AccountPlacement::class)->options(includeServiceAreas: false);
        $roles = [];
        foreach ($service->roles() as $code => $name) {
            $roles[$code] = [
                'name' => $name,
                'units' => $options['workUnits']->filter(fn ($unit) => WorkUnitAccess::units($code, $unit->code))->pluck('code')->implode(' '),
                'scopes' => implode(' ', $service->scopesForRole($code)),
            ];
        }

        return ['roles' => $roles] + $options;
    }

    private function placementRules(AccountRegistration $service, bool $required): array
    {
        $presence = $required ? ['required'] : ['sometimes', 'required'];

        return [
            'role' => [...$presence, Rule::in(array_keys($service->roles()))],
            'scope' => [...$presence, 'in:BRANCH,REGION'],
            'branch_id' => 'required_if:scope,BRANCH|nullable|integer|min:1',
            'region_id' => 'required_if:scope,REGION|nullable|integer|min:1',
            'unit' => [...$presence, 'in:KONSTRUKSI,OPERATION'],
        ];
    }

    public function decide(Request $request, AccountRegistration $service, string $registration)
    {
        $this->authorizeAdmin($request);
        $rules = $request->input('decision') === 'approve' ? $this->placementRules($service, required: false) : [];
        $input = $request->validate(['decision' => 'required|in:approve,reject'] + $rules);
        abort_unless(AccountRegistration::ready(), 503, 'Migrasi registrasi belum diterapkan.');
        try {
            $service->decide($registration, (int) $request->user()->getKey(), $input['decision'] === 'approve', $input);
        } catch (HttpExceptionInterface $error) {
            if ($error->getStatusCode() !== 422 || $request->expectsJson()) {
                throw $error;
            }

            return redirect()->route('accounts.registrations.review', $registration)
                ->withInput($input)->withErrors(['approval' => $error->getMessage()]);
        }

        return redirect()->route('accounts.registrations')->with('status', $input['decision'] === 'approve' ? 'Pengajuan disetujui. Akun aktif.' : 'Pengajuan ditolak.');
    }
}
