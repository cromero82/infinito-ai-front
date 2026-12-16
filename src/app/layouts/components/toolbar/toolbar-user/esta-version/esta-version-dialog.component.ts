import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { APP_NAME, APP_VERSION } from '../../../../../version';

@Component({
  selector: 'vex-esta-version-dialog',
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './esta-version-dialog.component.html',
  styleUrl: './esta-version-dialog.component.scss'
})
export class EstaVersionDialogComponent {
  readonly nombre = APP_NAME;
  readonly version = APP_VERSION;
}
