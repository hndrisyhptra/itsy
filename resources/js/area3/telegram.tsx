import { useEffect, useRef, useState } from 'react';
import { Send, Link2, Unlink, RefreshCw, Check, Bell, ShieldCheck, Activity, Plus, Trash2 } from 'lucide-react';
import { Card, Button, Field, Notice, Table, Badge, Empty } from './ui';
import { confirmAction } from './confirmation';
import { telegramRequest, TelegramRequestError } from './telegram-api';
import { appUrl } from './laravel';

type Connection={telegram_name:string;telegram_username:string|null;binding_version:string;confirmed_at:string|null;blocked:boolean};
type Settings={enabled:boolean;all_day:boolean;start_time:string;end_time:string;message_template:string;version:number;scheduler_at:string|null;worker_at:string|null};
export function telegramTime(value?:string|null){if(!value)return 'Waktu tidak tersedia';const d=new Date(value.includes('T')?value:value.replace(' ','T')+'Z');return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'}).format(d)+' WIB':'Waktu tidak tersedia';}
const status=(a:Connection|null)=>!a?'Belum Terhubung':a.blocked?'Perlu Hubungkan Ulang':a.confirmed_at?'Terhubung':'Menunggu Konfirmasi';
function useTelegram(path:string,enabled=true){
  const [state,setState]=useState<{path:string;data:any;loading:boolean;error:string}>({path:'',data:null,loading:true,error:''});
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if(!enabled)return;
    const c=new AbortController();
    setState(old=>({path,data:old.path===path?old.data:null,loading:true,error:''}));
    telegramRequest(path,undefined,c.signal).then(data=>{
      if(!c.signal.aborted)setState({path,data,loading:false,error:''});
    }).catch(e=>{
      if(!c.signal.aborted)setState({path,data:null,loading:false,error:e instanceof Error?e.message:String(e)});
    });
    return()=>c.abort();
  },[path,reload,enabled]);
  const current=!enabled?{data:null,loading:false,error:''}:state.path===path?state:{data:null,loading:true,error:''};
  return {...current,refresh:()=>setReload(v=>v+1)};
}
export function TelegramProfile(){
  const state=useTelegram('profile'),[link,setLink]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[blocked,setBlocked]=useState(false),mounted=useRef(true),lock=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const a=state.data?.account as Connection|null|undefined;
  async function change(action:'link'|'confirm'|'disconnect'|'test'){
    if(lock.current||blocked)return;
    if(!await confirmAction({link:'Hubungkan akun ini ke Telegram?',confirm:'Konfirmasikan akun Telegram yang ditampilkan sebagai milik Anda?',disconnect:'Putuskan koneksi Telegram? Reminder tidak akan dikirim sampai Anda menghubungkan ulang.',test:'Kirim satu pesan uji ke Telegram Anda?'}[action])||!mounted.current||lock.current)return;
    lock.current=true;setBusy(true);setError('');setMessage('');
    try{const v=await telegramRequest('profile',{action,binding_version:a?.binding_version,request_id:crypto.randomUUID()});if(mounted.current){setMessage(v.message);setLink(v.url??'');state.refresh();}}
    catch(e){if(mounted.current){setError(e instanceof Error?e.message:String(e));setBlocked(e instanceof TelegramRequestError&&e.uncertain);}}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
  }
  return <div className="telegram-profile stack"><div className="telegram-intro"><span className="telegram-logo"><Send size={23}/></span><div><h3>Hubungkan Telegram</h3><p className="muted">Terima pengingat pribadi setiap satu jam selama menunggu persetujuan Anda.</p></div></div>
    {state.loading?<p role="status">Memuat status Telegram…</p>:state.error?<Notice tone="error">{state.error}</Notice>:<><Badge>{status(a??null)}</Badge>{a&&<dl className="detail-list"><dt>Akun Telegram</dt><dd>{a.telegram_name}</dd><dt>Username Telegram</dt><dd>{a.telegram_username?'@'+a.telegram_username:'Tidak tersedia'}</dd></dl>}{!state.data?.configured&&<Notice>Pengelola server perlu mengisi konfigurasi bot sebelum akun dapat dihubungkan.</Notice>}
    {a&&!a.confirmed_at&&<Notice>Pastikan akun di atas milik Anda, lalu konfirmasikan. Bot belum mengirim reminder sebelum Anda mengonfirmasi.</Notice>}
    <div className="actions">{!a?.confirmed_at&&<Button primary disabled={busy||blocked||!state.data?.configured} onClick={()=>void change('link')}><Link2 size={14}/> Hubungkan Telegram</Button>}{a&&!a.confirmed_at&&<Button primary disabled={busy||blocked} onClick={()=>void change('confirm')}><Check size={14}/> Konfirmasi Akun</Button>}{a?.confirmed_at&&!a.blocked&&<Button disabled={busy||blocked} onClick={()=>void change('test')}><Send size={14}/> Uji Pesan ke Saya</Button>}{a&&<Button danger disabled={busy||blocked} onClick={()=>void change('disconnect')}><Unlink size={14}/> Putuskan Koneksi</Button>}</div></>}
    {link&&<Notice><a className="btn primary" href={link} target="_blank" rel="noopener noreferrer">Buka Bot Telegram</a><p>Tautan berlaku 10 menit. Tekan Start pada bot, lalu pilih Muat Ulang Status di bawah dan konfirmasikan akun Anda.</p></Notice>}
    {message&&<Notice>{message}</Notice>}{error&&<Notice tone="error">{error}</Notice>}
    <Button disabled={busy||state.loading} onClick={()=>{setBlocked(false);setError('');state.refresh();}}><RefreshCw size={14}/> Muat Ulang Status</Button>
    <small>Keputusan approval tetap dilakukan di aplikasi. Pesan uji masuk antrean, bukan konfirmasi bahwa pesan telah diterima di Telegram.</small>
  </div>;
}

