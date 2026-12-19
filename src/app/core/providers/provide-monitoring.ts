import { Provider, Type } from '@angular/core';

import { MONITORING_PROVIDER, MonitoringProvider } from './monitoring-provider';
import { SimulatedMonitoringProvider } from './simulated-monitoring-provider';

/** Registers the monitoring source. Swap the class to change the source; the UI is unaffected. */
export function provideMonitoring(
  provider: Type<MonitoringProvider> = SimulatedMonitoringProvider,
): Provider[] {
  return [provider, { provide: MONITORING_PROVIDER, useExisting: provider }];
}
