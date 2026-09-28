import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { forkJoin } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import {
  ConfigurationItem,
  ConfigurationService
} from '../../../../../auth/service/configuration.service';

const VALUE_MAX = 1000;

interface FilaAjuste {
  id: number;
  key: string;
  leyenda: string;
  original: string;
  value: string;
  multilinea: boolean;
}

@Component({
  selector: 'vex-ajustes-configurables-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  templateUrl: './ajustes-configurables-dialog.component.html',
  styleUrl: './ajustes-configurables-dialog.component.scss'
})
export class AjustesConfigurablesDialogComponent implements OnInit {
  filas: FilaAjuste[] = [];
  cargando = true;
  guardando = false;
  error: string | null = null;

  constructor(
    private configuration: ConfigurationService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  get puedeGuardar(): boolean {
    if (this.guardando || this.cargando) {
      return false;
    }
    const cambios = this.cambios();
    return (
      cambios.length > 0 &&
      cambios.every((f) => this.valorValido(f.value))
    );
  }

  etiqueta(fila: FilaAjuste): string {
    const leyenda = fila.leyenda.trim();
    return leyenda || fila.key;
  }

  guardar(): void {
    const cambios = this.cambios();
    if (!this.puedeGuardar || !cambios.length) {
      return;
    }
    this.guardando = true;
    this.error = null;
    forkJoin(
      cambios.map((f) => this.configuration.actualizarPorKey(f.key, f.value))
    )
      .pipe(switchMap(() => this.configuration.obtenerTodasConfiguraciones()))
      .subscribe({
        next: (items) => {
          this.aplicarItems(items);
          this.guardando = false;
          this.snackBar.open('Cambios guardados', 'Cerrar', { duration: 2500 });
        },
        error: () => {
          this.guardando = false;
          this.error = 'No se pudieron guardar los cambios';
          this.snackBar.open(this.error, 'Cerrar', { duration: 3000 });
        }
      });
  }

  private cargar(): void {
    this.cargando = true;
    this.error = null;
    this.configuration.obtenerTodasConfiguraciones().subscribe({
      next: (items) => {
        this.aplicarItems(items);
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        this.error = 'No se pudo cargar la configuración';
      }
    });
  }

  private aplicarItems(items: ConfigurationItem[]): void {
    this.filas = (items || []).map((item) => {
      const value = item.value ?? '';
      return {
        id: item.id,
        key: item.key,
        leyenda: item.leyenda ?? '',
        original: value,
        value,
        multilinea: value.includes('{') || value.length > 60
      };
    });
  }

  private cambios(): FilaAjuste[] {
    return this.filas.filter((f) => f.value !== f.original);
  }

  private valorValido(value: string): boolean {
    const trimmed = value.trim();
    return trimmed.length > 0 && value.length <= VALUE_MAX;
  }
}
