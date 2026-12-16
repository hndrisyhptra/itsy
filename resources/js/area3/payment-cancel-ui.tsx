import {useState} from 'react';
import {Ban} from 'lucide-react';
import type {Project, State, Term} from './domain';
import {dateLabel} from './domain';
import {recordCommand} from './commands';
import {mutate, persistencePending, waitForPersistence} from './store';
import {Button, Field, Link, Modal, Notice, navigate, toast} from './ui';

export function paymentCancellationIndex(s: State) {
  const actor = s.users.find(u => u.id === s.actorUserId);
  const activeByProject = new Map<string, number>();
  const deals = new Map(s.deals.map(d => [d.id, d.projectId]));
  const orders = new Map(s.spks.map(v => [v.id, deals.get(v.dealId)]));
  const parents = new Set(s.projects.map(p => p.parentId));
  const releases = new Set(s.bapps.filter(b => Object.keys(b.released).length || b.releaseHistory.length).map(b => b.termId));
  for (const t of s.terms) {
    const id = orders.get(t.spkId);
    if (id && t.status !== 'Cancel') activeByProject.set(id, (activeByProject.get(id) ?? 0) + 1);
  }
  return (p: Project, t: Term) => {
    const own = actor?.active && actor.role === s.role && ['Superadmin', 'Admin Area'].includes(s.role)
      && actor.branches?.includes(p.branch) && (actor.workUnits?.includes(p.unit === 'Operation' ? 'Operation' : 'Konstruksi')
        || (p.unit === 'Operation' && p.approvalScheme !== 'operation-v1' && p.approverUserIds?.[s.role] === actor.id)
        || !actor.workUnits);
    let blocked = '';
    if (p.status !== 'Sah' || p.headApprovalReopen) blocked = 'PP harus Sah dan tidak sedang memakai koreksi khusus.';
    else if ((p.workflowVersion ?? 1) < 2 || (p.unit === 'Operation' && p.approvalScheme !== 'operation-v1')) blocked = 'Alur PP historis ini tidak mendukung revisi melalui Cancel Pembayaran.';
    else if (p.parentId || parents.has(p.id)) blocked = 'Paket terkait PP lanjutan tidak dapat dikembalikan melalui Cancel Pembayaran.';
    else if ((activeByProject.get(p.id) ?? 0) > 1) blocked = 'PP memiliki pengajuan pembayaran lain.';
    else if (t.paid > 0 || t.apm || t.apmStatus === 'Valid' || t.paymentHistory.length || t.transferProof
        || t.transferProofHistory?.length || t.financePayment?.settledAt || t.financePayment?.status === 'Dibayar'
        || t.paymentRequest?.status === 'Dibayar' || releases.has(t.id)) blocked = 'Pembayaran memiliki realisasi, bukti transfer, atau pelepasan volume.';
    return {own, blocked, expected: {projectId: p.id, status: t.status, historyCount: t.history.length, kasbonId: t.kasbon?.id ?? null}};
  };
}

type Plan = ReturnType<ReturnType<typeof paymentCancellationIndex>>;

export function PaymentCancelButton({p, t, plan}: {p: Project; t: Term; plan: Plan}) {
  const [expected, setExpected] = useState<Plan['expected'] | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!plan.own || t.status === 'Cancel') return null;
  const changed = expected && JSON.stringify(expected) !== JSON.stringify(plan.expected);

  async function submit() {
    if (!expected || busy || persistencePending || changed || plan.blocked || !reason.trim()) return;
    setBusy(true);
    setError('');
    try {
      mutate(() => recordCommand('cancelPayment', [t.id, expected, reason]));
      await waitForPersistence();
      setExpected(null);
      setReason('');
      toast('Pembayaran dibatalkan. PP dikembalikan untuk perbaikan.');
      navigate('/project-plan/' + p.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return <><Button className="icon-action" aria-label={'Cancel Pembayaran · ' + p.no} title={plan.blocked || 'Cancel Pembayaran'}
    disabled={!!plan.blocked || persistencePending} onClick={() => {setExpected(plan.expected); setError('');}}><Ban size={15}/></Button>
    {expected && <Modal title="Cancel Pembayaran" onClose={() => {if (!busy) setExpected(null);}}>
      <div className="project-cancel-form">
        <Notice tone="warning">{p.no} · {p.name}. PP dikembalikan untuk perbaikan dan persetujuan ulang. Pengajuan pembayaran ini disimpan sebagai riwayat.</Notice>
        <Field label="Alasan Cancel *"><textarea maxLength={1000} value={reason} disabled={busy} onChange={e => setReason(e.target.value)}/></Field>
        {busy && <Notice>Menyimpan pembatalan pembayaran…</Notice>}
        {(error || changed || plan.blocked) && <Notice tone="error">{error || plan.blocked || 'Data pembayaran berubah. Periksa data terbaru sebelum Cancel.'}</Notice>}
        <div className="actions">
          <Button disabled={busy} onClick={() => setExpected(null)}>Tutup</Button>
          <Button danger confirm={'Cancel pembayaran dan kembalikan ' + p.no + ' untuk revisi?'}
            disabled={busy || persistencePending || !!changed || !!plan.blocked || !reason.trim()} onClick={() => void submit()}>Cancel Pembayaran</Button>
        </div>
      </div>
    </Modal>}</>;
}

export function PaymentCancellationNotice({t}: {t: Term}) {
  const cancellation = t.cancellation;
  if (!cancellation) return null;
  return <Notice tone="warning">Pembayaran Cancel oleh {cancellation.actorName} ({cancellation.role}) · {dateLabel(cancellation.at)}. Alasan: {cancellation.reason}. <Link to={'/project-plan/' + cancellation.projectId}>Buka PP terkait</Link>.</Notice>;
}
