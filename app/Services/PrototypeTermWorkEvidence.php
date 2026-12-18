<?php

namespace App\Services;

use Illuminate\Support\Str;

trait PrototypeTermWorkEvidence
{
    private function supportDocumentContext(string $id): array
    {
        $term = $this->record('terms', $id);
        $spk = $this->record('spks', $term['spkId']);
        $deal = $this->record('deals', $spk['dealId']);
        $project = $this->record('projects', $deal['projectId']);
        abort_unless($project['status'] === 'Sah' && $deal['status'] === 'Sah' && $spk['status'] === 'Sah', 422, 'Dokumen pendukung memerlukan PP, BA KH dan SPK Sah.');

        return [$term, $spk, $deal, $project];
    }

    private function saveBaEvidence(string $id, array $input): null
    {
        $this->admin();
        [$term, , , $project] = $this->supportDocumentContext($id);
        $this->required($input, ['project', 'place']);
        $document = [
            'project' => $this->text($input['project'], 300),
            'place' => $this->text($input['place'], 150),
            'date' => $this->date($input['date'] ?? ''),
            'decision' => $this->enum($input['decision'] ?? '', ['DITERIMA', 'DITOLAK']),
        ];
        foreach (['waspang', 'mandor', 'deployment'] as $slot) {
            $signer = $input['signatures'][$slot] ?? [];
            $this->required($signer, ['name', 'title']);
            $document['signatures'][$slot] = ['name' => $this->text($signer['name'], 150), 'title' => $this->text($signer['title'], 150)];
        }
        $term['baEvidence'] = $document;
        $this->put('terms', $term);
        $this->log('BA Eviden disimpan', $project['no'].' · '.$document['decision'], '/ba-eviden/'.$id);

        return null;
    }

    private function saveReceipt(string $id, array $input): null
    {
        $this->admin();
        [$term, , , $project] = $this->supportDocumentContext($id);
        $this->required($input, ['payer', 'purpose', 'place', 'mandor']);
        $amount = $this->number($input['amount'] ?? null);
        abort_if($amount <= 0 || round($amount, 2) !== $amount, 422, 'Nominal kuitansi harus positif dan maksimal dua desimal.');
        $receipt = ['amount' => $amount, 'date' => $this->date($input['date'] ?? '')];
        foreach (['number' => 100, 'payer' => 150, 'words' => 350, 'purpose' => 400, 'place' => 150, 'mandor' => 150, 'approver' => 150, 'approverTitle' => 150] as $field => $limit) {
            $receipt[$field] = $this->text($input[$field] ?? '', $limit);
        }
        if (mb_strtolower($term['receipt']['mandor'] ?? '') !== mb_strtolower($receipt['mandor'])) {
            unset($term['receiptEvidence']);
        }
        $term['receipt'] = $receipt;
        $this->put('terms', $term);
        $this->log('Kuitansi disimpan', $project['no'].' · Termin '.$term['number'], '/kuitansi/'.$id);

        return null;
    }

    private function ifProjectContext(string $id, string $kasbonId): array
    {
        if ($this->state['role'] !== 'Finance') {
            $this->admin();
        }
        [$term, , , $project] = $this->supportDocumentContext($id);
        abort_unless(! empty($term['kasbon']['id']) && $term['kasbon']['id'] === $kasbonId, 409,
            'Kasbon aktif berubah atau belum tersimpan. Buka kembali IF Project.');

        return [$term, $project];
    }

    private function saveIfProject(string $id, array $input): null
    {
        [$term, $project] = $this->ifProjectContext($id, $input['kasbonId'] ?? '');
        $this->required($input, ['unit', 'costCenter', 'project', 'place']);
        $form = ['kasbonId' => $term['kasbon']['id'], 'date' => $this->date($input['date'] ?? '')];
        foreach (['unit' => 150, 'costCenter' => 150, 'project' => 300, 'place' => 150, 'number' => 100, 'docId' => 100] as $field => $limit) {
            $form[$field] = $this->text($input[$field] ?? '', $limit);
        }
        foreach (['received', 'completed'] as $field) {
            $form[$field] = empty($input[$field]) ? '' : $this->date($input[$field]);
        }
        foreach (['support', 'pm', 'maker', 'evp', 'head', 'finance'] as $slot) {
            $signer = $input['signers'][$slot] ?? [];
            $form['signers'][$slot] = ['name' => $this->text($signer['name'] ?? '', 150), 'title' => $this->text($signer['title'] ?? '', 150)];
        }
        $term['ifProject'] = $form;
        $this->put('terms', $term);
        $this->log('IF Project disimpan', $project['no'].' · Termin '.$term['number'], '/if-project/'.$id);

        return null;
    }

