<?php

namespace Tests\Unit;

use App\Services\PrototypeDomain;
use App\Services\PrototypeWorkspaceService;
use App\Services\WorkflowCommandReceipt;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class BarmDraftTest extends TestCase
{
    public function test_barm_draft_is_bound_to_one_saved_term_and_keeps_business_data_intact(): void
    {
        $state = app(PrototypeWorkspaceService::class)->scenario('E');
        $state['role'] = 'Admin Konstruksi';
        $term = $state['terms'][1];
        $form = ['overrides' => ['location' => ' Kupang ', 'remarks' => 'PROJECT FTTH'],
            'noReturns' => false, 'returns' => [['rowId' => $state['deals'][0]['rows'][0]['rowId'],
                'withdrawn' => 8, 'used' => 7.5, 'remaining' => 0.5, 'rfc' => 'RFC-QA']]];
        $after = app(PrototypeDomain::class)->execute($state, 'saveBarm', [$term['id'], $form])['state'];
        $this->assertSame('Kupang', $after['terms'][1]['barm']['overrides']['location']);
        $this->assertSame(0.5, $after['terms'][1]['barm']['returns'][0]['remaining']);
        $this->assertSame('/barm/'.$term['id'], $after['events'][0]['route']);
        $this->assertSame(['collection'=>'terms','documentId'=>$term['id']], WorkflowCommandReceipt::target('saveBarm', [$term['id'], $form]));
        unset($after['terms'][1]['barm']);
        foreach (['projects','deals','spks','terms','bapps'] as $kind) {
            $this->assertSame($state[$kind], $after[$kind]);
        }
    }

    public function test_barm_rejects_material_outside_the_selected_ba_rp(): void
    {
        $state = app(PrototypeWorkspaceService::class)->scenario('E');
        $state['role'] = 'Superadmin';
        $form = ['overrides' => [], 'noReturns' => false, 'returns' => [['rowId' => 'different-barp']]];
        $this->expectException(HttpException::class);
        $this->expectExceptionMessage('Designator pengembalian harus berasal dari daftar material BA RP yang dipilih.');
        app(PrototypeDomain::class)->execute($state, 'saveBarm', [$state['terms'][0]['id'], $form]);
    }
}
