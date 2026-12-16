import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { environment } from '../../../../../environments/environment';

/**
 * DTO que representa la venta por método de pago en el corte
 */
export interface VentaTipoCorteDto {
  metodoPagoId: number;
  base?: number;
  totalVentasSistema?: number;
  totalEgresosSistema?: number;
  totalMovimientosSistema?: number;
  /** Cobranzas CxC del periodo. Subconjunto de totalMovimientosSistema, expuesto aparte. */
  totalCobranzasSistema?: number;
  totalSistema: number;
}

/**
 * DTO que representa el resultado de la consulta de rango para corte de ventas
 */
export interface ConsultarRangoCorteDto {
  fechaIni: string;
  fechaFin: string;
  ultimoCorte: any | null;
  ventasTipo: VentaTipoCorteDto[];
  /** Esperado = Σ totalSistema (base + ventas − egresos ± movimientos). No es la venta del día. */
  total: number;
  /** Σ tickets cobrados. Fuente de verdad para Ingresos / dashboard. */
  totalVentasSistema?: number;
  otrosCortesIntersectados: any[];
}

export interface DistribucionEfectivoPendienteDto {
  pendiente: boolean;
  corteVentaId?: number;
  cajaEfectivoId?: number;
  cajaEfectivoNombre?: string;
  saldoCajaEfectivo?: number;
  cajaMenorId?: number;
  cajaMenorNombre?: string;
  cajaGeneralId?: number;
  cajaGeneralNombre?: string;
}

export interface DistribucionEfectivoRequest {
  base: number;
  montoCajaMenor: number;
  montoCajaGeneral: number;
  observacion?: string;
}

export interface DistribucionEfectivoResultDto {
  ok: boolean;
  corteVentaId: number;
  baseSiguienteEfectivo: number;
}

export interface BaseInicialPendienteDto {
  pendiente: boolean;
  cajaEfectivoId?: number;
  cajaEfectivoNombre?: string;
  motivoMovimientoId?: number;
  motivoMovimientoNombre?: string;
}

export interface BaseInicialRequest {
  valor: number;
  fecha?: string;
  observacion?: string;
}

export interface BaseInicialResultDto {
  ok: boolean;
  baseSiguienteEfectivo: number;
  movimientoId: number;
}

/**
 * DTO de venta tipo en un corte (search)
 */
export interface VentaTipoSearchDto {
  id?: number;
  metodoPagoId: number;
  /** Declarado / físico del medio (control de caja). */
  total: number;
  totalSistema: number;
  /** Ventas del sistema en el corte (sin base). Preferido para dashboard de ingresos. */
  totalVentasSistema?: number;
  totalEgresosSistema?: number;
  corteVentaId?: number;
}

export type EstadoCorteVenta = 'creada' | 'revisada' | 'eliminado' | 'dividido';
export type ModoCapturaCorte =
  | 'DECLARADO_CAJERO'
  | 'SOLO_VISIBLE'
  | 'DECLARADO_ADMIN';
export type EstadoRevisionCorte = 'PENDIENTE' | 'OK' | 'SUGERENCIA';

export interface CorteVentaDetalleDto {
  id?: number;
  corteVentaId?: number;
  metodoPagoId: number;
  origenFondosId?: number | null;
  base: number;
  totalVentasSistema: number;
  totalEgresosSistema: number;
  totalMovimientosSistema: number;
  totalSistema: number;
  total: number | null;
  desfase: number | null;
  motivoDesfaseId?: number | null;
  modoCaptura: ModoCapturaCorte;
  declaradoPor?: string | null;
  revisionEstado: EstadoRevisionCorte;
  revisionComentario?: string | null;
  ajusteGenerado?: boolean;
  orden?: number;
}

/**
 * DTO de un corte de venta en la búsqueda
 */
