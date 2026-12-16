export type KpiDireccion = 'SUBE' | 'BAJA' | 'IGUAL';

export function direccionDeDelta(delta: number): KpiDireccion {
  if (delta > 0) {
    return 'SUBE';
  }
  if (delta < 0) {
    return 'BAJA';
  }
  return 'IGUAL';
}

export function claseDelta(
  direccion: string | null | undefined,
  invertido = false
): string {
  if (direccion === 'SUBE') {
    return invertido ? 'kpi-delta--danger' : 'kpi-delta--success';
  }
  if (direccion === 'BAJA') {
    return invertido ? 'kpi-delta--success' : 'kpi-delta--danger';
  }
  return 'kpi-delta--igual';
}

export function iconoDelta(direccion: string | null | undefined): string {
  if (direccion === 'SUBE') {
    return 'mat:arrow_upward';
  }
  if (direccion === 'BAJA') {
    return 'mat:arrow_downward';
  }
  return 'mat:remove';
}

export function signoDelta(valor: number): string {
  if (valor > 0) {
    return '+';
  }
  if (valor < 0) {
    return '−';
  }
  return '';
}

export function carteraCobradaPct(cobrada: number, pendiente: number): number {
  const total = cobrada + pendiente;
  if (total <= 0) {
    return 0;
  }
  return Math.round((cobrada / total) * 100);
}

export function carteraPieStyle(cobradaPct: number, hayDatos: boolean): string {
  if (!hayDatos) {
    return 'conic-gradient(#bdbdbd 0 100%)';
  }
  return `conic-gradient(#43a047 0 ${cobradaPct}%, #e53935 0)`;
}

export function carteraDeltaPct(
  actual: number,
  anterior: number | null | undefined
): { pct: number; direccion: KpiDireccion } {
  if (anterior == null || !Number.isFinite(anterior)) {
    return { pct: 0, direccion: 'IGUAL' };
  }
  const cmp = actual - anterior;
  const direccion = direccionDeDelta(cmp);
  if (anterior === 0) {
    return { pct: cmp === 0 ? 0 : 100, direccion };
  }
  return {
    pct: Math.abs(Math.round(((actual - anterior) / anterior) * 1000) / 10),
    direccion
  };
}

/** Pie Cartera: cobrada = total ticket − saldo; pendiente = saldo vigente. */
export function resumenCarteraDeCuentas(
  cuentas: Array<{
    saldoPendiente?: number | null;
    montoOriginal?: number | null;
    totalTicket?: number | null;
  }> | null | undefined
): { pendiente: number; cobrada: number } {
  let pendiente = 0;
  let cobrada = 0;
  for (const c of cuentas ?? []) {
    const saldo = Math.round(Number(c.saldoPendiente) || 0);
    const original = Math.round(Number(c.totalTicket ?? c.montoOriginal) || 0);
    pendiente += saldo;
    cobrada += Math.max(0, original - saldo);
  }
  return { pendiente, cobrada };
}

export function pickUltimoCorteVigente<
  T extends { id: number; estado?: string }
>(cortes: T[] | readonly T[] | null | undefined): T | null {
  const ok = (cortes ?? []).filter(
    (c) => c.estado !== 'eliminado' && c.estado !== 'dividido'
  );
  if (!ok.length) {
    return null;
  }
  return [...ok].sort((a, b) => b.id - a.id)[0];
}

export function ventasDeItem(c: {
  kpiVentasTurno?: number | null;
  totalVentasSistema?: number | null;
}): number {
  if (c.kpiVentasTurno != null && Number.isFinite(Number(c.kpiVentasTurno))) {
    return Math.round(Number(c.kpiVentasTurno));
  }
  return Math.round(Number(c.totalVentasSistema) || 0);
}

export function mergeKpiReferencia(
  api: {
    kpiCarteraAnterior?: number | null;
    kpiCarteraAnteriorFecha?: string | null;
    kpiVentasTurnoReferencia?: number | null;
    kpiVentasTurnoReferenciaFecha?: string | null;
  } | null,
  ultimo: {
    fechaFin?: string;
    kpiVentasTurno?: number | null;
    totalVentasSistema?: number | null;
    kpiCartera?: number | null;
  } | null
): {
  kpiCarteraAnterior: number | null;
  kpiCarteraAnteriorFecha: string | null;
  kpiVentasTurnoReferencia: number | null;
  kpiVentasTurnoReferenciaFecha: string | null;
} {
  return {
    kpiCarteraAnterior:
      api?.kpiCarteraAnterior != null && Number.isFinite(Number(api.kpiCarteraAnterior))
        ? Math.round(Number(api.kpiCarteraAnterior))
        : null,
    kpiCarteraAnteriorFecha: api?.kpiCarteraAnteriorFecha ?? null,
    kpiVentasTurnoReferencia:
      ultimo != null
        ? ventasDeItem(ultimo)
        : api?.kpiVentasTurnoReferencia ?? null,
    kpiVentasTurnoReferenciaFecha:
      ultimo?.fechaFin ?? api?.kpiVentasTurnoReferenciaFecha ?? null
  };
}

