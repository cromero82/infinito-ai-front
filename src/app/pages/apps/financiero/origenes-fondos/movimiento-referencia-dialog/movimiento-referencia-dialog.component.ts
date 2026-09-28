import { Component, Inject, OnInit } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DragDropModule, CdkDrag, CdkDragHandle } from '@angular/cdk/drag-drop';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { AuthService } from '../../../../../auth/service/auth.service';
import {
  EgresoDto,
  EgresosService
} from '../../egresos/service/egresos.service';
import {
  CorteVentaDetalleDto,
  CorteVentaSearchItemDto,
  CorteVentaService
} from '../../../ventas/service/corte-venta.service';
import {
  MetodoPagoDto,
  MetodoPagoService
} from '../../../ventas/service/metodo-pago.service';
import { OrigenFondosService } from '../service/origen-fondos.service';
import { OrigenFondosArbolItemDto } from '../util/origen-fondos-arbol.util';
import {
  LABEL_CARTERA,
  LABEL_EFECTIVO_DISPONIBLE,
  LABEL_MEDIOS_ELECTRONICOS,
  LABEL_TOTAL_DISPONIBLE,
  LABEL_VENTAS_TURNO
} from '../service/total-disponible.service';
import {
  AbonoCxcDto,
  CuentaPorCobrarDto,
  CuentaPorCobrarService
} from '../../../ventas/service/cuenta-por-cobrar.service';
import { ReciboDetalleService } from '../../../ventas/service/recibo-detalle.service';
import {
  carteraDeltaPct as calcCarteraDeltaPct,
  carteraResumenAlCierreDelDia,
  carteraSaldoAlInicioDelDia,
  direccionDeDelta,
  fechaCalendario,
  inicioDelDiaLocal,
  resumenCarteraDeCuentas,
  ventasDeItem
} from '../../ingresos/kpis-turno.util';
import {
  VentasPorMetodoDialogComponent,
  VentasPorMetodoDialogData
} from '../../ingresos/cierre-ventas/ventas-por-metodo-dialog.component';

export interface MovimientoReferenciaDialogData {
  origenTipo: string;
  /** Un solo id (flujo OF / egreso / un corte). */
  idReferencia?: number;
  /**
   * Varios cortes (p. ej. Ingresos → Detalles por fecha).
   * Si viene poblado, tiene prioridad sobre `idReferencia` para vista corte.
   */
  corteIds?: number[];
  /**
   * Grupos de cortes (filas de Ingresos → Detalles por Fecha) para avanzar
   * con < > sin cerrar el modal.
   */
  navegacionCortes?: { corteIds: number[] }[];
  /** usuario_id del movimiento (quien lo registró). */
  usuarioId?: string | null;
}

type VistaReferencia = 'egreso' | 'corte' | 'desconocido';

@Component({
  selector: 'vex-movimiento-referencia-dialog',
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatDividerModule,
    MatTableModule,
    MatTabsModule,
    MatTooltipModule,
    DragDropModule,
    CdkDrag,
    CdkDragHandle
  ],
  templateUrl: './movimiento-referencia-dialog.component.html',
  styleUrl: './movimiento-referencia-dialog.component.scss'
})
export class MovimientoReferenciaDialogComponent implements OnInit {
  loading = true;
  error: string | null = null;
  vista: VistaReferencia = 'desconocido';
  titulo = 'Detalle';
  /** Fecha del corte en badge: «Sábado, 15 Agosto». */
  fechaTitulo = '';
  nombreUsuario = '—';

  egreso: EgresoDto | null = null;
  /** Lista de cortes (1..N). El seleccionado es `corte`. */
  cortes: CorteVentaSearchItemDto[] = [];
  corteSeleccionadoIndex = 0;
  origenEgresoNombre: string | null = null;

  private metodosPorId = new Map<number, MetodoPagoDto>();

  vistaTabla: 'compacta' | 'extendida' = 'compacta';
  readonly columnasCompacta = ['metodo', 'sistema', 'real', 'desfase'];
  readonly columnasExtendida = [
    'metodo',
    'base',
    'ventas',
    'egresos',
    'movimientos',
    'sistema',
    'real',
    'desfase'
  ];

