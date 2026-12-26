/* ==========================================================
   Sensei Audio Tutor — PDF Thumbnail Picker & Image Engine
   Fixes Japanese CMap & detached ArrayBuffer issues by
   converting selected PDF pages to crisp images client-side.
   ========================================================== */

window.SenseiPdf = (() => {
  const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';

  let currentDoc = null;
  let currentFileName = '';
  let currentPageCount = 0;

  function ensureWorkerConfigured() {
    if (!window.pdfjsLib) {
      throw new Error('PDF.js မဖွင့်နိုင်သေးပါ။ အင်တာနက်ချိတ်ဆက်မှု စစ်ဆေးပါ။');
    }
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_CDN}/pdf.worker.min.js`;
    }
  }

  async function openPdfFile(file) {
    ensureWorkerConfigured();
    // Always copy into fresh Uint8Array so PDF.js worker never detaches caller buffers
    const arrayBuffer = await file.arrayBuffer();
    const dataCopy = new Uint8Array(arrayBuffer.slice(0));

    if (currentDoc) {
      try { await currentDoc.destroy(); } catch {}
      currentDoc = null;
    }

    const loadingTask = pdfjsLib.getDocument({
      data: dataCopy,
      cMapUrl: `${PDFJS_CDN}/cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${PDFJS_CDN}/standard_fonts/`,
      useSystemFonts: true
    });

    const doc = await loadingTask.promise;
    currentDoc = doc;
    currentFileName = file.name || 'document.pdf';
    currentPageCount = doc.numPages;

    return {
      name: currentFileName,
      numPages: currentPageCount,
      sizeKB: Math.max(1, Math.round(file.size / 1024))
    };
  }

  async function closePdf() {
    if (currentDoc) {
      try { await currentDoc.destroy(); } catch {}
      currentDoc = null;
    }
    currentFileName = '';
    currentPageCount = 0;
  }

  function hasOpenPdf() {
    return !!currentDoc;
  }

  function getPdfName() {
    return currentFileName;
  }

  async function renderPageToDataUrl(pageNum, maxDimension = 220, quality = 0.72) {
    if (!currentDoc) throw new Error('PDF မဖွင့်ရသေးပါ။');
    const page = await currentDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const longest = Math.max(baseViewport.width, baseViewport.height) || 1;
    const scale = Math.min(2.6, Math.max(0.2, maxDimension / longest));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    page.cleanup();
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl;
  }

  async function renderPageHighRes(pageNum) {
    // Target ~1480px longest edge: sharp for Japanese Kanji & Furigana, compact for Gemini API
    const dataUrl = await renderPageToDataUrl(pageNum, 1480, 0.86);
    const base64 = dataUrl.split(',')[1] || '';
    return {
      mimeType: 'image/jpeg',
      base64,
      previewUrl: dataUrl
    };
  }

  function compressImageFile(file, maxDimension = 1600, quality = 0.86) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const longest = Math.max(img.width, img.height) || 1;
          const ratio = longest > maxDimension ? maxDimension / longest : 1;
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { alpha: false });
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          canvas.width = 0;
          canvas.height = 0;
          resolve({
            mimeType: 'image/jpeg',
            base64: dataUrl.split(',')[1] || '',
            previewUrl: dataUrl
          });
        };
        img.onerror = () => reject(new Error('ပုံဖိုင် ဖွင့်မရပါ။'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(reader.error || new Error('ပုံဖိုင် ဖတ်မရပါ။'));
      reader.readAsDataURL(file);
    });
  }

  return {
    openPdfFile,
    closePdf,
    hasOpenPdf,
    getPdfName,
    renderPageToDataUrl,
    renderPageHighRes,
    compressImageFile
  };
})();