export interface CorteVentaSearchItemDto {
  id: number;
  usuarioId: string;
  fechaCreacion?: string;
  fechaIni: string;
  fechaFin: string;
  ultimoHistorialReciboId?: number;
  /** Contado / declarado (arqueo). */
  total: number;
  /** Esperado = base + ventas − egresos ± movimientos. */
  totalSistema: number;
  /** Σ tickets cobrados. Fuente de verdad para dashboard Ingresos. */
  totalVentasSistema?: number;
  /** Snapshot de indicadores al registrar (migración 74). Nulos en cortes viejos. */
  kpiVentasTurno?: number | null;
  kpiEfectivoDisponible?: number | null;
  kpiMediosElectronicos?: number | null;
  kpiTotalDisponible?: number | null;
  kpiCartera?: number | null;
  kpiCarteraCobrada?: number | null;
  kpiVentasTurnoDelta?: number | null;
  kpiVentasTurnoReferenciaFecha?: string | null;
  kpiVentasTurnoDireccion?: 'SUBE' | 'BAJA' | 'IGUAL' | null;
  kpiCarteraDeltaPct?: number | null;
  kpiCarteraDireccion?: 'SUBE' | 'BAJA' | 'IGUAL' | null;
  ventasTipo: VentaTipoSearchDto[];
  detalles?: CorteVentaDetalleDto[];
  estado: EstadoCorteVenta;
  observacion?: string | null;
  revisadoPor?: string | null;
  fechaRevision?: string | null;
  ultimoVigente?: boolean;
  ultimoCorte: boolean;
  actual: boolean;
}

export interface CorteKpiReferenciaDto {
  kpiCarteraAnterior?: number | null;
  kpiCarteraAnteriorFecha?: string | null;
  kpiVentasTurnoReferencia?: number | null;
  kpiVentasTurnoReferenciaFecha?: string | null;
}

/**
 * Parámetros para consultar el rango de corte de ventas
 */
export interface ConsultarRangoParams {
  fechaIni: string; // Formato ISO: YYYY-MM-DDTHH:mm:ss
  fechaFin: string; // Formato ISO: YYYY-MM-DDTHH:mm:ss
  ultimoCorte: boolean;
  actual: boolean;
  /** Corte que se divide: no entra al piso de solape. */
  excluirCorteId?: number;
}

/**
 * DTO para un ítem de venta tipo en el registro de corte
 */
export interface VentaTipoRegistroItemDto {
  metodoPagoId: number;
  total: number;
  totalSistema: number;
  totalVentasSistema?: number;
  totalEgresosSistema?: number;
  desfase?: number;
  motivoDesfaseId?: number | null;
}

/**
 * DTO para registrar un corte de ventas
 */
export interface RegistrarCorteDto {
  fechaIni: string; // Formato ISO: YYYY-MM-DDTHH:mm:ss
  fechaFin: string; // Formato ISO: YYYY-MM-DDTHH:mm:ss
  total: number;
  totalSistema: number;
  totalVentasSistema?: number;
  ultimoCorte: boolean;
  actual: boolean;
  observacion?: string | null;
  ventasTipo: VentaTipoRegistroItemDto[];
  detalles?: CorteVentaDetalleDto[];
}

export interface DetalleRevisionRequest {
  detalleId: number;
  total?: number | null;
  motivoDesfaseId?: number | null;
  revisionEstado: 'OK' | 'SUGERENCIA';
  revisionComentario?: string | null;
}

export interface DividirCorteParticionDto {
  fechaDesde: string;
  fechaHasta: string;
  montoCajaMenor?: number;
  montoCajaGeneral?: number;
}

export interface DividirCorteRequestDto {
  motivo: string;
  particiones: DividirCorteParticionDto[];
}

export interface DividirCorteResultDto {
  ok: boolean;
  correccionId: number;
  tipo: 'SPLIT' | 'EDICION';
  corteOriginalId: number;
  cortesNuevosIds: number[];
}

