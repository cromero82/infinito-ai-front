import {
  Component,
  ElementRef,
  HostListener,
  Inject,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { ConfigurationService } from '../../../../../auth/service/configuration.service';
import {
  BaseInicialPendienteDto,
  CorteVentaService
} from '../../../ventas/service/corte-venta.service';

export interface BaseInicialDialogData {
  pendiente: BaseInicialPendienteDto;
}

export interface BaseInicialDialogResult {
  confirmada: boolean;
}

@Component({
  selector: 'vex-base-inicial-dialog',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './base-inicial-dialog.component.html',
  styleUrl: './base-inicial-dialog.component.scss'
})
export class BaseInicialDialogComponent implements OnInit, OnDestroy {
  @ViewChild('valorInput', { read: ElementRef })
  valorInput?: ElementRef<HTMLInputElement>;

  form: FormGroup;
  guardando = false;
  private readonly destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<
      BaseInicialDialogComponent,
      BaseInicialDialogResult
    >,
    @Inject(MAT_DIALOG_DATA) public data: BaseInicialDialogData,
    private corteVentaService: CorteVentaService,
    private configurationService: ConfigurationService,
    private snackBar: MatSnackBar
  ) {
    this.form = this.fb.group({
      valor: [null, [Validators.required, Validators.min(0.01)]],
      fecha: [new Date(), Validators.required],
      observacion: ['']
    });
  }

  ngOnInit(): void {
    this.configurationService
      .obtenerBaseEfectivoSugerida()
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ valor, encontrada }) => {
        const ctrl = this.form.get('valor');
        if (!ctrl || ctrl.dirty || !encontrada || valor < 0.01) {
          return;
        }
        ctrl.setValue(valor);
        setTimeout(() => this.seleccionarSiActivo());
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get puedeRegistrar(): boolean {
    return !this.guardando && (this.form.get('valor')?.valid ?? false);
  }

  @HostListener('document:keydown.enter', ['$event'])
  onEnter(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.confirmar();
  }

  seleccionarValor(event: FocusEvent): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    setTimeout(() => input.select());
  }

  private seleccionarSiActivo(): void {
    const input = this.valorInput?.nativeElement;
    if (input && document.activeElement === input) {
      input.select();
    }
  }

  cancelar(): void {
    this.dialogRef.close({ confirmada: false });
  }

  confirmar(): void {
    if (this.guardando) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const fecha = this.toIsoDate(this.form.value.fecha);
    const valor = Number(this.form.value.valor);
    const observacion = this.form.value.observacion?.trim() || undefined;

    this.guardando = true;
    this.corteVentaService
      .confirmarBaseInicial({ valor, fecha, observacion })
      .pipe(finalize(() => (this.guardando = false)))
      .subscribe({
        next: () => this.dialogRef.close({ confirmada: true }),
        error: (err) => {
          const msg =
            err?.error?.errores?.[0]?.descripcionError ||
            err?.error?.message ||
            'No se pudo registrar la entrada inicial.';
          this.snackBar.open(msg, 'Cerrar', { duration: 7000 });
        }
      });
  }

  private toIsoDate(value: Date | string): string {
    const d = value instanceof Date ? value : new Date(value);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
