const intro = document.getElementById('navedocs-intro');
const sessionKey = 'navedocs-intro-seen';

let alreadySeen = false;
try {
  alreadySeen = sessionStorage.getItem(sessionKey) === '1';
} catch {
  // O navegador pode bloquear o acesso ao armazenamento.
}

if (intro && !alreadySeen && typeof intro.showModal === 'function') {
  const finish = () => {
    window.clearTimeout(timer);
    intro.remove();
  };
  const timer = window.setTimeout(() => intro.close(), 2000);

  intro.querySelector('.navedocs-intro-skip').addEventListener('click', () => intro.close());
  intro.addEventListener('close', finish, { once: true });
  intro.showModal();

  try {
    sessionStorage.setItem(sessionKey, '1');
  } catch {
    // A abertura continua utilizável sem o armazenamento.
  }
}
