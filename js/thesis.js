// Thesis reader: renders the PDF page by page on canvases (PDF.js), with no toolbar or download button.
const btn = document.getElementById('thesis-open');
const dlg = document.getElementById('thesis');
const pages = document.getElementById('thesis-pages');
const SRC = 'assets/thesis.pdf';
let doc = null;

fetch(SRC, { method: 'HEAD' }).then((r) => {
  if (r.ok && !(r.headers.get('content-type') || '').includes('html')) {
    btn.removeAttribute('aria-disabled'); btn.textContent = 'Read the thesis';
  }
}).catch(() => {});

async function open() {
  if (btn.hasAttribute('aria-disabled')) return;
  dlg.showModal(); document.body.style.overflow = 'hidden';
  if (doc) return;
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  doc = await pdfjs.getDocument(SRC).promise;
  const first = await doc.getPage(1);
  const ratio = first.getViewport({ scale: 1 }).height / first.getViewport({ scale: 1 }).width;
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); render(e.target); } }), { root: pages, rootMargin: '600px 0px' });
  for (let i = 1; i <= doc.numPages; i++) {
    const c = document.createElement('canvas'); c.dataset.n = i; c.style.aspectRatio = 1 / ratio;
    c.setAttribute('aria-label', `Page ${i} of ${doc.numPages}`);
    pages.append(c); io.observe(c);
  }
}
async function render(c) {
  const page = await doc.getPage(+c.dataset.n);
  const w = c.clientWidth * Math.min(devicePixelRatio || 1, 2);
  const vp = page.getViewport({ scale: w / page.getViewport({ scale: 1 }).width });
  c.width = vp.width; c.height = vp.height;
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
}
function close() { dlg.close(); }
btn.addEventListener('click', open);
btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
document.getElementById('thesis-close').addEventListener('click', close);
dlg.addEventListener('close', () => { document.body.style.overflow = ''; });
dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
pages.addEventListener('contextmenu', (e) => e.preventDefault());
