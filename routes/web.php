<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AccountRegistrationController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BudgetPidController;
use App\Http\Controllers\DashboardBudgetController;
use App\Http\Controllers\FinanceDocumentController;
use App\Http\Controllers\FinancePaymentCatalogController;
use App\Http\Controllers\MandorMasterController;
use App\Http\Controllers\MasterDesignatorController;
use App\Http\Controllers\NegotiationProjectController;
use App\Http\Controllers\PaymentProjectController;
use App\Http\Controllers\ProfilePasswordController;
use App\Http\Controllers\PrototypeBoqController;
use App\Http\Controllers\PrototypeController;
use App\Http\Controllers\PrototypeExportController;
use App\Http\Controllers\PrototypeScanController;
use App\Http\Controllers\RoleCatalogController;
use App\Http\Controllers\TelegramController;
use App\Http\Controllers\TelegramLoginController;
use App\Http\Controllers\TermWorkEvidenceController;
use App\Http\Controllers\UploadQueueController;
use App\Http\Middleware\ActiveAccount;
use App\Http\Middleware\ExpireAuthenticatedSession;
use App\Http\Middleware\PrivatePrototype;
use App\Http\Middleware\RequireTelegramLogin;
use Illuminate\Support\Facades\Route;

Route::post('/api/telegram/webhook', [TelegramController::class, 'webhook'])->middleware('throttle:120,1');

