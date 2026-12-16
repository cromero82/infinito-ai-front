import { Component, Inject, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import {
  OrigenFondosDto,
  OrigenFondosService
} from '../../financiero/origenes-fondos/service/origen-fondos.service';

export interface AnularVentaDialogData {
  total: number;
}

export interface AnularVentaDialogResult {
  origenFondosId: number;
}

@Component({
  selector: 'vex-anular-venta-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Anular venta</h2>
    <mat-dialog-content>
      <p class="text-secondary mb-4">
        Se devuelve {{ totalTexto }} al cliente. Elige el origen de fondos del
        reembolso.
      </p>
      <mat-form-field appearance="outline" class="w-full">
        <mat-label>Reembolsar desde</mat-label>
        <mat-select
          [value]="origenFondosId"
          (selectionChange)="origenFondosId = $event.value">
          @for (origen of origenes; track origen.id) {
            <mat-option [value]="origen.id">{{ origen.nombre }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button
        mat-flat-button
        color="primary"
        type="button"
        [disabled]="origenFondosId == null"
        (click)="confirmar()">
        Anular venta
      </button>
    </mat-dialog-actions>
  `
})
export class AnularVentaDialogComponent implements OnInit {
  origenes: OrigenFondosDto[] = [];
  origenFondosId: number | null = null;

  constructor(
    private dialogRef: MatDialogRef<
      AnularVentaDialogComponent,
      AnularVentaDialogResult | undefined
    >,
    private origenFondosService: OrigenFondosService,
    @Inject(MAT_DIALOG_DATA) public data: AnularVentaDialogData
  ) {}

  get totalTexto(): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    })
      .format(this.data?.total ?? 0)
      .replace('COP', '$')
      .trim();
  }

  ngOnInit(): void {
    this.origenFondosService.findAll().subscribe({
      next: (lista) => {
        this.origenes = (lista ?? []).filter(
          (o) => o.activo !== false && o.estado !== 'archivado'
        );
        this.origenFondosId = this.elegirOrigenDefault(this.origenes);
      }
    });
  }

  cancelar(): void {
    this.dialogRef.close(undefined);
  }

  confirmar(): void {
    if (this.origenFondosId == null) {
      return;
    }
    this.dialogRef.close({ origenFondosId: this.origenFondosId });
  }

  private elegirOrigenDefault(lista: OrigenFondosDto[]): number | null {
    const norm = (nombre: string) => nombre.toLowerCase().replace(/\s+/g, '');
    const caja = lista.find((o) => {
      const n = norm(o.nombre ?? '');
      return n === 'caja:efectivo' || n === 'cajaefectivo';
    });
    if (caja) {
      return caja.id;
    }
    return lista.find((o) => o.metodoPagoId === 1)?.id ?? lista[0]?.id ?? null;
  }
}
