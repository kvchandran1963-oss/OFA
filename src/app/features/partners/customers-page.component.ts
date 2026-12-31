import { Component } from '@angular/core';
import { PartyRegisterComponent } from './party-register.component';

@Component({
  selector: 'ofa-customers-page',
  standalone: true,
  imports: [PartyRegisterComponent],
  template: `<ofa-party-register kind="customer"></ofa-party-register>`
})
export class CustomersPageComponent {}