  readonly labelVentasTurno = LABEL_VENTAS_TURNO;
  readonly labelEfectivoDisponible = LABEL_EFECTIVO_DISPONIBLE;
  readonly labelMediosElectronicos = LABEL_MEDIOS_ELECTRONICOS;
  readonly labelCartera = LABEL_CARTERA;
  readonly labelTotalDisponible = LABEL_TOTAL_DISPONIBLE;
  private carteraLivePendiente = 0;
  private carteraLiveCobrada = 0;
  private carteraAsOfPorCorteId = new Map<
    number,
    { pendiente: number; cobrada: number; anterior: number }
  >();
  private carteraDeltaListo = false;
  private navegacionGrupos: number[][] = [];
  private navegacionIndex = 0;
  private cargaSeq = 0;
  private ventasRefMonto: number | null = null;
  private ventasRefFecha: string | null = null;

  constructor(
    private dialogRef: MatDialogRef<MovimientoReferenciaDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: MovimientoReferenciaDialogData,
    private dialog: MatDialog,
    private egresosService: EgresosService,
    private corteVentaService: CorteVentaService,
    private metodoPagoService: MetodoPagoService,
    private origenFondosService: OrigenFondosService,
    private authService: AuthService,
    private cuentaPorCobrarService: CuentaPorCobrarService,
    private reciboDetalleService: ReciboDetalleService
  ) {}

  ngOnInit(): void {
    this.nombreUsuario = this.resolverNombreUsuario(this.data.usuarioId);
    const tipo = (this.data.origenTipo ?? '').toUpperCase();
    if (tipo === 'EGRESO' || tipo === 'EGRESO_REVERSION') {
      this.vista = 'egreso';
      const id = this.data.idReferencia;
      this.titulo =
        tipo === 'EGRESO_REVERSION'
          ? `Reversión egreso #${id}`
          : `Egreso #${id}`;
      if (id == null) {
        this.loading = false;
        this.error = 'Falta id de egreso.';
        return;
      }
      this.cargarEgreso(id);
      return;
    }
    if (
      tipo === 'CORTE_VENTA' ||
      tipo === 'CORTE_VENTA_REVERSO' ||
      tipo === 'CIERRE' ||
      tipo === 'CIERRE_REVERSO'
    ) {
      this.vista = 'corte';
      const ids = this.resolverCorteIds();
      this.inicializarNavegacion(ids);
      this.titulo =
        ids.length > 1
          ? `Corte de venta (${ids.length})`
          : `Corte de venta #${ids[0] ?? ''}`;
      this.cargarCortes(ids);
      return;
    }
    this.vista = 'desconocido';
    this.titulo = 'Referencia';
    this.loading = false;
    this.error = `No hay vista de solo lectura para origen «${this.data.origenTipo}».`;
  }

  get corte(): CorteVentaSearchItemDto | null {
    return this.cortes[this.corteSeleccionadoIndex] ?? null;
  }

  get esMultiCorte(): boolean {
    return this.cortes.length > 1;
  }

  private resolverCorteIds(): number[] {
    if (this.data.corteIds?.length) {
      return this.data.corteIds.filter((id) => Number.isFinite(id));
    }
    if (this.data.idReferencia != null) {
      return [this.data.idReferencia];
    }
    return [];
  }

  private resolverNombreUsuario(usuarioId: string | null | undefined): string {
    const id = usuarioId?.trim();
    if (!id) {
      return '—';
    }
    const u = this.authService
      .obtenerTodosUsuariosCache()
      .find((x) => x.id === id);
    return u?.nombre?.trim() || id;
  }

  private cargarEgreso(id: number): void {
    this.egresosService
      .getEgresoById(id)
      .pipe(
        catchError(() => {
          this.error = `No se pudo cargar el egreso #${id}.`;
          this.loading = false;
          return of(null);
        })
      )
      .subscribe((egreso) => {
        if (!egreso) {
          return;
        }
        this.egreso = egreso;
        if (egreso.origenFondosId != null) {
          this.origenFondosService
            .findArbol()
            .pipe(catchError(() => of([] as OrigenFondosArbolItemDto[])))
            .subscribe((arbol) => {
              const cuenta = arbol.find((o) => o.id === egreso.origenFondosId);
              this.origenEgresoNombre =
                cuenta?.nombre ?? `Origen #${egreso.origenFondosId}`;
              this.loading = false;
            });
        } else {
          this.loading = false;
        }
      });
  }

