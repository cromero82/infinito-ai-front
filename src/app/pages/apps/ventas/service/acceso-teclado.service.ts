import { Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { take } from 'rxjs/operators';
import { ConfigurationService } from '../../../../auth/service/configuration.service';
import {
  AtajoTeclado,
  FUNCIONALIDAD_TICKETS,
  KEY_TECLAS_ACCESO_RAPIDO,
  atajosDeFuncionalidad,
  botonAccesoHabilitado,
  coincideAtajo,
  focoBloqueaAtajo
} from './acceso-teclado';

@Injectable({
  providedIn: 'root'
})
export class AccesoTecladoService {
  private listening = false;
  private atajos: AtajoTeclado[] = [];
  private readonly onKey = (event: KeyboardEvent) => this.handle(event);

  constructor(
    private configuration: ConfigurationService,
    private dialog: MatDialog
  ) {}

  activarTickets(): void {
    if (this.listening) {
      return;
    }
    this.listening = true;
    window.addEventListener('keydown', this.onKey, true);
    this.configuration
      .obtenerValorPorKey(KEY_TECLAS_ACCESO_RAPIDO)
      .pipe(take(1))
      .subscribe({
        next: (raw) => {
          if (!this.listening) {
            return;
          }
          this.atajos = atajosDeFuncionalidad(raw, FUNCIONALIDAD_TICKETS);
        },
        error: () => {
          this.atajos = [];
        }
      });
  }

  detener(): void {
    if (!this.listening) {
      return;
    }
    this.listening = false;
    window.removeEventListener('keydown', this.onKey, true);
    this.atajos = [];
  }

  private handle(event: KeyboardEvent): void {
    if (!this.listening || this.atajos.length === 0 || event.repeat) {
      return;
    }
    if (focoBloqueaAtajo(event) || this.dialog.openDialogs.length > 0) {
      return;
    }
    const atajo = this.atajos.find((item) => coincideAtajo(event, item));
    if (!atajo) {
      return;
    }
    const boton = botonAccesoHabilitado(atajo.id);
    if (!boton) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    boton.click();
  }
}
