const updateDateEl = document.getElementById('update-date');
if (updateDateEl) {
  const lastModifiedDate = new Date(document.lastModified);
  updateDateEl.textContent = lastModifiedDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

const nameStr = 'Nilesh Kumar Rajwade';
const titleStr = 'M.Tech in Electric Mobility • IIT Delhi';
const speed = 55;

let nameIndex = 0;
let titleIndex = 0;

function typeName() {
  const el = document.getElementById('typewriter-name');
  if (!el) return;

  if (nameIndex < nameStr.length) {
    el.textContent += nameStr.charAt(nameIndex);
    nameIndex += 1;
    setTimeout(typeName, speed);
  } else {
    const cursorName = document.getElementById('cursor-name');
    const cursorTitle = document.getElementById('cursor-title');
    if (cursorName) cursorName.style.display = 'none';
    if (cursorTitle) cursorTitle.style.display = 'inline';
    setTimeout(typeTitle, 220);
  }
}

function typeTitle() {
  const el = document.getElementById('typewriter-title');
  if (!el) return;

  if (titleIndex < titleStr.length) {
    el.textContent += titleStr.charAt(titleIndex);
    titleIndex += 1;
    setTimeout(typeTitle, 38);
  } else {
    const tags = document.querySelector('.hero-tags');
    const contacts = document.querySelector('.hero-contacts');
    const readMore = document.querySelector('.read-more-btn');
    if (tags) tags.classList.add('visible');
    if (contacts) contacts.classList.add('visible');
    if (readMore) readMore.classList.add('visible');
  }
}

window.addEventListener('load', () => {
  setTimeout(typeName, 320);
});