  private cargarCortes(ids: number[]): void {
    const seq = ++this.cargaSeq;
    this.loading = true;
    this.error = null;
    this.carteraAsOfPorCorteId.clear();
    this.carteraDeltaListo = false;
    this.ventasRefMonto = null;
    this.ventasRefFecha = null;
    if (!ids.length) {
      this.loading = false;
      this.error = 'No se indicaron ids de corte.';
      return;
    }
    if (!this.metodosPorId.size) {
      this.metodoPagoService.obtenerMetodosPagoParaTickets().subscribe({
        next: (mps) => {
          this.metodosPorId = new Map((mps ?? []).map((m) => [m.id, m]));
        }
      });
    }
    this.corteVentaService
      .obtenerPorIds(ids)
      .pipe(
        catchError(() => {
          if (seq !== this.cargaSeq) {
            return of([] as CorteVentaSearchItemDto[]);
          }
          this.error =
            ids.length > 1
              ? `No se pudieron cargar los cortes (${ids.join(', ')}).`
              : `No se pudo cargar el corte #${ids[0]}.`;
          this.loading = false;
          return of([] as CorteVentaSearchItemDto[]);
        })
      )
      .subscribe((lista) => {
        if (seq !== this.cargaSeq) {
          return;
        }
        this.cortes = lista ?? [];
        this.corteSeleccionadoIndex = 0;
        if (!this.cortes.length) {
          this.error =
            ids.length > 1
              ? 'No se encontraron cortes para los ids indicados.'
              : `No se encontró el corte #${ids[0]}.`;
        } else {
          this.actualizarTituloCortes();
          if (!this.data.usuarioId && this.corte?.usuarioId) {
            this.nombreUsuario = this.resolverNombreUsuario(this.corte.usuarioId);
          }
        }
        this.loading = false;
        this.cargarCarteraLive();
        this.cargarVentasDelta();
      });
  }

  private cargarCarteraLive(): void {
    if (!this.cortes.length) {
      return;
    }
    if (this.cortes.every((c) => c.kpiCartera != null)) {
      return;
    }
    forkJoin({
      vigentes: this.cuentaPorCobrarService
        .listarVigentes()
        .pipe(catchError(() => of([] as CuentaPorCobrarDto[]))),
      archivados: this.cuentaPorCobrarService
        .listarArchivados()
        .pipe(catchError(() => of([] as CuentaPorCobrarDto[])))
    })
      .pipe(
        switchMap(({ vigentes, archivados }) => {
          const porId = new Map<number, CuentaPorCobrarDto>();
          for (const c of [...(vigentes ?? []), ...(archivados ?? [])]) {
            porId.set(c.id, c);
          }
          const cuentas = [...porId.values()];
          const live = resumenCarteraDeCuentas(vigentes);
          this.carteraLivePendiente = live.pendiente;
          this.carteraLiveCobrada = live.cobrada;
          const movs$ = cuentas.length
            ? forkJoin(
                cuentas.map((c) =>
                  forkJoin({
                    id: of(c.id),
                    reciboId: of(c.reciboId ?? null),
                    abonos: this.cuentaPorCobrarService
                      .listarAbonos(c.id)
                      .pipe(catchError(() => of([] as AbonoCxcDto[]))),
                    lineas: c.reciboId
                      ? this.reciboDetalleService
                          .getDetallesByRecibo(c.reciboId)
                          .pipe(catchError(() => of([])))
                      : of([])
                  })
                )
              )
            : of(
                [] as {
                  id: number;
                  reciboId: number | null;
                  abonos: AbonoCxcDto[];
                  lineas: { subtotal?: number | null; fechaCreacion?: string | null }[];
                }[]
              );
          return movs$.pipe(
            map((rows) => {
              const abonosPorId: Record<number, AbonoCxcDto[]> = {};
              const lineasPorRecibo: Record<
                number,
                { subtotal?: number | null; fechaCreacion?: string | null }[]
              > = {};
              for (const r of rows) {
                abonosPorId[r.id] = r.abonos;
                if (r.reciboId != null) {
                  lineasPorRecibo[r.reciboId] = r.lineas;
                }
              }
              return { cuentas, abonosPorId, lineasPorRecibo };
            })
          );
        })
      )
      .subscribe(({ cuentas, abonosPorId, lineasPorRecibo }) => {
        for (const c of this.cortes) {
          if (c.id == null || c.kpiCartera != null) {
            continue;
          }
          const dia = inicioDelDiaLocal(
            c.fechaFin ? new Date(c.fechaFin) : new Date()
          );
          const cierre = carteraResumenAlCierreDelDia(
            cuentas,
            abonosPorId,
            dia,
            lineasPorRecibo
          );
          this.carteraAsOfPorCorteId.set(c.id, {
            pendiente: cierre.pendiente,
            cobrada: cierre.cobrada,
            anterior: carteraSaldoAlInicioDelDia(
              cuentas,
              abonosPorId,
              dia,
              lineasPorRecibo
            )
          });
        }
        this.carteraDeltaListo = true;
      });
  }

