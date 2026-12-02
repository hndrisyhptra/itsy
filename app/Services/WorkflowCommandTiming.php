<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/** Request-local numeric timings, without query logging, bindings, names or document contents. */
final class WorkflowCommandTiming
{
    private float $started;

    private float $last;

    private float $sqlStarted;

    private array $phases = [];

    public function __construct()
    {
        $this->started = $this->last = hrtime(true) / 1e6;
        $this->sqlStarted = DB::connection()->totalQueryDuration();
    }

    public function mark(string $phase): void
    {
        $now = hrtime(true) / 1e6;
        $this->phases[$phase] = ($this->phases[$phase] ?? 0) + $now - $this->last;
        $this->last = $now;
    }

    public function finish(string $command, string $uuid, bool $committed): void
    {
        $this->phases['total'] = hrtime(true) / 1e6 - $this->started;
        $this->phases['sql'] = max(0, DB::connection()->totalQueryDuration() - $this->sqlStarted);
        if ($this->phases['total'] >= 5000) {
            Log::warning('Area3 slow workflow command', ['command' => $command, 'request_id' => $uuid, 'committed' => $committed,
                'timings_ms' => array_map(fn ($n) => round($n, 2), $this->phases)]);
        }
    }

    public function header(): string
    {
        return implode(', ', array_map(fn ($key, $n) => $key.';dur='.number_format($n, 2, '.', ''), array_keys($this->phases), $this->phases));
    }
}