export function TelegramSettings(){
  const [section,setSection]=useState('settings'),[page,setPage]=useState(1),[query,setQuery]=useState(''),[search,setSearch]=useState('');
  useEffect(()=>{const t=setTimeout(()=>{setSearch(query);setPage(1);},300);return()=>clearTimeout(t);},[query]);
  const remote=useTelegram('admin?'+new URLSearchParams({section,page:String(page),q:search})),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[blocked,setBlocked]=useState(false),[form,setForm]=useState<Settings|null>(null),lock=useRef(false),mounted=useRef(true);
  const [branch,setBranch]=useState(''),[unit,setUnit]=useState(''),[user,setUser]=useState(''),[financeSearch,setFinanceSearch]=useState(''),[financePage,setFinancePage]=useState(1),[financeQuery,setFinanceQuery]=useState('');
  useEffect(()=>{const t=setTimeout(()=>{setFinanceQuery(financeSearch);setFinancePage(1);},300);return()=>clearTimeout(t);},[financeSearch]);
  const candidates=useTelegram('admin?'+new URLSearchParams({section:'candidates',branch_id:branch||'0',work_unit_id:unit||'0',q:financeQuery,page:String(financePage)}),section==='pics'&&!!branch&&!!unit);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{if(remote.data?.settings)setForm({...remote.data.settings,enabled:!!remote.data.settings.enabled,all_day:!!remote.data.settings.all_day});},[remote.data]);
  async function save(input:Record<string,unknown>,question:string){
    if(lock.current||blocked)return;if(!await confirmAction(question)||!mounted.current||lock.current)return;lock.current=true;setBusy(true);setError('');setMessage('');
    try{const v=await telegramRequest('admin',input);if(mounted.current){if(input.action==='save_otp'&&v.reauthenticate){window.location.assign(appUrl('/login'));return;}setMessage(v.message+(input.action==='probe'?(v.webhook_ok?' Webhook sesuai.':' Webhook belum sesuai.') :''));remote.refresh();}}
    catch(e){if(mounted.current){setError(e instanceof Error?e.message:String(e));setBlocked(e instanceof TelegramRequestError&&e.uncertain);}}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
  }
  const data=remote.data,disabled=busy||blocked||remote.loading;
  return <div className="telegram-settings stack"><Notice>Notifikasi pribadi mengikuti giliran approval, Branch dan Unit Kerja akun. Telegram tidak memberikan hak approval tambahan. Interval reminder tetap satu jam.</Notice>
    <div className="telegram-section-tabs" role="group" aria-label="Bagian pengaturan Telegram">{[['settings','Pengaturan Bot'],['otp','OTP Login'],['users','Akun Terhubung'],['pics','PIC Finance'],['logs','Riwayat Pengiriman']].map(([key,label])=><button type="button" disabled={busy} className={section===key?'active':''} key={key} onClick={()=>{setSection(key);setPage(1);setQuery('');setError('');setMessage('');setBlocked(false);}}>{label}</button>)}</div>
    {remote.error&&<Notice tone="error">{remote.error}</Notice>}{error&&<Notice tone="error">{error}</Notice>}{message&&<Notice>{message}</Notice>}
    <div className="actions"><Button disabled={busy||remote.loading} onClick={()=>{setBlocked(false);setError('');remote.refresh();}}><RefreshCw size={14}/> Muat Ulang Telegram</Button></div>
    {remote.loading?<p role="status">Memuat pengaturan Telegram…</p>:!remote.error&&data&&<>
    {section==='settings'&&form&&<><div className="telegram-status-grid"><Card title="Bot Telegram"><Send size={20}/><strong>{data.bot.configured?'Token dikonfigurasi':'Belum Dikonfigurasi'}</strong><small>{data.bot.username?'@'+data.bot.username:'Isi username bot di server'}</small></Card><Card title="Scheduler"><Bell size={20}/><strong>{form.scheduler_at?'Pernah Berjalan':'Belum Tercatat'}</strong><small>{form.scheduler_at?telegramTime(form.scheduler_at):'Jadwalkan pemeriksaan setiap menit'}</small></Card><Card title="Worker Notifikasi"><Activity size={20}/><strong>{form.worker_at?'Pernah Berjalan':'Belum Tercatat'}</strong><small>{form.worker_at?telegramTime(form.worker_at):'Antrean area3-notifications'}</small></Card></div>
    <Card title="Pengiriman Reminder" subtitle="Waktu pengiriman mengikuti Asia/Jakarta (WIB)"><form onSubmit={e=>{e.preventDefault();if(e.currentTarget.reportValidity())void save({action:'save',...form},'Simpan pengaturan dan template pesan Telegram?');}}><div className="stack"><label className="inline-check"><input type="checkbox" disabled={disabled} checked={form.enabled} onChange={e=>setForm({...form,enabled:e.target.checked})}/> Aktifkan reminder approval</label><label className="inline-check"><input type="checkbox" disabled={disabled} checked={form.all_day} onChange={e=>setForm({...form,all_day:e.target.checked})}/> Kirim 24 jam</label><div className="form-grid"><Field label="Interval Reminder"><input readOnly value="60 menit / 1 jam"/></Field>{!form.all_day&&<><Field label="Mulai Pengiriman"><input aria-label="Mulai Pengiriman Telegram" type="time" required disabled={disabled} value={form.start_time} onChange={e=>setForm({...form,start_time:e.target.value})}/></Field><Field label="Selesai Pengiriman"><input aria-label="Selesai Pengiriman Telegram" type="time" required disabled={disabled} value={form.end_time} onChange={e=>setForm({...form,end_time:e.target.value})}/></Field></>}</div><Field label="Template Pesan *" hint="Placeholder: {name}, {count}, {pp_count}, {payment_count}. Tombol Buka Inbox ditambahkan otomatis."><textarea aria-label="Template Pesan Telegram" required rows={8} maxLength={1800} disabled={disabled} value={form.message_template} onChange={e=>setForm({...form,message_template:e.target.value})}/></Field><div className="telegram-message-preview"><small>Contoh tampilan · data contoh</small><pre>{form.message_template.replaceAll('{name}','Approver').replaceAll('{count}','5').replaceAll('{pp_count}','3').replaceAll('{payment_count}','2')}</pre><span>Buka Inbox Approval ↗</span></div><div className="actions"><Button primary type="submit" disabled={disabled}>Simpan Pengaturan Telegram</Button><Button disabled={disabled||!data.bot.configured} onClick={()=>void save({action:'probe'},'Periksa koneksi bot dan webhook Telegram?')}><ShieldCheck size={14}/> Cek Koneksi Bot</Button></div></div></form></Card><Notice>Token bot dan secret webhook disimpan di konfigurasi server, tidak ditampilkan pada UI. Status scheduler/worker adalah waktu aktivitas terakhir, bukan jaminan proses saat ini masih berjalan. Pengaturan ini baru bekerja setelah migration, webhook, scheduler dan worker disiapkan.</Notice></>}
    {section==='otp'&&data.policy&&<TelegramOtpSettings data={data} disabled={disabled} save={save}/>}
    {section==='users'&&<Card title="Akun Telegram Pengguna" className="no-padding"><div className="filters"><input aria-label="Cari akun Telegram" placeholder="Cari nama atau username aplikasi…" value={query} onChange={e=>setQuery(e.target.value)}/></div><Table headers={['Pengguna','Peran','Akun Telegram','Status']}>{data.rows?.map((row:any)=><tr key={row.id_user}><td>{row.name}<small>{row.username}</small></td><td>{row.role}</td><td>{row.telegram_name||'—'}<small>{row.telegram_username?'@'+row.telegram_username:''}</small></td><td><Badge>{!row.active?'Akun Tidak Aktif':status(row.binding_version?row:null)}</Badge></td></tr>)}</Table>{!data.rows?.length&&<Empty description="Tidak ada pengguna yang sesuai."/>}</Card>}
    {section==='pics'&&<><Card title="PIC Notifikasi Finance" subtitle="Menentukan penerima reminder Finance per Branch/Unit, tanpa mengubah hak approval."><Notice>Jika belum ada PIC dan approval Finance belum menunjuk akun tertentu, reminder Finance tidak dikirim. Pilih Finance aktif dengan penugasan Branch/Unit yang sesuai.</Notice><form className="stack" onSubmit={e=>{e.preventDefault();if(e.currentTarget.reportValidity())void save({action:'pic',version:data.version,branch_id:Number(branch),work_unit_id:Number(unit),user_id:Number(user)},'Simpan PIC penerima notifikasi Finance?');}}><div className="form-grid"><Field label="Branch *"><select aria-label="Branch PIC Telegram" required disabled={disabled} value={branch} onChange={e=>{setBranch(e.target.value);setUser('');setFinancePage(1);}}><option value="">Pilih Branch</option>{data.branches?.map((b:any)=><option key={b.id_branch} value={b.id_branch}>{b.name}</option>)}</select></Field><Field label="Unit Kerja *"><select aria-label="Unit PIC Telegram" required disabled={disabled} value={unit} onChange={e=>{setUnit(e.target.value);setUser('');setFinancePage(1);}}><option value="">Pilih Unit</option>{data.units?.map((w:any)=><option key={w.id_work_unit} value={w.id_work_unit}>{w.name}</option>)}</select></Field><Field label="Cari Finance"><input aria-label="Cari Finance Telegram" disabled={!branch||!unit||disabled} value={financeSearch} onChange={e=>{setFinanceSearch(e.target.value);setFinancePage(1);setUser('');}}/></Field><Field label="Finance *"><select aria-label="Finance PIC Telegram" required disabled={disabled||candidates.loading||!branch||!unit} value={user} onChange={e=>setUser(e.target.value)}><option value="">Pilih Finance yang sesuai akses</option>{candidates.data?.rows?.map((u:any)=><option key={u.id_user} value={u.id_user}>{u.name}</option>)}</select></Field></div>{candidates.error&&<Notice tone="error">{candidates.error}</Notice>}<div className="actions"><Button disabled={disabled||financePage===1} onClick={()=>{setFinancePage(p=>p-1);setUser('');}}>Finance Sebelumnya</Button><Button disabled={disabled||!candidates.data?.has_more} onClick={()=>{setFinancePage(p=>p+1);setUser('');}}>Finance Berikutnya</Button><Button primary type="submit" disabled={disabled||!user}><Plus size={14}/> Simpan PIC Finance</Button></div></form></Card><Card title="Penugasan PIC" className="no-padding"><Table headers={['Branch','Unit Kerja','Finance','Aksi']}>{data.rows?.map((r:any)=><tr key={r.id_telegram_finance_pic}><td>{r.branch}</td><td>{r.unit}</td><td>{r.name}</td><td><Button title="Hapus PIC notifikasi" aria-label={'Hapus PIC '+r.branch+' '+r.unit} danger disabled={disabled} onClick={()=>void save({action:'delete_pic',version:data.version,id_pic:r.id_telegram_finance_pic},'Hapus PIC notifikasi Finance ini?')}><Trash2 size={14}/></Button></td></tr>)}</Table>{!data.rows?.length&&<Empty description="Belum ada PIC notifikasi Finance."/>}</Card></>}
    {section==='logs'&&<Card title="Riwayat Pengiriman & Pengaturan" className="no-padding"><Table headers={['Waktu','Pengguna','Jenis','Status','Keterangan']}>{data.rows?.map((r:any)=><tr key={r.id_telegram_notification_log}><td>{telegramTime(r.created_at)}</td><td>{r.name||'—'}</td><td>{r.event}</td><td><Badge>{r.status}</Badge></td><td>{r.detail}</td></tr>)}</Table>{!data.rows?.length&&<Empty description="Belum ada aktivitas Telegram."/>}<Notice>Sent berarti pesan diterima API Telegram, bukan bukti telah dibaca pengguna. Unknown berarti hasil kirim belum pasti dan tidak diulang otomatis pada slot yang sama.</Notice></Card>}
    {section!=='settings'&&section!=='otp'&&<div className="table-foot"><span>Halaman {page} · maksimal 20 baris</span><div className="actions"><Button disabled={busy||page===1} onClick={()=>setPage(p=>p-1)}>Sebelumnya</Button><Button disabled={busy||!data.has_more} onClick={()=>setPage(p=>p+1)}>Berikutnya</Button></div></div>}
    </>}
  </div>;
}

