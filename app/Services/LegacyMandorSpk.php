<?php

namespace App\Services;

/** Presentation/command eligibility only; private identity, scope and SQL guards remain in MandorMaster. */
final class LegacyMandorSpk
{
    public static function eligible(array $project, array $deal, ?array $spk = null): bool
    {
        return ! PrototypeDomain::usesContractBundle($project)
            && ($project['status'] ?? '') === 'Sah' && ($deal['status'] ?? '') === 'Sah'
            && $deal['projectId'] === $project['id'] && empty($project['headApprovalReopen'])
            && (! $spk || (($spk['status'] ?? '') === 'Draft' && $spk['dealId'] === $deal['id']));
    }
}