export interface DistribucionOriginalCorteDto {
  corteVentaId: number;
  cajaMenorId: number;
  montoCajaMenor: number;
  cajaGeneralId: number;
  montoCajaGeneral: number;
}

/**
 * Servicio para gestión de cortes de venta
 */
@Injectable({
  providedIn: 'root'
})
export class CorteVentaService {
  private readonly apiUrl = `${environment.apiUrlRelationalDb}/corte-venta`;

  constructor(private http: HttpClient) {}

  /**
   * Fecha de calendario local (YYYY-MM-DD) a partir de un ISO, ignorando la hora.
   * Sirve para agrupar cortes que caen el mismo día aunque `fechaIni`/`fechaFin` difieran en hora.
   */
  static fechaCalendarioDesdeIso(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return '';
    }
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /**
   * Jornada del corte para Ingresos: día de {@code fechaIni} (apertura del turno).
   * No usar fecha de registro: un cierre pasada medianoche apilaba dos turnos
   * en el mismo día y inflaba el promedio (~5M / ~3.4M vs ~2.1M reales).
   */
  static fechaCalendarioDeCorte(c: CorteVentaSearchItemDto): string {
    const iso = c.fechaIni || c.fechaCreacion;
    if (!iso) {
      return '';
    }
    return CorteVentaService.fechaCalendarioDesdeIso(iso);
  }

  /**
   * Agrupa cortes que comparten la misma jornada ({@code fechaIni}),
   * **sin** separar por usuario.
   * Suma totales y fusiona `ventasTipo` por `metodoPagoId` (incluye `totalVentasSistema`).
   * Sirve para vistas tipo dashboard: un solo valor por día.
   */
  agruparPorFechaCalendario(
    cortes: CorteVentaSearchItemDto[]
  ): CorteVentaSearchItemDto[] {
    if (!cortes?.length) {
      return [];
    }

    const grupos = new Map<string, CorteVentaSearchItemDto[]>();
    for (const c of cortes) {
      const dia = CorteVentaService.fechaCalendarioDeCorte(c);
      if (!dia) {
        continue;
      }
      const arr = grupos.get(dia);
      if (arr) {
        arr.push(c);
      } else {
        grupos.set(dia, [c]);
      }
    }

    const resultado: CorteVentaSearchItemDto[] = [];
    for (const [, items] of grupos) {
      resultado.push(this.combinarCortesMismoDiaUsuario(items));
    }

    return resultado.sort((a, b) => a.fechaIni.localeCompare(b.fechaIni));
  }

  /**
   * Agrupa cortes que comparten el mismo día de calendario y el mismo usuario.
   * Suma totales y fusiona `ventasTipo` por `metodoPagoId`.
   * Más granular que {@link agruparPorFechaCalendario} (mantiene un registro por día y usuario).
   */
  agruparPorFechaYUsuario(
    cortes: CorteVentaSearchItemDto[]
  ): CorteVentaSearchItemDto[] {
    if (!cortes?.length) {
      return [];
    }

    const grupos = new Map<string, CorteVentaSearchItemDto[]>();
    for (const c of cortes) {
      const dia = CorteVentaService.fechaCalendarioDeCorte(c);
      const uid = String(c.usuarioId ?? '');
      const key = `${dia}\u0000${uid}`;
      const arr = grupos.get(key);
      if (arr) {
        arr.push(c);
      } else {
        grupos.set(key, [c]);
      }
    }

    const resultado: CorteVentaSearchItemDto[] = [];
    for (const [, items] of grupos) {
      resultado.push(this.combinarCortesMismoDiaUsuario(items));
    }

    return resultado.sort((a, b) => {
      const cmpF = a.fechaIni.localeCompare(b.fechaIni);
      if (cmpF !== 0) {
        return cmpF;
      }
      return String(a.usuarioId).localeCompare(String(b.usuarioId));
    });
  }

