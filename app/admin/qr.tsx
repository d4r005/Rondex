import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Empty, Header, Screen, SectionTitle } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import { AdminCheckpoint, listCheckpointsAdmin } from '../../src/lib/checkpoints';
import { Qr, qrSvgTag, qrValue } from '../../src/components/Qr';
import { openHtmlInTab, printHtml } from '../../src/lib/print';
import { C, S, T } from '../../src/theme';

const esc = (v: string) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Hoja de QRs para pegar en cada punto.
 *
 * Cada QR lleva el código del punto con prefijo RONDEXX:. Se imprime y se pega
 * en el punto físico; el guardia lo escanea desde la app y queda la
 * verificación con hora del servidor.
 */
export default function QrSheet() {
  const { session, site } = useApp();
  const isAdmin = session?.role === 'admin';

  const [points, setPoints] = useState<AdminCheckpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await listCheckpointsAdmin(site.id);
    setLoading(false);
    if (res.ok) {
      setPoints(res.data.filter((p) => p.active));
      setError('');
    } else {
      setError(res.error);
    }
  }, [isAdmin, site.id]);

  useEffect(() => {
    load();
  }, [load]);

  const html = () => {
    const cards = points
      .map(
        (p) => `<div class="card">
          <div class="qr">${qrSvgTag(qrValue(p.code), 5, 2)}</div>
          <div class="code">${esc(p.code)}</div>
          <div class="name">${esc(p.name)}</div>
          <div class="zone">${esc(p.zone || 'General')}</div>
          <div class="hint">Escanear en Rondex al llegar al punto</div>
        </div>`,
      )
      .join('');

    return `<!doctype html>
<html lang="es"><head><meta charset="utf-8" /><title>QRs ${esc(site.code)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, sans-serif; margin:0; color:#101828; }
  h1 { font-size:15px; margin:0 0 2px; }
  .sub { font-size:9.5px; color:#475467; margin-bottom:10px; }
  .grid { display:flex; flex-wrap:wrap; gap:7mm; }
  .card { width:56mm; border:1px dashed #98A2B3; border-radius:4px; padding:5mm 4mm; text-align:center; page-break-inside:avoid; }
  .qr svg { width:38mm; height:38mm; }
  .code { font-size:14px; font-weight:800; letter-spacing:1px; margin-top:3mm; }
  .name { font-size:9.5px; font-weight:700; margin-top:1mm; }
  .zone { font-size:8px; color:#667085; margin-top:1mm; }
  .hint { font-size:7px; color:#98A2B3; margin-top:2mm; }
</style></head><body>
  <h1>${esc(site.name)} · ${esc(site.code)}</h1>
  <div class="sub">Códigos QR de los puntos de la ronda · ${points.length} puntos · generado ${esc(
    new Date().toLocaleDateString('es-MX'),
  )}</div>
  <div class="grid">${cards}</div>
</body></html>`;
  };

  const print = async () => {
    setBusy(true);
    try {
      await printHtml(html(), 'QRs de la ronda');
    } catch {
      /* cancelado */
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <Screen>
        <Header back kicker="Administración" title="QRs de los puntos" subtitle="Solo el administrador" />
        <Card>
          <Empty icon="lock-closed-outline" text="Esta pantalla es solo para el administrador del sitio." />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        back
        kicker="Administración"
        title="QRs de los puntos"
        subtitle="Imprímelos y pégalos en cada punto"
        right={<Chip label={`${points.length} QRs`} tone="primary" />}
      />

      {error ? (
        <Card tone="danger" style={{ marginBottom: S.md, paddingVertical: 11 }}>
          <Text style={{ color: C.danger, fontSize: 11.5, fontWeight: '700' }}>{error}</Text>
        </Card>
      ) : null}

      <Card glow>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Ionicons name="qr-code-outline" size={20} color={C.primary} />
          <Text style={{ color: C.muted, fontSize: 11, fontWeight: '600', flex: 1 }}>
            Imprime la hoja, recorta cada tarjeta y pégala en su punto. El guardia la escanea con la cámara y
            queda registrada la hora del servidor.
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: S.md, gap: 9 }}>
        <Btn label="Imprimir hoja de QRs" icon="print-outline" onPress={print} loading={busy} />
        {Platform.OS === 'web' ? (
          <Btn label="Abrir hoja en otra pestaña" icon="open-outline" variant="ghost" onPress={() => openHtmlInTab(html())} />
        ) : null}
      </View>

      <SectionTitle>Vista previa</SectionTitle>

      {loading ? (
        <Card>
          <View style={{ paddingVertical: 18, alignItems: 'center' }}>
            <ActivityIndicator color={C.primary} />
          </View>
        </Card>
      ) : null}

      {!loading && !points.length ? (
        <Card>
          <Empty icon="qr-code-outline" text="Todavía no hay puntos activos en la ronda." />
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
        {points.map((p) => (
          <Card key={p.id} style={{ width: 150, alignItems: 'center', padding: 12 }}>
            <Qr value={qrValue(p.code)} size={104} />
            <Text style={{ color: C.text, fontSize: 12, fontWeight: '800', marginTop: 8 }}>{p.code}</Text>
            <Text style={{ color: C.muted, fontSize: 9.5, fontWeight: '600', textAlign: 'center', marginTop: 2 }} numberOfLines={2}>
              {p.name}
            </Text>
            <Text style={[T.tiny, { color: C.mutedSoft, marginTop: 3 }]} numberOfLines={1}>
              {(p.zone || 'General').toUpperCase()}
            </Text>
          </Card>
        ))}
      </View>

      <Text style={{ color: C.mutedSoft, fontSize: 10, textAlign: 'center', marginTop: S.md, fontWeight: '600' }}>
        El QR lleva el código con prefijo RONDEXX; un QR genérico no sirve como evidencia.
      </Text>
    </Screen>
  );
}
