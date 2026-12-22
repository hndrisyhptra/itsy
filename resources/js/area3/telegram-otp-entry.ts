const entry = document.querySelector<HTMLElement>('[data-otp-entry]');
const input = entry?.querySelector<HTMLInputElement>('input');
const digits = entry?.querySelectorAll<HTMLElement>('[data-otp-digit]');

if (entry && input && digits?.length === 6) {
  const render = () => {
    digits.forEach((digit, index) => {
      digit.textContent = input.value[index] || '';
      digit.classList.toggle('active', index === Math.min(input.selectionStart ?? input.value.length, digits.length - 1));
    });
  };
  input.addEventListener('input', () => {
    const value = input.value.replace(/\D/g, '').slice(0, digits.length);
    if (value !== input.value) {
      const position = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, '').length;
      input.value = value;
      input.setSelectionRange(position, position);
    }
    render();
  });
  input.addEventListener('paste', event => {
    const value = event.clipboardData?.getData('text').replace(/\D/g, '');
    if (!value || value.length > digits.length) return;
    event.preventDefault();
    if (value.length === digits.length) {
      input.value = value;
    } else {
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      const allowed = digits.length - (input.value.length - (end - start));
      input.setRangeText(value.slice(0, allowed), start, end, 'end');
    }
    render();
  });
  input.addEventListener('select', render);
  input.addEventListener('keyup', render);
  input.addEventListener('click', event => {
    if (event.detail !== 1) return;
    const position = Array.from(digits).findIndex(digit => event.clientX <= digit.getBoundingClientRect().right);
    const caret = position < 0 ? input.value.length : Math.min(position, input.value.length);
    input.setSelectionRange(caret, caret);
    render();
  });
  entry.dataset.enhanced = '';
  render();
}

const resend = document.querySelector<HTMLFormElement>('[data-otp-resend]');
const button = resend?.querySelector<HTMLButtonElement>('button');
const countdown = resend?.querySelector<HTMLElement>('[data-otp-countdown]');
const ready = resend?.querySelector<HTMLElement>('[data-otp-ready]');

if (resend && button && countdown && ready) {
  const duration = Number(resend.dataset.otpResend);
  const deadline = Date.now() + duration * 1000;
  let timer = 0;
  const tick = () => {
    window.clearTimeout(timer);
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    button.disabled = remaining > 0 || resend.getAttribute('aria-busy') === 'true';
    countdown.textContent = remaining ? [Math.floor(remaining / 60), remaining % 60].map(part => String(part).padStart(2, '0')).join(':') : '';
    if (remaining) {
      timer = window.setTimeout(tick, 250);
    } else if (duration && ready.textContent !== 'Kode bisa dikirim ulang.') {
      ready.textContent = 'Kode bisa dikirim ulang.';
    }
  };
  tick();
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    resend.removeAttribute('aria-busy');
    button.textContent = 'Kirim ulang kode';
    tick();
  });
}
