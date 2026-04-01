
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwQXZP-HPoyDBTCrkYY4neyLfe7C2rXs68t1AIG3u56UWW7vqAyCbKUPP97yr2OAhh7tw/exec';
const SHEET_NAME = 'Cleaning Leads';

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({ name: file.name, type: file.type || 'application/octet-stream', base64 });
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function bindPhotoList(input, list) {
  input?.addEventListener('change', () => {
    const files = Array.from(input.files || []);
    list.innerHTML = '';
    files.forEach((file) => {
      const chip = document.createElement('span');
      chip.textContent = file.name;
      list.appendChild(chip);
    });
  });
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const statusEl = form.querySelector('.form-status');
  const uploadEl = form.querySelector('input[type="file"]');
  const listEl = form.querySelector('.photo-list');
  const submitButton = form.querySelector('button[type="submit"]');

  statusEl.textContent = 'Sending your request...';
  statusEl.className = 'form-status';
  submitButton.disabled = true;

  try {
    const formData = new FormData(form);
    const photoFiles = Array.from(uploadEl?.files || []).filter((file) => file.type.startsWith('image/'));
    const fullAddress = String(formData.get('fullAddress') || '').trim();

    if (!fullAddress) throw new Error('Please enter the full service address.');
    if (!photoFiles.length) throw new Error('Please upload photos so we can prepare a faster quote.');

    const values = Object.fromEntries(
      Array.from(formData.entries())
        .filter(([key]) => key !== 'photos')
        .map(([key, value]) => [key, typeof value === 'string' ? value : ''])
    );

    const files = await Promise.all(photoFiles.map(fileToBase64));
    const payload = {
      submittedAt: new Date().toISOString(),
      formName: form.dataset.formName || 'Cleaning Website Quote Request',
      pageUrl: window.location.href,
      sheetName: SHEET_NAME,
      fullAddress,
      values,
      files,
    };

    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({ ok: false }));
    if (!response.ok || !data.ok) throw new Error(data.error || 'Could not submit your request right now.');

    form.reset();
    if (listEl) listEl.innerHTML = '';
    statusEl.textContent = 'Thank you. Your request was sent successfully. We will follow up shortly.';
    statusEl.className = 'form-status success';
  } catch (error) {
    statusEl.textContent = error instanceof Error ? error.message : 'Something went wrong while sending your request.';
    statusEl.className = 'form-status error';
  } finally {
    submitButton.disabled = false;
  }
}

document.querySelectorAll('.lead-form').forEach((form) => {
  const uploadEl = form.querySelector('input[type="file"]');
  const listEl = form.querySelector('.photo-list');
  bindPhotoList(uploadEl, listEl);
  form.addEventListener('submit', handleSubmit);
});