  private cargarVentasDelta(): void {
    const seq = this.cargaSeq;
    const prevIds = this.navegacionGrupos[this.navegacionIndex - 1];
    if (prevIds?.length) {
      this.corteVentaService
        .obtenerPorIds(prevIds)
        .pipe(catchError(() => of([] as CorteVentaSearchItemDto[])))
        .subscribe((lista) => {
          if (seq !== this.cargaSeq) {
            return;
          }
          this.aplicarVentasRef(lista);
        });
      return;
    }
    const corte = this.corte;
    if (!corte?.fechaIni) {
      return;
    }
    const iniDia = inicioDelDiaLocal(new Date(corte.fechaIni));
    const desde = new Date(iniDia);
    desde.setDate(desde.getDate() - 7);
    this.corteVentaService
      .search(this.isoLocal(desde), this.isoLocal(iniDia))
      .pipe(catchError(() => of([] as CorteVentaSearchItemDto[])))
      .subscribe((lista) => {
        if (seq !== this.cargaSeq) {
          return;
        }
        const ymdCorte = fechaCalendario(corte.fechaIni);
        const vigentes = (lista ?? []).filter(
          (c) =>
            c.estado !== 'eliminado' &&
            c.estado !== 'dividido' &&
            c.id !== corte.id
        );
        let maxYmd: string | null = null;
        for (const c of vigentes) {
          const y = fechaCalendario(c.fechaFin || c.fechaIni);
          if (y && ymdCorte && y < ymdCorte && (!maxYmd || y > maxYmd)) {
            maxYmd = y;
          }
        }
        const delDia = maxYmd
          ? vigentes.filter(
              (c) => fechaCalendario(c.fechaFin || c.fechaIni) === maxYmd
            )
          : [];
        this.aplicarVentasRef(delDia);
      });
  }

  private aplicarVentasRef(
    lista: CorteVentaSearchItemDto[] | null | undefined
  ): void {
    const ok = (lista ?? []).filter(
      (c) => c.estado !== 'eliminado' && c.estado !== 'dividido'
    );
    if (!ok.length) {
      this.ventasRefMonto = null;
      this.ventasRefFecha = null;
      return;
    }
    this.ventasRefMonto = ok.reduce((s, c) => s + ventasDeItem(c), 0);
    const last = [...ok].sort((a, b) =>
      (a.fechaFin || a.fechaIni || '').localeCompare(b.fechaFin || b.fechaIni || '')
    )[ok.length - 1];
    this.ventasRefFecha = last?.fechaFin ?? last?.fechaIni ?? null;
  }

  private isoLocal(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(
      d.getHours()
    )}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  private actualizarTituloCortes(): void {
    const n = this.cortes.length;
    this.fechaTitulo = this.formatearFechaTitulo(this.cortes[0]?.fechaIni);
    if (n > 1) {
      this.titulo = `Corte de venta (${n})`;
    } else {
      this.titulo = `Corte de venta #${this.cortes[0].id}`;
    }
  }

