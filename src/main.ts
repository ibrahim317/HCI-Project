import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import './styles.css';

bootstrapApplication(AppComponent, appConfig).catch((error: unknown) =>
  console.error(error),
);