    private function saveIfProjectDetail(string $id, array $input): null
    {
        [$term, $project] = $this->ifProjectContext($id, $input['kasbonId'] ?? '');
        abort_unless(($term['ifProject']['kasbonId'] ?? '') === $input['kasbonId'], 422, 'Simpan Rekap Pertanggungan terlebih dahulu.');
        $kind = $this->enum($input['kind'], ['pertanggungan', 'perincian-nota']);
        $fields = [];
        foreach ($input['fields'] as $key => $value) {
            $fields[$key] = $key === 'date' && ! empty($value) ? $this->date($value) : $this->text($value ?? '', 300);
        }
        $rows = [];
        foreach ($input['rows'] as $row) {
            $clean = ['index' => (int) $row['index']];
            foreach (array_intersect_key($row, array_flip(['description', 'category', 'date'])) as $key => $value) {
                $clean[$key] = $key === 'date' && ! empty($value) ? $this->date($value) : $this->text($value ?? '', 450);
            }
            $rows[] = $clean;
        }
        $term['ifProjectDetails'][$kind] = ['kasbonId' => $input['kasbonId'], 'kind' => $kind, 'fields' => (object) $fields, 'rows' => $rows];
        $this->put('terms', $term);
        $this->log($kind === 'pertanggungan' ? 'Pertanggungan IF Project disimpan' : 'Perincian Nota disimpan', $project['no'].' · Termin '.$term['number'], '/if-project/'.$id);

        return null;
    }

    private function saveReceiptEvidence(string $id, array $selection): null
    {
        abort_unless(in_array($this->state['role'], MandorMaster::ROLES, true), 403);
        [$term, , , $project] = $this->supportDocumentContext($id);
        abort_unless(! empty($term['receipt']['mandor']), 422, 'Simpan kuitansi sebelum menyimpan eviden Mandor.');
        $term['receiptEvidence'] = array_intersect_key($selection, array_flip(['mandorId', 'bankFileId', 'ktpFileId']));
        $this->put('terms', $term);
        $this->log('Eviden Mandor disimpan', $project['no'].' · Termin '.$term['number'], '/eviden-mandor/'.$id);

        return null;
    }

    private function attachTermWorkEvidence(string $id, array $input, bool $baEvidence = false): null
    {
        $this->admin();
        $term = $baEvidence ? $this->supportDocumentContext($id)[0] : $this->record('terms', $id);
        $collection = $baEvidence ? 'baEvidenceFiles' : 'workEvidence';
        if ($baEvidence) {
            abort_unless(isset($term['baEvidence']), 422, 'Simpan BA Eviden sebelum mengatur lampiran.');
        } elseif (! $this->canReviseSubmission($term)) {
            $this->fail('Eviden pekerjaan hanya dapat diunggah pada pengajuan yang dapat diperbaiki Admin.');
        }
        if (count(array_filter($term[$collection] ?? [], fn ($f) => empty($f['removedAt']))) >= 10) {
            $this->fail('Maksimal 10 lampiran eviden pekerjaan aktif per termin.');
        }
        $types = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        if (($baEvidence && ($input['mime'] ?? '') === 'application/pdf') || ! Str::isUuid($input['id'] ?? '') || ($types[$input['mime'] ?? ''] ?? null) !== ($input['extension'] ?? '')
            || ! is_int($input['size'] ?? null) || $input['size'] <= 0 || $input['size'] > 10 * 1024 * 1024
            || ! preg_match('/^[a-f0-9]{64}$/D', $input['sha256'] ?? '')) {
            $this->fail('Metadata eviden pekerjaan tidak valid.');
        }
        $file = array_intersect_key($input, array_flip(['id', 'name', 'mime', 'extension', 'size', 'sha256']));
        $file['name'] = $this->text($file['name'] ?? '', 200);
        $file['uploadedBy'] = $this->state['actorUserId'];
        $file['uploadedAt'] = now()->toISOString();
        $term[$collection][] = $file;
        $this->put('terms', $term);
        $this->log($baEvidence ? 'Lampiran BA Eviden diunggah' : 'Eviden pekerjaan diunggah', 'Termin '.$term['number'].' · '.$file['name'], $baEvidence ? '/ba-eviden/'.$id.'/lampiran' : '/termin/'.$id);

        return null;
    }

    private function removeTermWorkEvidence(string $id, string $fileId, bool $baEvidence = false): null
    {
        $this->admin();
        $term = $baEvidence ? $this->supportDocumentContext($id)[0] : $this->record('terms', $id);
        $collection = $baEvidence ? 'baEvidenceFiles' : 'workEvidence';
        if ($baEvidence) {
            abort_unless(isset($term['baEvidence']), 422, 'Simpan BA Eviden sebelum mengatur lampiran.');
        } elseif (! $this->canReviseSubmission($term)) {
            $this->fail('Lampiran terkunci selama approval atau setelah pengajuan selesai.');
        }
        $found = false;
        foreach ($term[$collection] ?? [] as $i => $file) {
            if ($file['id'] === $fileId && empty($file['removedAt'])) {
                $term[$collection][$i]['removedAt'] = now()->toISOString();
                $term[$collection][$i]['removedBy'] = $this->state['actorUserId'];
                $found = true;
                break;
            }
        }
        if (! $found) {
            $this->fail('Lampiran eviden pekerjaan aktif tidak ditemukan.');
        }
        $this->put('terms', $term);
        $this->log($baEvidence ? 'Gambar Lampiran BA Eviden dikeluarkan' : 'Eviden pekerjaan dikeluarkan dari pengajuan', 'Termin '.$term['number'], $baEvidence ? '/ba-eviden/'.$id.'/lampiran' : '/termin/'.$id);

        return null;
    }
}
