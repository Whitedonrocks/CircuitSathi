import { Lightbulb, Zap, Cpu, Cable, Activity } from 'lucide-react';
import CompatibilityBadge from '../common/CompatibilityBadge';
import SafetyDisclaimer from '../common/SafetyDisclaimer';

const RULE_META = {
  voltage: { label: 'Logic Voltage', Icon: Zap },
  interfaces: { label: 'Interfaces', Icon: Cable },
  pins: { label: 'Pin Budget', Icon: Cpu },
  i2c: { label: 'I2C Addresses', Icon: Cable },
  current: { label: 'Current Draw (5V / 3.3V)', Icon: Activity },
};

function Meter({ label, used, max, unit = '' }) {
  const pct = max && max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const barCls =
    max && used > max
      ? 'bg-error'
      : max && used >= max * 0.8
        ? 'bg-warning'
        : 'bg-success';

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-xs gap-2">
        <span className="text-base-content/80">{label}</span>
        <span className="font-mono tabular-nums text-base-content/65">
          {used}
          {max != null ? ` / ${max}` : ''}
          {unit}
        </span>
      </div>
      {max != null && max > 0 && (
        <div className="w-full h-1.5 rounded-full bg-base-300/70 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${barCls}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default function CompatibilityReport({ report, checking = false }) {
  if (!report) return null;

  const pins = report.metrics?.pins;
  const current = report.metrics?.current;
  const i2c = report.metrics?.i2c;

  return (
    <div className="space-y-8">
      {/* Single Clean Header + Open Checklist */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-base-300">
          <div>
            <h2 className="font-display text-lg font-medium">Live Compatibility Analysis</h2>
            <p className="text-xs text-base-content/60 mt-0.5">
              Checked automatically as you adjust your board and parts.
            </p>
          </div>
          {checking ? (
            <span className="loading loading-spinner loading-sm text-primary" aria-label="Checking compatibility" />
          ) : (
            <CompatibilityBadge status={report.overallStatus} size="lg" />
          )}
        </div>

        <ul className="divide-y divide-base-300/70">
          {(report.checks || []).map((c) => {
            const meta = RULE_META[c.rule] || { label: c.rule, Icon: Cpu };
            const Icon = meta.Icon;
            return (
              <li key={c.rule} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-3 min-w-0">
                  <Icon className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-base-content">{meta.label}</div>
                    <p className="text-xs text-base-content/65 mt-0.5 leading-relaxed text-pretty">
                      {c.message}
                    </p>
                  </div>
                </div>
                <div className="pl-7 sm:pl-0 shrink-0">
                  <CompatibilityBadge status={c.status} size="sm" />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Relaxed 2-Column Capacity Meters */}
      {(pins || current) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-base-300">
          {pins && (
            <div className="space-y-3.5">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-base-content/60">
                Pin Budget · Shared I2C/SPI
              </h3>
              <div className="space-y-3">
                <Meter label="Digital Pins (incl. SPI CS)" used={pins.used.digital} max={pins.available.digital} />
                <Meter label="Analog Pins" used={pins.used.analog} max={pins.available.analog} />
                <Meter label="PWM Pins" used={pins.used.pwm} max={pins.available.pwm} />
                <Meter label="UART Ports" used={pins.used.uartPorts} max={pins.available.uartPorts} />
              </div>
              <p className="text-[11px] font-mono text-base-content/55 pt-1 tabular-nums">
                I2C bus {pins.used.i2cBuses}/{pins.available.i2cBuses} · SPI bus {pins.used.spiBuses}/{pins.available.spiBuses} ({pins.used.spiCsPins} CS reserved)
              </p>
            </div>
          )}

          {current && (
            <div className="space-y-3.5">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-base-content/60">
                Per-Rail Current Draw
              </h3>
              <div className="space-y-3">
                <Meter label="5V Rail" used={current.rail5v.drawMa} max={current.rail5v.maxMa} unit=" mA" />
                <Meter label="3.3V Rail" used={current.rail3v3.drawMa} max={current.rail3v3.maxMa} unit=" mA" />
              </div>
              {current.externalDrawMa > 0 && (
                <p className="text-xs text-base-content/65 pt-1 leading-relaxed">
                  External supply estimate:{' '}
                  <strong className="font-mono tabular-nums text-base-content">{current.externalDrawMa} mA</strong>{' '}
                  (separate rail with common GND)
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* I2C Address Plan */}
      {i2c?.addressMap?.length > 0 && (
        <div className="pt-6 border-t border-base-300 space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-base-content/60">
            I2C Address Plan
          </h3>
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Device</th>
                  <th>Default</th>
                  <th>Assigned</th>
                  <th>Available</th>
                </tr>
              </thead>
              <tbody>
                {i2c.addressMap.map((row) => (
                  <tr key={row.device}>
                    <td className="font-medium">{row.device}</td>
                    <td className="font-mono text-xs">{row.defaultAddress}</td>
                    <td className="font-mono text-xs font-semibold">
                      {row.assignedAddress || <span className="text-error">CONFLICT</span>}
                    </td>
                    <td className="font-mono text-xs text-base-content/65">{row.availableAddresses.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Findings */}
      {report.issues?.length > 0 && (
        <div className="pt-6 border-t border-base-300 space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-base-content/60">
            Findings ({report.issues.length})
          </h3>
          <ul className="space-y-2.5">
            {report.issues.map((issue, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
                <CompatibilityBadge status={issue.severity} size="sm" />
                <span className="pt-0.5 text-base-content/80">{issue.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Recommended Fixes */}
      {report.suggestions?.length > 0 && (
        <div className="pt-6 border-t border-base-300 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-base-content">
            <Lightbulb className="size-4 text-primary shrink-0" aria-hidden="true" />
            <span>Recommended Fixes &amp; Notes</span>
          </div>
          <ul className="list-disc ml-5 space-y-1 text-xs text-base-content/75 leading-relaxed">
            {report.suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      <SafetyDisclaimer compact />
    </div>
  );
}
