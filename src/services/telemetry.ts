/**
 * Telemetry Service — 遥测服务
 *
 * UnioLLM 默认不收集任何用户数据。
 * 此服务为预留的空实现，仅在用户明确启用遥测开关后才会初始化。
 *
 * Current state: no-op (privacy-first, opt-in only)
 */

let enabled = false;

export function initTelemetry(_enable: boolean): void {
  // Telemetry is disabled by default.
  // If enabled in the future, this would initialize anonymous usage reporting.
  enabled = _enable;
  if (enabled) {
    // Placeholder: future telemetry initialization
    console.info('[Telemetry] opt-in enabled');
  }
}

export function trackEvent(_category: string, _action: string, _label?: string): void {
  if (!enabled) return;
  // Placeholder: event tracking implementation
}

export function trackError(_error: Error, _context?: Record<string, unknown>): void {
  if (!enabled) return;
  // Placeholder: error tracking implementation
}

export function isTelemetryEnabled(): boolean {
  return enabled;
}
