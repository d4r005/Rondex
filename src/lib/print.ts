import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

/**
 * Impresión y PDF de los documentos de Rondex.
 *
 * En web `Print.printAsync` imprime la página de la app, no el HTML: por eso
 * salía una captura de la pantalla. Aquí el HTML se monta en un iframe oculto
 * y se manda a imprimir ese documento, así el reporte sale como reporte.
 * En el teléfono se genera un PDF real con `printToFileAsync` y se comparte.
 */

const waitImages = async (doc: Document, timeout = 4000) => {
  const images = Array.from(doc.images ?? []);
  if (!images.length) return;
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) return resolve();
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, timeout);
        }),
    ),
  );
};

async function printOnWeb(html: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('title', 'Documento Rondex');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(frame);

  const win = frame.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    frame.remove();
    throw new Error('El navegador no permitió preparar el documento');
  }

  doc.open();
  doc.write(html);
  doc.close();

  await waitImages(doc);
  await new Promise((r) => setTimeout(r, 250));

  try {
    win.focus();
    win.print();
  } finally {
    // Se deja el iframe un momento: si se quita antes, algunos navegadores
    // cancelan el diálogo de impresión.
    setTimeout(() => frame.remove(), 60000);
  }
}

/** Abre el documento en una pestaña nueva (para guardarlo o revisarlo). */
export function openHtmlInTab(html: string) {
  if (Platform.OS !== 'web') return;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (!win) URL.revokeObjectURL(url);
}

export type PrintOutcome = { mode: 'print' } | { mode: 'file'; uri: string };

/**
 * Imprime el documento. En web abre el diálogo de impresión con el reporte
 * (de ahí se puede imprimir o "Guardar como PDF"); en el teléfono genera el
 * PDF y abre el menú para compartirlo o guardarlo.
 */
export async function printHtml(html: string, title = 'Rondex'): Promise<PrintOutcome> {
  if (Platform.OS === 'web') {
    await printOnWeb(html);
    return { mode: 'print' };
  }

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: title,
    });
  }
  return { mode: 'file', uri };
}