  private combinarCortesMismoDiaUsuario(
    items: CorteVentaSearchItemDto[]
  ): CorteVentaSearchItemDto {
    if (items.length === 1) {
      const only = items[0];
      const ventasTipo = (only.ventasTipo || []).map((vt) => ({ ...vt }));
      const totalVentas = CorteVentaService.totalVentasDeCorte(only);
      return {
        ...only,
        ventasTipo,
        totalVentasSistema: totalVentas,
        totalSistema: Number(only.totalSistema) || 0
      };
    }

    let fechaIniMin = items[0].fechaIni;
    let fechaFinMax = items[0].fechaFin;
    let total = 0;
    let totalSistema = 0;
    let totalVentasDia = 0;
    let idMin = items[0].id;

    const ventasPorMetodo = new Map<
      number,
      {
        total: number;
        totalSistema: number;
        totalVentasSistema: number;
        totalEgresosSistema: number;
        corteVentaId?: number;
        id?: number;
      }
    >();

    for (const it of items) {
      if (it.fechaIni < fechaIniMin) {
        fechaIniMin = it.fechaIni;
      }
      if (it.fechaFin > fechaFinMax) {
        fechaFinMax = it.fechaFin;
      }
      total += Number(it.total) || 0;
      totalSistema += Number(it.totalSistema) || 0;
      totalVentasDia += CorteVentaService.totalVentasDeCorte(it);
      idMin = Math.min(idMin, it.id);

      for (const vt of it.ventasTipo || []) {
        const mid = vt.metodoPagoId;
        const prev = ventasPorMetodo.get(mid);
        const t = Number(vt.total) || 0;
        const ts = Number(vt.totalSistema) || 0;
        const tvs =
          vt.totalVentasSistema != null && Number.isFinite(Number(vt.totalVentasSistema))
            ? Number(vt.totalVentasSistema)
            : 0;
        const te =
          vt.totalEgresosSistema != null && Number.isFinite(Number(vt.totalEgresosSistema))
            ? Number(vt.totalEgresosSistema)
            : 0;
        if (prev) {
          prev.total += t;
          prev.totalSistema += ts;
          prev.totalVentasSistema += tvs;
          prev.totalEgresosSistema += te;
        } else {
          ventasPorMetodo.set(mid, {
            total: t,
            totalSistema: ts,
            totalVentasSistema: tvs,
            totalEgresosSistema: te,
            corteVentaId: vt.corteVentaId,
            id: vt.id
          });
        }
      }
    }

    const ventasTipo: VentaTipoSearchDto[] = [];
    for (const [metodoPagoId, agg] of ventasPorMetodo) {
      ventasTipo.push({
        metodoPagoId,
        total: agg.total,
        totalSistema: agg.totalSistema,
        totalVentasSistema: agg.totalVentasSistema,
        totalEgresosSistema: agg.totalEgresosSistema,
        corteVentaId: agg.corteVentaId,
        id: agg.id
      });
    }
    ventasTipo.sort((a, b) => a.metodoPagoId - b.metodoPagoId);

    const ultimoCorte = items.some((i) => i.ultimoCorte);
    const actual = items.some((i) => i.actual);

    const base = items[0];
    return {
      id: idMin,
      usuarioId: base.usuarioId,
      fechaCreacion: base.fechaCreacion,
      fechaIni: fechaIniMin,
      fechaFin: fechaFinMax,
      ultimoHistorialReciboId: base.ultimoHistorialReciboId,
      total,
      totalSistema,
      totalVentasSistema: totalVentasDia,
      ventasTipo,
      detalles: [],
      estado: base.estado ?? 'revisada',
      observacion:
        items.length > 1
          ? `${items.length} cortes del día`
          : base.observacion,
      revisadoPor: base.revisadoPor,
      fechaRevision: base.fechaRevision,
      ultimoVigente: false,
      ultimoCorte,
      actual
    };
  }

