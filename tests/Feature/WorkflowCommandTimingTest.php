<?php

namespace Tests\Feature;

use App\Services\WorkflowCommandTiming;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

class WorkflowCommandTimingTest extends TestCase
{
    public function test_timing_is_numeric_request_local_and_slow_logging_never_contains_payload_or_query_bindings(): void
    {
        Log::spy();
        $t = new WorkflowCommandTiming;
        $t->mark('load');
        $t->finish('decideProject', 'qa-uuid', true);
        Log::shouldNotHaveReceived('warning');
        $this->assertMatchesRegularExpression('/load;dur=\d+\.\d{2}, total;dur=\d+\.\d{2}, sql;dur=\d+\.\d{2}/', $t->header());
        $slow = new WorkflowCommandTiming;
        (new \ReflectionProperty($slow, 'started'))->setValue($slow, hrtime(true) / 1e6 - 6001);
        $slow->mark('lock');
        $slow->finish('decideProject', 'qa-uuid', true);
        Log::shouldHaveReceived('warning')->once()->with('Area3 slow workflow command', \Mockery::on(fn ($c) => array_keys($c) === ['command', 'request_id', 'committed', 'timings_ms'] && $c['committed'] === true && $c['timings_ms']['total'] >= 6000));
        $this->assertSame([], DB::getQueryLog());
        $this->assertStringNotContainsString('select', $slow->header());
        $this->assertStringNotContainsString('payload', $slow->header());
    }
}
