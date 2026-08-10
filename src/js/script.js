// ── Falling petals background ──
(function initPetals() {
  const container = document.getElementById('petals');
  if (!container) return;
  const colors = [
    ['#F7C6A2', '#EFA378'],
    ['#FBD9BE', '#F2B389'],
    ['#F5B392', '#E89468'],
    ['#DDE9C8', '#B9CC98'],
    ['#EFF5E2', '#CFDDB4'],
  ];
  const COUNT = 60;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < COUNT; i++) {
    const petal = document.createElement('div');
    petal.className = 'petal';
    const dx = Math.round((Math.random() * 144 - 72));
    const spin = Math.round((Math.random() * 400 + 170) * (Math.random() < 0.5 ? -1 : 1));
    const o = (Math.random() * 0.42 + 0.42).toFixed(2);
    const w = Math.round(Math.random() * 12 + 9);
    const h = Math.round(w * (Math.random() * 0.3 + 0.45));
    const left = (Math.random() * 100).toFixed(1);
    const duration = (Math.random() * 24 + 24).toFixed(1);
    const delay = -(Math.random() * duration).toFixed(1);
    const [c1, c2] = colors[i % colors.length];
    petal.style.cssText =
      `--dx: ${dx}px; --spin: ${spin}deg; --o: ${o}; left: ${left}%; width: ${w}px; height: ${h}px; ` +
      `background: linear-gradient(140deg, ${c1}, ${c2}); animation-duration: ${duration}s; animation-delay: ${delay}s;`;
    frag.appendChild(petal);
  }
  container.appendChild(frag);
})();

// ── Background music (autoplay with tap-to-enable fallback) ──
(function initBackgroundAudio() {
  const audio = document.getElementById('alline40-audio');
  if (!audio) return;

  function removePrompt() {
    const el = document.getElementById('alline40-sound-prompt');
    if (el) el.remove();
  }

  audio.play().then(removePrompt).catch(function () {
    if (document.getElementById('alline40-sound-prompt')) return;

    const overlay = document.createElement('div');
    overlay.id = 'alline40-sound-prompt';

    const card = document.createElement('div');
    card.className = 'sound-prompt-card';

    const title = document.createElement('div');
    title.className = 'sound-prompt-title';
    title.textContent = 'Ativar som';

    const text = document.createElement('p');
    text.className = 'sound-prompt-text';
    text.textContent = 'Toque no botão para ouvir a música e ter uma experiência completa.';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn-pill wide';
    button.textContent = 'Ativar som';
    button.addEventListener('click', function () {
      audio.play().then(removePrompt).catch(function () {});
    });

    card.appendChild(title);
    card.appendChild(text);
    card.appendChild(button);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  });
})();

// ── "Grito" sound effect, played on RSVP submit ──
window.alline40PlayGrito = function () {
  const audio = document.getElementById('alline40-grito');
  if (!audio) return;
  audio.currentTime = 0;
  audio.play().catch(function () {});
};

// ── RSVP form ──
(function initRsvpForm() {
  const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyEKBszHd13nF-qRpHZ1IW_mQNKUcj083HaPxW0lHv-CXTXaOA8SoXy9nBVw2otn_ED/exec';

  const form = document.getElementById('rsvp-form');
  const doneEl = document.getElementById('rsvp-done');
  const doneText = document.getElementById('rsvp-done-text');
  const nomeInput = document.getElementById('rsvp-nome');
  const adultosInput = document.getElementById('rsvp-adultos');
  const criancasInput = document.getElementById('rsvp-criancas');
  const recadoInput = document.getElementById('rsvp-recado');
  const errorEl = document.getElementById('rsvp-error');
  const submitBtn = document.getElementById('rsvp-submit');
  if (!form) return;

  function setupCounter(input, min, decId, incId) {
    const decBtn = document.getElementById(decId);
    const incBtn = document.getElementById(incId);
    function clamp(n) {
      return Math.min(10, Math.max(min, n));
    }
    decBtn.addEventListener('click', function () {
      input.value = String(clamp((parseInt(input.value, 10) || 0) - 1));
    });
    incBtn.addEventListener('click', function () {
      input.value = String(clamp((parseInt(input.value, 10) || 0) + 1));
    });
  }

  setupCounter(adultosInput, 1, 'rsvp-adultos-dec', 'rsvp-adultos-inc');
  setupCounter(criancasInput, 0, 'rsvp-criancas-dec', 'rsvp-criancas-inc');

  form.addEventListener('submit', async function (e) {
    e.preventDefault();

    const nome = nomeInput.value.trim();
    if (!nome) {
      errorEl.textContent = 'Por favor, preencha seu nome.';
      errorEl.style.display = 'block';
      return;
    }
    errorEl.textContent = '';
    errorEl.style.display = 'none';

    window.alline40PlayGrito();
    const bgAudio = document.getElementById('alline40-audio');
    if (bgAudio) bgAudio.pause();
    // Pausing here can abort an in-flight play() from the sound-prompt button,
    // which rejects its promise and skips the .then(removePrompt) — clean it up.
    const soundPrompt = document.getElementById('alline40-sound-prompt');
    if (soundPrompt) soundPrompt.remove();

    submitBtn.disabled = true;
    submitBtn.textContent = 'Enviando...';

    const dados = {
      nome,
      adultos: adultosInput.value || '1',
      criancas: criancasInput.value || '0',
      recado: recadoInput.value.trim(),
      data: new Date().toLocaleString('pt-BR'),
    };

    try {
      await fetch(SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(dados),
      });
      doneText.textContent = `Obrigado, ${nome.split(' ')[0] || 'você'}. Nos vemos domingo, 06 de setembro, às 13h.`;
      form.style.display = 'none';
      doneEl.style.display = 'block';
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Confirmar presença';
      errorEl.textContent = 'Não foi possível enviar. Tente novamente.';
      errorEl.style.display = 'block';
    }
  });
})();