  /**
   * Ventas POS del medio. Solo `totalVentasSistema`.
   * Nunca usa `total` (Contado) ni `totalSistema` (Esperado).
   */
  static montoVentasDeTipo(vt: Pick<VentaTipoSearchDto, 'totalVentasSistema'>): number {
    return Math.round(Number(vt.totalVentasSistema) || 0);
  }

  /**
   * Σ tickets cobrados del corte. Prefiere header, luego detalles, luego ventasTipo.
   * Nunca Contado ni Esperado.
   */
  static totalVentasDeCorte(corte: CorteVentaSearchItemDto): number {
    if (
      corte.totalVentasSistema != null &&
      Number.isFinite(Number(corte.totalVentasSistema))
    ) {
      return Math.round(Number(corte.totalVentasSistema) || 0);
    }
    const porMetodo = CorteVentaService.agregarIngresosPorMetodo([corte]);
    let suma = 0;
    for (const monto of porMetodo.values()) {
      suma += monto;
    }
    return suma;
  }

  /**
   * Ventas POS del medio en el detalle de corte (sin base, egresos ni cobranzas).
   * Las cobranzas ENTRADA_COBRANZA se muestran aparte en el dashboard de Ingresos.
   */
  static montoIngresoDeDetalle(
    d: Pick<CorteVentaDetalleDto, 'totalVentasSistema'>
  ): number {
    return Math.round(Number(d.totalVentasSistema) || 0);
  }

  /** Suma ventas POS por método a partir de `detalles` (fallback: ventasTipo). */
  static agregarIngresosPorMetodo(
    cortes: CorteVentaSearchItemDto[]
  ): Map<number, number> {
    const porMetodo = new Map<number, number>();
    const add = (metodoPagoId: number, monto: number) => {
      if (!Number.isFinite(monto) || monto === 0) {
        return;
      }
      porMetodo.set(metodoPagoId, (porMetodo.get(metodoPagoId) ?? 0) + monto);
    };
    for (const c of cortes || []) {
      if (c.detalles?.length) {
        for (const d of c.detalles) {
          add(d.metodoPagoId, CorteVentaService.montoIngresoDeDetalle(d));
        }
      } else {
        for (const vt of c.ventasTipo || []) {
          add(vt.metodoPagoId, CorteVentaService.montoVentasDeTipo(vt));
        }
      }
    }
    return porMetodo;
  }

  /**
   * Consulta los totales por método de pago en un rango de fechas
   * @param params Parámetros de consulta (fechaIni, fechaFin, ultimoCorte, actual)
   * @returns Observable con los datos del corte
   */
  consultarRango(params: ConsultarRangoParams): Observable<ConsultarRangoCorteDto> {
    const headers = new HttpHeaders({
      Accept: 'application/json'
    });

    let httpParams = new HttpParams()
      .set('fechaIni', params.fechaIni)
      .set('fechaFin', params.fechaFin)
      .set('ultimoCorte', String(params.ultimoCorte))
      .set('actual', String(params.actual));
    if (params.excluirCorteId != null) {
      httpParams = httpParams.set('excluirCorteId', String(params.excluirCorteId));
    }

    return this.http.get<ConsultarRangoCorteDto>(`${this.apiUrl}/consultar-rango`, {
      headers,
      params: httpParams
    });
  }

  /**
   * Busca cortes de venta en un rango de fechas
   * @param fechaIni Fecha inicio en formato ISO (YYYY-MM-DDTHH:mm:ss)
   * @param fechaFin Fecha fin en formato ISO (YYYY-MM-DDTHH:mm:ss)
   * @returns Observable con array de cortes
   */
  search(fechaIni: string, fechaFin: string): Observable<CorteVentaSearchItemDto[]> {
    const headers = new HttpHeaders({
      Accept: 'application/json'
    });
    const params = new HttpParams()
      .set('fechaIni', fechaIni)
      .set('fechaFin', fechaFin);
    return this.http.get<CorteVentaSearchItemDto[]>(`${this.apiUrl}/search`, {
      headers,
      params
    });
  }