Route::middleware([PrivatePrototype::class, ExpireAuthenticatedSession::class])->group(function () {
    Route::middleware('guest')->group(function () {
        Route::get('/daftar', [AccountRegistrationController::class, 'show'])->name('register');
        Route::get('/daftar/status', [AccountRegistrationController::class, 'show'])->name('register.status');
        Route::post('/daftar', [AccountRegistrationController::class, 'start'])->middleware('throttle:5,10,register-start')->name('register.start');
        Route::post('/daftar/konfirmasi', [AccountRegistrationController::class, 'confirm'])->middleware('throttle:10,10,register-confirm')->name('register.confirm');
        Route::post('/daftar/tautan-baru', [AccountRegistrationController::class, 'restart'])->middleware('throttle:3,10,register-link')->name('register.restart');
        Route::get('/login', [AuthController::class, 'show'])->name('login');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:20,1');
        Route::post('/setup', [AuthController::class, 'setup'])->middleware('throttle:5,1')->name('setup');
        Route::get('/login/telegram', [TelegramLoginController::class, 'show'])->name('login.telegram');
        Route::post('/login/telegram/send', [TelegramLoginController::class, 'send'])->middleware('throttle:12,1')->name('login.telegram.send');
        Route::post('/login/telegram/verify', [TelegramLoginController::class, 'verify'])->middleware('throttle:20,1')->name('login.telegram.verify');
        Route::post('/login/telegram/enroll', [TelegramLoginController::class, 'enroll'])->middleware('throttle:6,1')->name('login.telegram.enroll');
    });
    Route::middleware(['auth', 'auth.session', ActiveAccount::class, RequireTelegramLogin::class])->group(function () {
        Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
        Route::match(['HEAD'], '/api/account/session', fn () => response()->noContent());
        Route::get('/api/telegram/profile', [TelegramController::class, 'profile'])->middleware('throttle:60,1');
        Route::post('/api/telegram/profile', [TelegramController::class, 'changeProfile'])->middleware('throttle:10,1');
        Route::get('/api/telegram/admin', [TelegramController::class, 'admin'])->middleware('throttle:60,1');
        Route::post('/api/telegram/admin', [TelegramController::class, 'changeAdmin'])->middleware('throttle:20,1');
        Route::put('/api/account/password', [ProfilePasswordController::class, 'update'])->middleware('throttle:5,1')->name('account.password.update');
        Route::get('/api/account/roles', [RoleCatalogController::class, 'index'])->middleware('throttle:120,1');
        Route::post('/api/account/roles', [RoleCatalogController::class, 'store'])->middleware('throttle:60,1');
        Route::get('/akun/pengajuan', [AccountRegistrationController::class, 'index'])->name('accounts.registrations');
        Route::get('/akun/pengajuan/{registration}', [AccountRegistrationController::class, 'review'])->whereUuid('registration')->name('accounts.registrations.review');
        Route::post('/akun/pengajuan/{registration}', [AccountRegistrationController::class, 'decide'])->whereUuid('registration')->middleware('throttle:20,1')->name('accounts.registrations.decide');
        Route::get('/akun', [AccountController::class, 'index'])->name('accounts.index');
        Route::get('/akun/baru', [AccountController::class, 'edit'])->name('accounts.create');
        Route::post('/akun', [AccountController::class, 'save'])->name('accounts.store');
        Route::get('/akun/{user}/edit', [AccountController::class, 'edit'])->name('accounts.edit');
        Route::put('/akun/{user}', [AccountController::class, 'save'])->name('accounts.update');
        Route::delete('/akun/{user}', [AccountController::class, 'destroy'])->name('accounts.destroy');
        Route::get('/api/finance/payments', FinancePaymentCatalogController::class)->middleware('throttle:120,1');
        Route::match(['get', 'post'], '/api/finance/spk/{spk}/payee', [FinanceDocumentController::class, 'payee'])->where('spk', '[a-zA-Z0-9-]{3,100}')->middleware('throttle:60,1');
        Route::match(['get', 'post'], '/api/finance/terms/{term}/kasbon', [FinanceDocumentController::class, 'kasbon'])->where('term', '[a-zA-Z0-9-]{3,100}')->middleware('throttle:60,1');
        Route::post('/api/finance/uploads/{kind}/{document}', [FinanceDocumentController::class, 'upload'])->where('kind', 'mandor-ktp|mandor-bank|transfer-proof')->where('document', '[a-zA-Z0-9-]{3,100}')->middleware('throttle:prototype-scans');
        Route::get('/api/finance/files/{file}', [FinanceDocumentController::class, 'file'])->whereUuid('file');
        Route::get('/api/prototype/state', [PrototypeController::class, 'state'])->name('prototype.state');
        Route::get('/api/prototype/revision', [PrototypeController::class, 'revision'])->name('prototype.revision')->middleware('throttle:60,1');
        Route::get('/api/prototype/negotiation/projects', [NegotiationProjectController::class, 'projects'])->middleware('throttle:120,1');
        Route::get('/api/prototype/negotiation/projects/{project}/plans', [NegotiationProjectController::class, 'plans'])->whereUuid('project')->middleware('throttle:120,1');
        Route::get('/api/prototype/payment-selection/projects', [PaymentProjectController::class, 'projects'])->middleware('throttle:120,1');
        Route::get('/api/prototype/payment-selection/projects/{project}/orders', [PaymentProjectController::class, 'orders'])->whereUuid('project')->middleware('throttle:120,1');
        Route::get('/api/mandors/template', [MandorMasterController::class, 'template'])->middleware('throttle:20,1');
        Route::post('/api/mandors/import', [MandorMasterController::class, 'import'])->middleware('throttle:10,1');
        Route::get('/api/mandors', [MandorMasterController::class, 'index'])->middleware('throttle:120,1');
        Route::post('/api/mandors', [MandorMasterController::class, 'store'])->middleware('throttle:30,1');
        Route::get('/api/mandors/files/{file}', [MandorMasterController::class, 'file'])->whereUuid('file');
        Route::get('/api/mandors/{mandor}', [MandorMasterController::class, 'show'])->whereUuid('mandor')->middleware('throttle:60,1');
        Route::post('/api/mandors/{mandor}/uploads/{kind}', [MandorMasterController::class, 'upload'])->whereUuid('mandor')->where('kind', 'master-ktp|master-bank')->middleware('throttle:prototype-scans');
        Route::post('/api/finance/spk/{spk}/mandor', [MandorMasterController::class, 'apply'])->where('spk', '[a-zA-Z0-9-]{3,100}')->middleware('throttle:30,1');
        Route::get('/api/masters', [MasterDesignatorController::class, 'index']);
        Route::get('/api/budgeting-pid', [BudgetPidController::class, 'index'])->middleware('throttle:120,1');
        Route::get('/api/dashboard/budget', DashboardBudgetController::class)->middleware('throttle:120,1');
        Route::get('/api/budgeting-pid/reference', [BudgetPidController::class, 'reference'])->middleware('throttle:60,1');
        Route::match(['get', 'post'], '/api/budgeting-pid/branch', [BudgetPidController::class, 'branch'])->middleware('throttle:30,1');
        Route::post('/api/budgeting-pid/import', [BudgetPidController::class, 'import'])->middleware('throttle:10,1');
        Route::get('/api/masters/{entity}/template', [MasterDesignatorController::class, 'template'])->where('entity', 'designator|khs')->middleware('throttle:20,1');
        Route::post('/api/masters/{entity}/import', [MasterDesignatorController::class, 'import'])->where('entity', 'designator|khs')->middleware('throttle:20,1');
        Route::post('/api/uploads/boq', [UploadQueueController::class, 'store'])->middleware('throttle:prototype-scans');
        Route::post('/api/uploads/payments/{term}/evidence', [UploadQueueController::class, 'store'])->where('term', '[a-zA-Z0-9-]{3,100}')->middleware('throttle:prototype-scans');
        Route::get('/api/uploads', [UploadQueueController::class, 'index']);
        Route::get('/api/uploads/{task}', [UploadQueueController::class, 'show'])->whereUuid('task');
        Route::post('/api/uploads/{task}/resume', [UploadQueueController::class, 'resume'])->whereUuid('task')->middleware('throttle:5,1');
        Route::post('/api/masters/{entity}', [MasterDesignatorController::class, 'store'])->where('entity', 'designator|khs|paket-khs')->middleware('throttle:60,1');
        Route::post('/api/prototype/commands', [PrototypeController::class, 'command'])->middleware('throttle:180,1')->name('prototype.commands');
        Route::get('/api/prototype/exports/csv', PrototypeExportController::class)->middleware('throttle:30,1')->name('prototype.csv');
        Route::get('/api/prototype/backup', [PrototypeController::class, 'backup'])->middleware('throttle:30,1')->name('prototype.backup');
        Route::post('/api/prototype/boq/import', [PrototypeBoqController::class, 'store'])->middleware('throttle:prototype-scans');
        Route::get('/api/prototype/boq/{project}/source', [PrototypeBoqController::class, 'show'])->where('project', '[a-zA-Z0-9-]{3,100}');
        Route::post('/api/prototype/payments/{term}/scan', [PrototypeScanController::class, 'store'])->where('term', '[a-zA-Z0-9-]{3,100}')->middleware('throttle:prototype-scans');
        Route::get('/api/prototype/payments/{term}/scan', [PrototypeScanController::class, 'show'])->where('term', '[a-zA-Z0-9-]{3,100}');
        Route::post('/api/prototype/payments/{term}/work-evidence', [TermWorkEvidenceController::class, 'store'])->where('term', '[a-zA-Z0-9-]{3,100}')->middleware('throttle:prototype-scans');
        Route::get('/api/prototype/payments/{term}/work-evidence/{evidence}', [TermWorkEvidenceController::class, 'show'])->where('term', '[a-zA-Z0-9-]{3,100}')->whereUuid('evidence');
        Route::post('/api/prototype/payments/{term}/ba-evidence', [TermWorkEvidenceController::class, 'store'])
            ->where('term', '[a-zA-Z0-9-]{3,100}')->middleware('throttle:prototype-scans')->name('prototype.ba-evidence.store');
        Route::get('/api/prototype/payments/{term}/ba-evidence/{evidence}', [TermWorkEvidenceController::class, 'show'])
            ->where('term', '[a-zA-Z0-9-]{3,100}')->whereUuid('evidence')->name('prototype.ba-evidence.show');
        Route::get('/api/prototype/payments/{term}/receipt-evidence', [MandorMasterController::class, 'receiptEvidence'])
            ->where('term', '[a-zA-Z0-9-]{3,100}');
        Route::get('/', fn () => redirect()->route('prototype.dashboard'));
        Route::get('/dashboard', [PrototypeController::class, 'show'])->name('prototype.dashboard');
        Route::get('/{module}/{path?}', [PrototypeController::class, 'show'])
            ->where('module', 'project-plan|boq|ba-kh|spk|ba-rp|termin|inbox|ba-pp|barm|bappm|ba-eviden|kuitansi|eviden-mandor|if-project|unduh-berkas|master-designator|master-khs|master-mandor|budgeting-pid|laporan|pengaturan')
            ->where('path', '[a-zA-Z0-9/-]+');
    });
});