type OtpMode = 'off' | 'pilot' | 'required';
type OtpSettingsData = {
  policy: {
    mode: OtpMode; pilot_user_ids: number[]; version: string | null; editable: boolean; source: 'server' | 'settings';
    message: { title: string; intro: string; version: string | null };
  };
  readiness: { active: number; linked: number };
  actor_id: number;
  bot_configured: boolean;
  bot_username: string | null;
  code_valid_minutes: number;
  message_safety_notice: string;
};
type OtpCandidate = { id_user: number; name: string; username: string };
type SaveTelegramSetting = (input: Record<string, unknown>, question: string) => Promise<void>;

function TelegramOtpSettings({ data, disabled, save }: {
  data: OtpSettingsData;
  disabled: boolean;
  save: SaveTelegramSetting;
}) {
  const [mode, setMode] = useState(data.policy.mode);
  const [selected, setSelected] = useState(data.policy.pilot_user_ids);
  const [password, setPassword] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const candidates = useTelegram('admin?' + new URLSearchParams({ section: 'otp_users', page: String(page), q: query }), mode === 'pilot');
  const rows = (candidates.data?.rows ?? []) as OtpCandidate[];
  const locked = disabled || !data.policy.editable;
  const pending = data.readiness.active - data.readiness.linked;
  const setupIncomplete = !data.bot_configured || (mode === 'required' && (pending > 0 || data.readiness.active === 0));
  const modeLabel = { off: 'Nonaktif', pilot: 'Pilot', required: 'Wajib untuk semua akun' };
  const selectedIds = new Set(selected);

  return <Card title="OTP Login Telegram" subtitle="Akun baru dari registrasi selalu memakai OTP Telegram.">
    <div className="stack">
      <div className="actions">
        <Badge>{modeLabel[data.policy.mode]}</Badge>
        <Badge>{data.readiness.linked} dari {data.readiness.active} akun aktif tertaut</Badge>
      </div>
      <div className="actions">
        <span>{data.bot_username ? '@' + data.bot_username : 'Username bot belum diisi'}</span>
        <Button disabled={disabled || !data.bot_configured} onClick={() => void save({ action: 'probe' }, 'Periksa koneksi bot dan webhook Telegram?')}>Cek Koneksi Bot</Button>
      </div>
      {!data.bot_configured && <Notice>Lengkapi konfigurasi bot dan webhook di server untuk mengaktifkan OTP.</Notice>}
      {!data.policy.editable && <Notice>Pengaturan mengikuti konfigurasi server. Periksa migrasi OTP dan pengaturan override di server.</Notice>}
      <form className="stack" onSubmit={async event => {
        event.preventDefault();
        if (locked || (mode !== 'off' && setupIncomplete) || !event.currentTarget.reportValidity()) return;
        await save({
          action: 'save_otp', mode, otp_version: data.policy.version,
          pilot_user_ids: mode === 'pilot' ? selected : [],
          current_password: password,
        }, 'Simpan mode login OTP “' + modeLabel[mode] + '”?');
        setPassword('');
      }}>
        <Field label="Mode OTP global" hint={data.policy.source === 'server' ? 'Mode saat ini berasal dari konfigurasi server.' : 'Perubahan berlaku pada permintaan berikutnya.'}>
          <select value={mode} disabled={locked} onChange={event => {
            const next = event.target.value as OtpMode;
            setMode(next);
            if (next === 'pilot') setSelected(ids => ids.includes(data.actor_id) ? ids : [data.actor_id, ...ids]);
          }}>
            {Object.entries(modeLabel).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </Field>
        {mode === 'required' && <Notice>{pending > 0
          ? 'Masih ada ' + pending + ' akun aktif yang harus menautkan Telegram.'
          : 'Semua pengguna aktif akan memakai OTP. Pengguna yang masuk tanpa OTP harus login ulang.'}</Notice>}
        {mode === 'pilot' && <div className="stack">
          <Field label="Cari akun pilot" hint="Hanya akun aktif yang sudah tertaut. Sertakan akun Superadmin yang menyimpan pengaturan.">
            <input value={search} disabled={locked} placeholder="Nama atau username aplikasi" onChange={event => setSearch(event.target.value)}/>
          </Field>
          <div className="actions">
            {selected.map(id => <Button key={id} disabled={locked || id === data.actor_id} aria-label={'Keluarkan akun ' + id + ' dari pilot'} onClick={() => setSelected(ids => ids.filter(value => value !== id))}>
              {id === data.actor_id ? 'Akun Anda' : 'Akun #' + id}{id !== data.actor_id && <Trash2 size={14}/>}
            </Button>)}
          </div>
          {candidates.error && <Notice tone="error">{candidates.error}</Notice>}
          {candidates.loading ? <p role="status">Memuat akun…</p> : <>
            <Table headers={['Pengguna', 'Pilot']}>{rows.map(row => <tr key={row.id_user}>
              <td>{row.name}<small>{row.username}</small></td>
              <td><label className="inline-check"><input type="checkbox" checked={selectedIds.has(row.id_user)} aria-label={'Pilot ' + row.username} disabled={locked || row.id_user === data.actor_id || (selected.length >= 100 && !selectedIds.has(row.id_user))} onChange={event => {
                const checked = event.target.checked;
                setSelected(ids => checked ? [...ids, row.id_user] : ids.filter(id => id !== row.id_user));
              }}/> Pilih</label></td>
            </tr>)}</Table>
            {!rows.length && <Empty description="Tidak ada akun tertaut yang sesuai."/>}
            <div className="actions">
              <Button disabled={locked || page === 1} onClick={() => setPage(value => value - 1)}>Sebelumnya</Button>
              <Button disabled={locked || !candidates.data?.has_more} onClick={() => setPage(value => value + 1)}>Berikutnya</Button>
            </div>
          </>}
        </div>}
        <Field label="Kata sandi saat ini">
          <input type="password" autoComplete="current-password" required disabled={locked} value={password} onChange={event => setPassword(event.target.value)}/>
        </Field>
        <div className="actions"><Button primary type="submit" disabled={locked || (mode !== 'off' && setupIncomplete)}>Simpan Pengaturan OTP</Button></div>
      </form>
      <TelegramOtpMessage data={data} locked={locked} save={save}/>
    </div>
  </Card>;
}

function TelegramOtpMessage({ data, locked, save }: {
  data: OtpSettingsData; locked: boolean; save: SaveTelegramSetting;
}) {
  const [title, setTitle] = useState(data.policy.message.title);
  const [intro, setIntro] = useState(data.policy.message.intro);
  const [password, setPassword] = useState('');
  const dirty = title.trim() !== data.policy.message.title || intro.trim() !== data.policy.message.intro;

  return <section className="stack" aria-labelledby="otp-message-heading">
    <h3 id="otp-message-heading">Teks pesan OTP</h3>
    <form className="stack" onSubmit={async event => {
      event.preventDefault();
      if (locked || !dirty || !title.trim() || !intro.trim() || !event.currentTarget.reportValidity()) return;
      await save({
        action: 'save_otp_message', title: title.trim(), intro: intro.trim(),
        otp_version: data.policy.message.version, current_password: password,
      }, 'Simpan teks pesan OTP Telegram?');
      setPassword('');
    }}>
      <Field label="Judul pesan">
        <input value={title} onChange={event => setTitle(event.target.value)} maxLength={100} required disabled={locked}/>
      </Field>
      <Field label="Isi pesan" hint="Ditampilkan sebelum kode verifikasi.">
        <textarea value={intro} onChange={event => setIntro(event.target.value)} maxLength={600} rows={3} required disabled={locked}/>
      </Field>
      <div className="telegram-message-preview stack">
        <small>Pratinjau pesan Telegram</small>
        <strong>{title}</strong>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{intro}</p>
        <p><code>1 2 3 4 5 6</code></p>
        <p>Kode berlaku selama {data.code_valid_minutes} menit.</p>
        <p>{data.message_safety_notice}</p>
        <span>Salin Kode OTP</span>
      </div>
      <Field label="Kata sandi untuk menyimpan teks">
        <input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required disabled={locked}/>
      </Field>
      <div className="actions"><Button primary type="submit" disabled={locked || !dirty || !title.trim() || !intro.trim()}>Simpan Teks Pesan OTP</Button></div>
    </form>
  </section>;
}
