import { Component } from '@angular/core';
import { PartyRegisterComponent } from './party-register.component';

@Component({
  selector: 'ofa-suppliers-page',
  standalone: true,
  imports: [PartyRegisterComponent],
  template: `<ofa-party-register kind="supplier"></ofa-party-register>`
})
export class SuppliersPageComponent {}
