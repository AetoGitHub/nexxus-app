/** Medidas de una hoja del reporte en pantalla (A4 a 96 dpi) y en el PDF (mm). */
const PAGE_PX = { width: 794, height: 1123 }
const PAGE_MM = { width: 210, height: 297 }

/** Nitidez de la captura: 2× se lee bien impreso sin que el PDF pese demasiado. */
const PIXEL_RATIO = 2

/** Los nodos marcados `cr-no-print` (p. ej. «Crear como tarea») no salen en el PDF, igual que al imprimir. */
function isPrintable(node: HTMLElement): boolean {
  return !(node instanceof Element && node.classList.contains('cr-no-print'))
}

/**
 * Genera y descarga el PDF del reporte: cada `.cr-page` dentro de `root` se captura como imagen y va a una hoja
 * A4. Las librerías se cargan solo al descargar (no pesan en la carga de la página).
 */
export async function downloadCeoReportPdf(root: HTMLElement, fileName: string): Promise<void> {
  const pages = Array.from(root.querySelectorAll<HTMLElement>('.cr-page'))
  if (!pages.length) {
    throw new Error('No hay hojas para exportar')
  }

  const [{ toJpeg, getFontEmbedCSS }, { jsPDF }] = await Promise.all([
    import('html-to-image'),
    import('jspdf'),
  ])

  await document.fonts.ready

  // Congela las animaciones (líneas «en preparación» de la IA) mientras se captura.
  root.classList.add('cr-exporting')
  try {
    // Las fuentes se incrustan una sola vez y se reutilizan en cada hoja.
    const fontEmbedCSS = await getFontEmbedCSS(pages[0]!).catch(() => undefined)

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })

    for (const [index, page] of pages.entries()) {
      const image = await toJpeg(page, {
        quality: 0.92,
        pixelRatio: PIXEL_RATIO,
        // Medidas fijas: el visor escala las hojas con `zoom` y eso no debe cambiar la captura.
        width: PAGE_PX.width,
        height: PAGE_PX.height,
        // El fondo de cada hoja es el suyo (la portada y los insights son oscuros): un color fijo lo pisaría.
        backgroundColor: getComputedStyle(page).backgroundColor,
        cacheBust: true,
        fontEmbedCSS,
        filter: isPrintable,
      })

      if (index > 0) {
        pdf.addPage('a4', 'portrait')
      }
      pdf.addImage(image, 'JPEG', 0, 0, PAGE_MM.width, PAGE_MM.height, undefined, 'FAST')
    }

    pdf.save(fileName)
  }
  finally {
    root.classList.remove('cr-exporting')
  }
}
