<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

class UploadSupervisorConfig extends Command
{
    protected $signature = 'area3:supervisor-config {--user= : User OS PHP-FPM situs, misalnya www} {--area4 : Tampilkan konfigurasi upload dan notifikasi untuk IT’S Area 4}';

    protected $description = 'Tampilkan konfigurasi Supervisor worker tanpa memasang atau menjalankan proses';

    public function handle(): int
    {
        $user = $this->option('user');
        if (! is_string($user) || ! preg_match('/\A[a-z_][a-z0-9_-]*\z/i', $user) || strtolower($user) === 'root') {
            $this->error('Isi --user dengan user OS PHP-FPM situs (misalnya www), bukan root.');

            return self::FAILURE;
        }

        $area4 = $this->option('area4');
        if ($area4 && rtrim((string) config('app.url'), '/') !== 'https://its.telkomakses-borneo.id') {
            $this->error('Konfigurasi worker Area 4 memerlukan APP_URL=https://its.telkomakses-borneo.id.');

            return self::FAILURE;
        }

        $paths = ['{{project}}' => base_path(), '{{storage}}' => storage_path(), '{{php}}' => PHP_BINARY];
        foreach ($paths as $path) {
            // Supervisor treats semicolons/comments and percent interpolation specially.
            // Fail closed instead of emitting an ambiguous executable configuration.
            if (! preg_match('#\A/[a-zA-Z0-9_./-]+\z#', $path) || str_contains($path, '..')) {
                $this->error('Path worker harus absolut tanpa spasi, karakter khusus atau segmen parent. Sesuaikan konfigurasi Supervisor secara manual.');

                return self::FAILURE;
            }
        }

        $configs = [];
        foreach ($area4 ? ['uploads', 'notifications'] : ['uploads'] as $worker) {
            $program = 'area3-'.$worker;
            $templatePath = base_path('deploy/supervisor/'.$program.'.conf.stub');
            $template = is_readable($templatePath) ? file_get_contents($templatePath) : false;
            if ($template === false) {
                $this->error('Template Supervisor tidak tersedia. Pastikan folder deploy ikut diunggah.');

                return self::FAILURE;
            }

            $configs[] = strtr($template, $paths + [
                '{{user}}' => $user,
                '[program:'.$program.']' => $area4 ? '[program:its-area4-'.$worker.']' : '[program:'.$program.']',
            ]);
        }
        $this->output->write(implode("\n", $configs));

        return self::SUCCESS;
    }
}
