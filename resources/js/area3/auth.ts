import './auth.css';
import './confirmation.css';
import { installFormConfirmation } from './confirmation';
import './telegram-otp-entry';

const region = document.querySelector<HTMLSelectElement>('[data-region-select]');
const branch = document.querySelector<HTMLSelectElement>('[data-branch-select]');
const service = document.querySelector<HTMLSelectElement>('[data-service-select]');
function filterPlacement() {
  if (region && branch) {
    for (const option of branch.options) { option.hidden = !!option.value && option.dataset.region !== region.value; option.disabled = option.hidden; }
    if (branch.selectedOptions[0]?.disabled) branch.value = '';
  }
  if (branch && service) {
    for (const option of service.options) { option.hidden = !!option.value && option.dataset.branch !== branch.value; option.disabled = option.hidden; }
    if (service.selectedOptions[0]?.disabled) service.value = '';
  }
}
region?.addEventListener('change', filterPlacement);
branch?.addEventListener('change', filterPlacement);
filterPlacement();

document.querySelectorAll<HTMLButtonElement>('[data-toggle-password]').forEach(button => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.togglePassword ?? '') as HTMLInputElement | null;
    if (!input) return;
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(visible));
    button.setAttribute('aria-label', visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  });
});
document.querySelectorAll<HTMLFormElement>('[data-access-form]').forEach(form => {
  installFormConfirmation(form, () => {
    const button = form.querySelector<HTMLButtonElement>('[data-submit-label]');
    if (button) { button.disabled = true; button.textContent = button.dataset.submitLabel ?? 'Menyimpan…'; }
    form.setAttribute('aria-busy', 'true');
  });
});
document.querySelector<HTMLElement>('[data-error-summary]')?.focus();
window.addEventListener('pageshow', () => {
  document.querySelectorAll<HTMLButtonElement>('[data-submit-label]').forEach(button => {
    if (!button.form?.hasAttribute('data-otp-resend')) button.disabled = false;
  });
});

const accountRole=document.querySelector<HTMLSelectElement>('#role');
const accessScope=document.querySelector<HTMLSelectElement>('#access_scope');
function adjustRoleScope(changed=false){
  if(!accountRole||!accessScope)return;
  const required=['MGR_SS','GM_OPS'].includes(accountRole.value),regional=required||accountRole.value==='OFFICER_SS1';
  for(const option of accessScope.options)option.disabled=required?option.value!=='REGION':!regional&&option.value==='REGION';
  if(required)accessScope.value='REGION';else if(!regional)accessScope.value='BRANCH';
  if(changed){const unit=document.querySelector<HTMLSelectElement>('#work_unit_id');if(unit)unit.value='';}
  const regionalMode=accessScope.value==='REGION';
  document.querySelectorAll<HTMLInputElement>('.branch-options input').forEach(input=>{input.disabled=regionalMode;});
}
accountRole?.addEventListener('change',()=>adjustRoleScope(true));accessScope?.addEventListener('change',()=>adjustRoleScope());adjustRoleScope();

const registration = document.querySelector<HTMLFormElement>('[data-registration-placement]');
const registrationRole = registration?.querySelector<HTMLSelectElement>('#role');
const registrationUnit = registration?.querySelector<HTMLSelectElement>('#unit');
const registrationScope = registration?.querySelector<HTMLSelectElement>('#scope');
const registrationBranch = registration?.querySelector<HTMLSelectElement>('#branch_id');
const registrationRegion = registration?.querySelector<HTMLSelectElement>('#region_id');

if (registrationRole && registrationUnit && registrationScope && registrationBranch && registrationRegion) {
  const restrictChoices = (select: HTMLSelectElement, allowed?: string) => {
    const choices = allowed?.split(' ');
    for (const option of select.options) {
      option.hidden = option.disabled = !!option.value && !!choices && !choices.includes(option.value);
    }
    const valid = Array.from(select.options).filter(option => option.value && !option.disabled);
    if (!valid.some(option => option.value === select.value)) {
      select.value = valid.length === 1 ? valid[0].value : '';
    }
  };
  const updateRegistrationPlacement = () => {
    const role = registrationRole.selectedOptions[0]?.dataset;
    restrictChoices(registrationUnit, role?.units);
    restrictChoices(registrationScope, role?.scopes);
    for (const [select, scope] of [[registrationBranch, 'BRANCH'], [registrationRegion, 'REGION']] as const) {
      const enabled = registrationScope.value === scope;
      select.disabled = !enabled;
      select.required = enabled;
      const field = select.closest<HTMLElement>('.access-field');
      if (field) field.hidden = !enabled;
    }
  };
  registrationRole.addEventListener('change', updateRegistrationPlacement);
  registrationScope.addEventListener('change', updateRegistrationPlacement);
  updateRegistrationPlacement();
}