export function inicioDelDiaLocal(d = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export type LineaTicketCartera = {
  subtotal?: number | null;
  fechaCreacion?: string | null;
};

/** Inicio del día de negocio: hoy local o la fecha más reciente en CxC/abonos/ítems. */
export function inicioDiaCartera(
  cuentas: Array<{ fechaOrigen?: string | null }> | null | undefined,
  abonosPorCuentaId: Record<
    number,
    Array<{ fechaAbono?: string | null }>
  >,
  lineasPorReciboId: Record<number, LineaTicketCartera[]> = {},
  ahora = new Date()
): Date {
  let maxYmd = ymdLocal(ahora);
  for (const c of cuentas ?? []) {
    const y = fechaCalendario(c.fechaOrigen);
    if (y && y > maxYmd) {
      maxYmd = y;
    }
  }
  for (const abonos of Object.values(abonosPorCuentaId)) {
    for (const a of abonos) {
      const y = fechaCalendario(a.fechaAbono);
      if (y && y > maxYmd) {
        maxYmd = y;
      }
    }
  }
  for (const lineas of Object.values(lineasPorReciboId)) {
    for (const l of lineas) {
      const y = fechaCalendario(l.fechaCreacion);
      if (y && y > maxYmd) {
        maxYmd = y;
      }
    }
  }
  const [Y, M, D] = maxYmd.split('-').map(Number);
  return new Date(Y, M - 1, D);
}

export function ymdLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fechaCalendario(iso: string | null | undefined): string | null {
  if (!iso) {
    return null;
  }
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(iso).trim());
  return m ? m[1] : null;
}

function creditoAlInicioDelDia(
  cuenta: {
    reciboId?: number | null;
    montoOriginal?: number | null;
    totalTicket?: number | null;
  },
  lineasPorReciboId: Record<number, LineaTicketCartera[]>,
  hoyYmd: string
): number {
  const fallback = Math.round(Number(cuenta.totalTicket ?? cuenta.montoOriginal) || 0);
  const reciboId = cuenta.reciboId != null ? Number(cuenta.reciboId) : 0;
  const lineas = reciboId ? lineasPorReciboId[reciboId] : undefined;
  if (!lineas?.length) {
    return fallback;
  }
  return lineas.reduce((s, l) => {
    const ymd = fechaCalendario(l.fechaCreacion);
    if (!ymd || ymd >= hoyYmd) {
      return s;
    }
    return s + Math.round(Number(l.subtotal) || 0);
  }, 0);
}

type CuentaCarteraAsOf = {
  id: number;
  fechaOrigen: string;
  reciboId?: number | null;
  montoOriginal?: number | null;
  totalTicket?: number | null;
};

type AbonosPorCuentaId = Record<
  number,
  Array<{ monto?: number | null; fechaAbono?: string | null }>
>;

/**
 * Pendiente y cobrada al inicio del día calendario.
 * CxC abierta ese día no entra; abonos e ítems de ticket de ese día no cuentan.
 */
export function carteraResumenAlInicioDelDia(
  cuentas: CuentaCarteraAsOf[] | null | undefined,
  abonosPorCuentaId: AbonosPorCuentaId,
  inicioHoy: Date,
  lineasPorReciboId: Record<number, LineaTicketCartera[]> = {}
): { pendiente: number; cobrada: number } {
  const hoyYmd = ymdLocal(inicioHoy);
  let pendiente = 0;
  let cobrada = 0;
  for (const c of cuentas ?? []) {
    const origenYmd = fechaCalendario(c.fechaOrigen);
    if (!origenYmd || origenYmd >= hoyYmd) {
      continue;
    }
    const credit = creditoAlInicioDelDia(c, lineasPorReciboId, hoyYmd);
    const cobradoAntes = (abonosPorCuentaId[c.id] ?? []).reduce((s, a) => {
      const ymd = fechaCalendario(a.fechaAbono);
      if (!ymd || ymd >= hoyYmd) {
        return s;
      }
      return s + Math.round(Number(a.monto) || 0);
    }, 0);
    const saldo = Math.max(0, credit - cobradoAntes);
    pendiente += saldo;
    cobrada += Math.max(0, credit - saldo);
  }
  return { pendiente, cobrada };
}

/**
 * Saldo de cartera al inicio del día calendario.
 * CxC abierta hoy no entra; abonos e ítems de ticket de hoy no cuentan.
 */
export function carteraSaldoAlInicioDelDia(
  cuentas: CuentaCarteraAsOf[] | null | undefined,
  abonosPorCuentaId: AbonosPorCuentaId,
  inicioHoy: Date,
  lineasPorReciboId: Record<number, LineaTicketCartera[]> = {}
): number {
  return carteraResumenAlInicioDelDia(
    cuentas,
    abonosPorCuentaId,
    inicioHoy,
    lineasPorReciboId
  ).pendiente;
}

/** Cartera al cierre del día calendario de `dia` (corte de ese día). */
export function carteraResumenAlCierreDelDia(
  cuentas: CuentaCarteraAsOf[] | null | undefined,
  abonosPorCuentaId: AbonosPorCuentaId,
  dia: Date,
  lineasPorReciboId: Record<number, LineaTicketCartera[]> = {}
): { pendiente: number; cobrada: number } {
  const siguiente = inicioDelDiaLocal(dia);
  siguiente.setDate(siguiente.getDate() + 1);
  return carteraResumenAlInicioDelDia(
    cuentas,
    abonosPorCuentaId,
    siguiente,
    lineasPorReciboId
  );
}
