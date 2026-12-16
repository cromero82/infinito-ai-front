import { Component, Inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { DragDropModule } from '@angular/cdk/drag-drop';

export interface VentaPorMetodoRow {
  metodoPagoId: number;
  metodoPagoNombre: string;
  totalVendido: number;
  color?: string | null;
}

export interface VentasPorMetodoDialogData {
  total: number;
  filas: VentaPorMetodoRow[];
}

@Component({
  selector: 'vex-ventas-por-metodo-dialog',
  imports: [
    CurrencyPipe,
    DragDropModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './ventas-por-metodo-dialog.component.html',
  styleUrl: './ventas-por-metodo-dialog.component.scss'
})
export class VentasPorMetodoDialogComponent {
  constructor(
    @Inject(MAT_DIALOG_DATA) public data: VentasPorMetodoDialogData,
    private dialogRef: MatDialogRef<VentasPorMetodoDialogComponent>
  ) {}

  get filas(): VentaPorMetodoRow[] {
    return this.data.filas ?? [];
  }

  get total(): number {
    return Number(this.data.total) || 0;
  }

  colorDe(fila: VentaPorMetodoRow): string {
    const c = (fila.color || '').trim();
    return c || '#1565c0';
  }

  close(): void {
    this.dialogRef.close();
  }
}
