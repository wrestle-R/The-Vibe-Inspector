const notes = document.getElementById('obstacle');
const full = document.getElementById('full');
document.getElementById('add').onclick = () => { notes.hidden = false; };
document.getElementById('clear').onclick = () => { notes.hidden = true; };
document.getElementById('cover').onclick = () => full.showModal();