  private inicializarNavegacion(idsIniciales: number[]): void {
    const grupos = (this.data.navegacionCortes ?? [])
      .map((g) => (g.corteIds ?? []).filter((id) => Number.isFinite(id)))
      .filter((g) => g.length);
    this.navegacionGrupos = grupos.length ? grupos : [idsIniciales];
    const hit = this.navegacionGrupos.findIndex((g) =>
      idsIniciales.some((id) => g.includes(id))
    );
    this.navegacionIndex = hit >= 0 ? hit : 0;
  }

  get hayNavegacionCortes(): boolean {
    return this.vista === 'corte' && this.navegacionGrupos.length > 1;
  }

  get puedeCorteAnterior(): boolean {
    return this.hayNavegacionCortes && this.navegacionIndex > 0 && !this.loading;
  }

  get puedeCorteSiguiente(): boolean {
    return (
      this.hayNavegacionCortes &&
      this.navegacionIndex < this.navegacionGrupos.length - 1 &&
      !this.loading
    );
  }

  irCorteAnterior(): void {
    if (!this.puedeCorteAnterior) {
      return;
    }
    this.irAGrupo(this.navegacionIndex - 1);
  }

  irCorteSiguiente(): void {
    if (!this.puedeCorteSiguiente) {
      return;
    }
    this.irAGrupo(this.navegacionIndex + 1);
  }

  private irAGrupo(index: number): void {
    const ids = this.navegacionGrupos[index] ?? [];
    if (!ids.length) {
      return;
    }
    this.navegacionIndex = index;
    this.cargarCortes(ids);
  }