  /**
   * Registra un corte de ventas
   * @param dto Datos del corte a registrar
   * @returns Observable con la respuesta del servidor
   */
  registrarCorte(dto: RegistrarCorteDto): Observable<CorteVentaSearchItemDto> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      Accept: 'application/json'
    });
    return this.http.post<CorteVentaSearchItemDto>(this.apiUrl, dto, { headers });
  }

  obtenerDistribucionPendiente(): Observable<DistribucionEfectivoPendienteDto> {
    return this.http.get<DistribucionEfectivoPendienteDto>(
      `${this.apiUrl}/distribucion-pendiente`
    );
  }

  confirmarDistribucionEfectivo(
    corteId: number,
    body: DistribucionEfectivoRequest
  ): Observable<DistribucionEfectivoResultDto> {
    return this.http.post<DistribucionEfectivoResultDto>(
      `${this.apiUrl}/${corteId}/distribucion-efectivo`,
      body
    );
  }

  obtenerBaseInicialPendiente(): Observable<BaseInicialPendienteDto> {
    return this.http.get<BaseInicialPendienteDto>(
      `${this.apiUrl}/base-inicial-pendiente`
    );
  }

  confirmarBaseInicial(
    body: BaseInicialRequest
  ): Observable<BaseInicialResultDto> {
    return this.http.post<BaseInicialResultDto>(
      `${this.apiUrl}/base-inicial`,
      body
    );
  }

  obtenerPorId(id: number): Observable<CorteVentaSearchItemDto> {
    return this.http.get<CorteVentaSearchItemDto>(`${this.apiUrl}/${id}`);
  }

  /**
   * Carga varios cortes por id (`GET /corte-venta/by-ids?ids=1&ids=2`).
   * Conserva el orden de `ids` en la respuesta del backend.
   */
  obtenerPorIds(ids: number[]): Observable<CorteVentaSearchItemDto[]> {
    const unique = Array.from(
      new Set((ids ?? []).filter((id) => Number.isFinite(id)))
    );
    if (unique.length === 0) {
      return of([]);
    }
    let params = new HttpParams();
    for (const id of unique) {
      params = params.append('ids', String(id));
    }
    return this.http.get<CorteVentaSearchItemDto[]>(`${this.apiUrl}/by-ids`, {
      params
    });
  }

  kpiReferencia(): Observable<CorteKpiReferenciaDto> {
    return this.http.get<CorteKpiReferenciaDto>(`${this.apiUrl}/kpi-referencia`);
  }

  finalizarRevision(
    id: number,
    detalles: DetalleRevisionRequest[]
  ): Observable<CorteVentaSearchItemDto> {
    return this.http.put<CorteVentaSearchItemDto>(
      `${this.apiUrl}/${id}/finalizar-revision`,
      { detalles }
    );
  }

  /**
   * Elimina un corte de venta por id.
   */
  eliminar(id: number): Observable<void> {
    const headers = new HttpHeaders({
      Accept: 'application/json'
    });
    return this.http.delete<void>(`${this.apiUrl}/${id}`, { headers });
  }

  /**
   * Divide (SPLIT) o edita (traza EDICION) un corte de ventas mal generado.
   * 1 partición = editor (no toca el ledger); 2+ particiones = SPLIT completo.
   */
  dividir(id: number, request: DividirCorteRequestDto): Observable<DividirCorteResultDto> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      Accept: 'application/json'
    });
    return this.http.post<DividirCorteResultDto>(`${this.apiUrl}/${id}/dividir`, request, {
      headers
    });
  }

  /** Monto originalmente distribuido a Caja Menor/General por este corte (para el asistente Dividir). */
  obtenerDistribucionOriginal(id: number): Observable<DistribucionOriginalCorteDto> {
    return this.http.get<DistribucionOriginalCorteDto>(
      `${this.apiUrl}/${id}/distribucion-original`
    );
  }
}
