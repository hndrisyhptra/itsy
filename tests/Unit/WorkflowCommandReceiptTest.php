<?php

namespace Tests\Unit;

use App\Services\WorkflowCommandReceipt;
use PHPUnit\Framework\TestCase;

class WorkflowCommandReceiptTest extends TestCase
{
    public function test_proof_is_bounded_and_input_hash_preserves_argument_order_but_not_object_key_order(): void
    {
        $s = ['actorUserId' => 'qa-actor'];
        for ($i = 0; $i < 80; $i++) {
            $r = ['command' => 'saveSpkFinance', 'args' => [['id' => 'spk-'.$i, 'dealId' => 'bakh', 'phone' => 'Synthetic'], 'save'], 'revision' => $i, 'request_id' => 'qa-'.$i];
            WorkflowCommandReceipt::remember($s, $r, WorkflowCommandReceipt::hash($r), 'workspace', $i + 1);
        }
        $this->assertCount(64, $s[WorkflowCommandReceipt::KEY]);
        $this->assertArrayNotHasKey('qa-15', $s[WorkflowCommandReceipt::KEY]);
        $this->assertArrayHasKey('qa-16', $s[WorkflowCommandReceipt::KEY]);
        $this->assertArrayHasKey('qa-79', $s[WorkflowCommandReceipt::KEY]);
        $before = $s;
        $r['command'] = 'unsupported';
        WorkflowCommandReceipt::remember($s, $r, 'hash', 'workspace', 100);
        $this->assertSame($before, $s);
        $a = ['command' => 'decideProject', 'args' => ['pp', 'Setujui', 'Kembalikan']];
        $b = $a;
        $b['args'] = ['pp', 'Kembalikan', 'Setujui'];
        $this->assertNotSame(WorkflowCommandReceipt::hash($a), WorkflowCommandReceipt::hash($b));
        $a = ['command' => 'saveSpkFinance', 'args' => [['id' => 'spk', 'phone' => '123'], 'save']];
        $b = $a;
        $b['args'][0] = ['phone' => '123', 'id' => 'spk'];
        $this->assertSame(WorkflowCommandReceipt::hash($a), WorkflowCommandReceipt::hash($b));
        $b['args'][0]['phone'] = '456';
        $this->assertNotSame(WorkflowCommandReceipt::hash($a), WorkflowCommandReceipt::hash($b));
    }
}
