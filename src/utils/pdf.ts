const A4_WIDTH_PX = 794;

async function imageUrlToDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function prepareImagesForPdf(root: HTMLElement): Promise<Map<string, string>> {
  const cache = new Map<string, string>();
  const imgs = Array.from(root.querySelectorAll('img'));

  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src');
      if (!src || src.startsWith('data:') || cache.has(src)) return;

      const dataUrl = await imageUrlToDataUrl(src);
      if (dataUrl) {
        cache.set(src, dataUrl);
      } else if (!src.endsWith('/logo.jpg')) {
        const fallback = await imageUrlToDataUrl('/logo.jpg');
        if (fallback && (img.alt === '' || img.alt.toLowerCase().includes('logo'))) {
          cache.set(src, fallback);
        } else {
          cache.set(src, '');
        }
      }
    })
  );

  return cache;
}

/** Captures an A4 sheet DOM node and downloads it as a clean A4 PDF. */
export async function downloadElementAsPdf(element: HTMLElement, fileName: string): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready.catch(() => {});
  }

  const [{ default: html2canvas }, { default: jsPDF }, imageMap] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
    prepareImagesForPdf(element),
  ]);

  const targetHeight = Math.max(1123, element.scrollHeight);

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    width: A4_WIDTH_PX,
    windowWidth: A4_WIDTH_PX,
    windowHeight: targetHeight,
    scrollX: 0,
    scrollY: 0,
    onclone: (clonedDoc, clonedEl) => {
      clonedEl.style.transform = 'none';
      clonedEl.style.boxShadow = 'none';
      clonedEl.style.border = 'none';
      clonedEl.style.width = `${A4_WIDTH_PX}px`;
      clonedEl.style.opacity = '1';

      // Align inline SVG contact icons with canvas-rendered text baseline across mobile/desktop fonts.
      clonedEl.querySelectorAll<HTMLElement>('[data-pdf-contact-icon="true"]').forEach((iconEl) => {
        iconEl.style.position = 'relative';
        iconEl.style.top = '2px';
      });

      clonedEl.querySelectorAll('img').forEach((img) => {
        const src = img.getAttribute('src');
        if (!src) return;
        const mapped = imageMap.get(src);
        if (mapped === '') {
          img.style.display = 'none';
        } else if (mapped) {
          img.setAttribute('src', mapped);
        }
      });

      const body = clonedDoc.body;
      body.style.margin = '0';
    },
  });

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  const imgData = canvas.toDataURL('image/png');

  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
  heightLeft -= pageHeight;

  while (heightLeft > 2) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9_-]+/g, '_');
  pdf.save(`${safeName}.pdf`);
}