  /** Ej.: «Sábado, 15 Agosto» */
  private formatearFechaTitulo(iso: string | null | undefined): string {
    if (!iso) {
      return '';
    }
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return '';
    }
    const diaSemana = this.capitalizar(
      d.toLocaleDateString('es-CO', { weekday: 'long' })
    );
    const diaMes = d.getDate();
    const mes = this.capitalizar(
      d.toLocaleDateString('es-CO', { month: 'long' })
    );
    return `${diaSemana}, ${diaMes} ${mes}`;
  }

  private capitalizar(s: string): string {
    const t = (s ?? '').trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
  }

  onTabChange(index: number): void {
    this.corteSeleccionadoIndex = index;
    const c = this.corte;
    if (c?.usuarioId) {
      this.nombreUsuario = this.resolverNombreUsuario(c.usuarioId);
    }
  }

  etiquetaTabCorte(c: CorteVentaSearchItemDto): string {
    if (this.mismoDiaCalendario(c.fechaIni, c.fechaFin)) {
      return `#${c.id} · ${this.formatearHoraAmPm(c.fechaIni)} - ${this.formatearHoraAmPm(c.fechaFin)}`;
    }
    return `#${c.id} · ${this.formatearPeriodoCorto(c.fechaIni)} — ${this.formatearPeriodoCorto(c.fechaFin)}`;
  }

  private mismoDiaCalendario(a: string, b: string): boolean {
    return (
      CorteVentaService.fechaCalendarioDesdeIso(a) ===
      CorteVentaService.fechaCalendarioDesdeIso(b)
    );
  }

  private formatearHoraAmPm(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return iso;
    }
    let h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const suf = h >= 12 ? 'p.m.' : 'a.m.';
    h = h % 12;
    if (h === 0) {
      h = 12;
    }
    return `${String(h).padStart(2, '0')}:${m} ${suf}`;
  }

  private formatearPeriodoCorto(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return iso;
    }
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy} ${this.formatearHoraAmPm(iso)}`;
  }

  get detallesCorte(): CorteVentaDetalleDto[] {
    return this.corte?.detalles ?? [];
  }

  private baseOculta(d: CorteVentaDetalleDto): number {
    return this.esVistaCompacta && this.esFilaEfectivo(d)
      ? Math.round(Number(d.base) || 0)
      : 0;
  }

  sistemaMostrado(d: CorteVentaDetalleDto): number {
    return Math.round(Number(d.totalSistema) || 0) - this.baseOculta(d);
  }

  realMostrado(d: CorteVentaDetalleDto): number {
    return Math.round(Number(d.total) || 0) - this.baseOculta(d);
  }

  get sumaTotalSistemaDetalle(): number {
    return this.detallesCorte.reduce((s, d) => s + this.sistemaMostrado(d), 0);
  }

  get sumaTotalFisicoDetalle(): number {
    return this.detallesCorte.reduce((s, d) => {
      const real = Math.round(Number(d.total) || 0);
      const base = this.esFilaEfectivo(d)
        ? Math.round(Number(d.base) || 0)
        : 0;
      return s + real - base;
    }, 0);
  }

  esFilaEfectivo(d: CorteVentaDetalleDto): boolean {
    const mp = this.metodosPorId.get(d.metodoPagoId);
    const sigla = (mp?.sigla || '').trim().toUpperCase();
    const nombre = (mp?.descripcion || '').trim().toLowerCase();
    return sigla === 'EF' || nombre === 'efectivo';
  }

  /** Contado físico menos la base de efectivo. */
  contadoMenosBase(d: CorteVentaDetalleDto): number {
    return Math.round(Number(d.total) || 0) - Math.round(Number(d.base) || 0);
  }

  get sumaDesfaseDetalle(): number {
    return this.detallesCorte.reduce((s, d) => s + (Number(d.desfase) || 0), 0);
  }

  get detalleColumns(): string[] {
    return this.vistaTabla === 'extendida'
      ? this.columnasExtendida
      : this.columnasCompacta;
  }

  get esVistaCompacta(): boolean {
    return this.vistaTabla !== 'extendida';
  }

  get hayKpis(): boolean {
    return this.corte != null;
  }

  get kpiVentasTurno(): number {
    if (this.corte?.kpiVentasTurno != null) {
      return Math.round(Number(this.corte.kpiVentasTurno) || 0);
    }
    return this.detallesCorte.reduce(
      (s, d) => s + Math.round(Number(d.totalVentasSistema) || 0),
      0
    );
  }

  get kpiEfectivoDisponible(): number {
    if (this.corte?.kpiEfectivoDisponible != null) {
      return Math.round(Number(this.corte.kpiEfectivoDisponible) || 0);
    }
    return this.detallesCorte
      .filter((d) => this.esFilaEfectivo(d))
      .reduce((s, d) => s + Math.round(Number(d.total) || 0), 0);
  }

  get kpiMediosElectronicos(): number {
    if (this.corte?.kpiMediosElectronicos != null) {
      return Math.round(Number(this.corte.kpiMediosElectronicos) || 0);
    }
    return this.detallesCorte
      .filter((d) => !this.esFilaEfectivo(d))
      .reduce((s, d) => s + Math.round(Number(d.total) || 0), 0);
  }

  get kpiTotalDisponible(): number {
    if (this.corte?.kpiTotalDisponible != null) {
      return Math.round(Number(this.corte.kpiTotalDisponible) || 0);
    }
    return this.kpiEfectivoDisponible + this.kpiMediosElectronicos;
  }

  private carteraAsOf(): {
    pendiente: number;
    cobrada: number;
    anterior: number;
  } | null {
    const id = this.corte?.id;
    if (id == null) {
      return null;
    }
    return this.carteraAsOfPorCorteId.get(id) ?? null;
  }

  private get carteraAnterior(): number {
    return this.carteraAsOf()?.anterior ?? 0;
  }

  get kpiCartera(): number {
    if (this.corte?.kpiCartera != null) {
      return Math.round(Number(this.corte.kpiCartera) || 0);
    }
    return this.carteraAsOf()?.pendiente ?? this.carteraLivePendiente;
  }

  get kpiCarteraCobrada(): number {
    if (this.corte?.kpiCarteraCobrada != null) {
      return Math.round(Number(this.corte.kpiCarteraCobrada) || 0);
    }
    return this.carteraAsOf()?.cobrada ?? this.carteraLiveCobrada;
  }

  get carteraCobradaPct(): number {
    const cobrada = this.kpiCarteraCobrada;
    const pendiente = this.kpiCartera;
    const total = cobrada + pendiente;
    if (total <= 0) {
      return 0;
    }
    return Math.round((cobrada / total) * 100);
  }

  get carteraPendientePct(): number {
    const cobrada = this.carteraCobradaPct;
    const total = this.kpiCarteraCobrada + this.kpiCartera;
    if (total <= 0) {
      return 0;
    }
    return 100 - cobrada;
  }

  get carteraPieStyle(): string {
    const cobrada = this.carteraCobradaPct;
    if (this.kpiCarteraCobrada + this.kpiCartera <= 0) {
      return 'conic-gradient(#bdbdbd 0 100%)';
    }
    return `conic-gradient(#43a047 0 ${cobrada}%, #e53935 0)`;
  }

  claseDelta(direccion: string | null | undefined, invertido = false): string {
    if (direccion === 'SUBE') {
      return invertido ? 'kpi-delta--danger' : 'kpi-delta--success';
    }
    if (direccion === 'BAJA') {
      return invertido ? 'kpi-delta--success' : 'kpi-delta--danger';
    }
    return 'kpi-delta--igual';
  }

  iconoDelta(direccion: string | null | undefined): string {
    if (direccion === 'SUBE') {
      return 'mat:arrow_upward';
    }
    if (direccion === 'BAJA') {
      return 'mat:arrow_downward';
    }
    return 'mat:remove';
  }

  get ventasDireccion(): string {
    if (this.ventasRefMonto != null) {
      return direccionDeDelta(this.ventasDelta);
    }
    return this.corte?.kpiVentasTurnoDireccion || direccionDeDelta(this.ventasDelta);
  }

  get hayVentasDelta(): boolean {
    return this.ventasReferenciaFecha != null;
  }

  get ventasReferenciaFecha(): string | null {
    return this.ventasRefFecha ?? this.corte?.kpiVentasTurnoReferenciaFecha ?? null;
  }

  get hayCarteraDelta(): boolean {
    return !!this.corte?.kpiCarteraDireccion || this.carteraDeltaListo;
  }

  get carteraDireccion(): string {
    if (this.corte?.kpiCarteraDireccion) {
      return this.corte.kpiCarteraDireccion;
    }
    return calcCarteraDeltaPct(this.kpiCartera, this.carteraAnterior).direccion;
  }

  get ventasDelta(): number {
    if (this.ventasRefMonto != null) {
      return this.kpiVentasTurno - this.ventasRefMonto;
    }
    return Math.round(Number(this.corte?.kpiVentasTurnoDelta) || 0);
  }

  get carteraDeltaPct(): number {
    if (this.corte?.kpiCarteraDireccion) {
      const n = Number(this.corte.kpiCarteraDeltaPct);
      return Number.isFinite(n) ? n : 0;
    }
    return calcCarteraDeltaPct(this.kpiCartera, this.carteraAnterior).pct;
  }

  signoDelta(valor: number): string {
    if (valor > 0) {
      return '+';
    }
    if (valor < 0) {
      return '−';
    }
    return '';
  }

  abs(n: number): number {
    return Math.abs(n);
  }

  onVistaTablaChange(value: string): void {
    this.vistaTabla = value === 'extendida' ? 'extendida' : 'compacta';
  }

  abrirVentasPorMetodo(): void {
    const filas = this.detallesCorte.map((d) => ({
      metodoPagoId: d.metodoPagoId,
      metodoPagoNombre: this.metodoPagoNombre(d.metodoPagoId),
      totalVendido: Math.round(Number(d.totalVentasSistema) || 0),
      color: this.metodosPorId.get(d.metodoPagoId)?.color
    }));
    const ventasTickets = filas.reduce((s, f) => s + (Number(f.totalVendido) || 0), 0);
    const cobranzas = Math.max(0, this.kpiVentasTurno - ventasTickets);
    if (cobranzas > 0) {
      filas.push({
        metodoPagoId: -1,
        metodoPagoNombre: 'Cobranzas CxC',
        totalVendido: cobranzas,
        color: '#6a1b9a'
      });
    }
    const data: VentasPorMetodoDialogData = {
      total: this.kpiVentasTurno,
      filas
    };
    this.dialog.open(VentasPorMetodoDialogComponent, {
      width: '560px',
      maxWidth: '95vw',
      data
    });
  }

  metodoPagoNombre(metodoPagoId: number | null | undefined): string {
    if (metodoPagoId == null) {
      return '—';
    }
    return (
      this.metodosPorId.get(metodoPagoId)?.descripcion ?? `MP #${metodoPagoId}`
    );
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
