const root = document.documentElement;
const picker = document.getElementById('appearance');
const options = document.getElementById('options');
const optionsToggle = document.getElementById('options-toggle');
const wallpaper = document.getElementById('wallpaper');
const choose = document.getElementById('photo-choose');
const remove = document.getElementById('photo-remove');
const fileInput = document.getElementById('photo-file');
const status = document.getElementById('appearance-status');
const accents = [...picker.querySelectorAll('input[name="accent"]')];
const accentKey = 'my-day:accent';
const photoKey = 'my-day:wallpaper';

function showAccent(accent) {
  const selected = accents.find(input => input.value === accent) ?? accents[0];
  root.dataset.accent = selected.value;
  selected.checked = true;
}

function showPhoto(photo) {
  const hasPhoto = photo?.startsWith('data:image/jpeg;base64,') ?? false;
  if (hasPhoto) wallpaper.src = photo;
  else wallpaper.removeAttribute('src');
  wallpaper.hidden = !hasPhoto;
  remove.hidden = !hasPhoto;
  root.classList.toggle('with-wallpaper', hasPhoto);
}

async function makeWallpaper(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#f5f5f0';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/jpeg', 0.8);
    if (!photo.startsWith('data:image/jpeg;base64,')) throw new Error('JPEG encoding unavailable');
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

try {
  showAccent(localStorage.getItem(accentKey));
  showPhoto(localStorage.getItem(photoKey));
} catch {
  status.textContent = 'Could not load your saved appearance.';
}

for (const button of options.querySelectorAll('button[data-dialog]')) {
  const dialog = document.getElementById(button.dataset.dialog);
  button.addEventListener('click', () => {
    options.open = false;
    dialog.showModal();
  });
  dialog.addEventListener('close', () => optionsToggle.focus());
}

document.addEventListener('click', event => {
  if (options.open && !options.contains(event.target)) options.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && options.open) {
    options.open = false;
    optionsToggle.focus();
  }
});

picker.addEventListener('change', event => {
  if (!accents.includes(event.target)) return;
  showAccent(event.target.value);
  status.textContent = '';
  try {
    localStorage.setItem(accentKey, event.target.value);
  } catch {
    status.textContent = 'The accent will reset when you reopen the app.';
  }
});

choose.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (!file) return;
  choose.disabled = true;
  remove.disabled = true;
  status.textContent = 'Preparing photo…';
  try {
    const photo = await makeWallpaper(file);
    localStorage.setItem(photoKey, photo);
    showPhoto(photo);
    status.textContent = 'Background photo saved on this device.';
  } catch (error) {
    status.textContent = error.name === 'QuotaExceededError'
      ? 'There is not enough storage for this photo. Try a smaller image.'
      : 'Could not use this photo. Try a JPEG or PNG.';
  } finally {
    choose.disabled = false;
    remove.disabled = false;
  }
});

remove.addEventListener('click', () => {
  try {
    localStorage.removeItem(photoKey);
    showPhoto(null);
    choose.focus();
    status.textContent = 'Background photo removed.';
  } catch {
    status.textContent = 'Could not remove the saved photo.';
  }
});
