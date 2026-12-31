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
      ? 'progress-error'
      : max && used >= max * 0.8
        ? 'progress-warning'
        : 'progress-success';
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span>
          {used}
          {max != null ? ` / ${max}` : ''}
          {unit}
        </span>
      </div>
      {max != null && max > 0 && (
        <progress className={`progress ${barCls} w-full h-2`} value={pct} max="100" />
      )}
    </div>
  );
}

export default function CompatibilityReport({ report }) {
  if (!report) return null;

  const pins = report.metrics?.pins;
  const current = report.metrics?.current;
  const i2c = report.metrics?.i2c;

  return (
    <div className="space-y-4">
      <div className="card bg-base-100 border border-base-300 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-base-200">
          <h3 className="font-bold text-base">Compatibility Check</h3>
          <CompatibilityBadge status={report.overallStatus} size="lg" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
          {(report.checks || []).map((c) => {
            const meta = RULE_META[c.rule] || { label: c.rule, Icon: Cpu };
            const Icon = meta.Icon;
            return (
              <div key={c.rule} className="border border-base-200 rounded-lg p-2.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <Icon className="w-4 h-4 text-primary shrink-0" />
                    <span>{meta.label}</span>
                  </div>
                  <p className="text-xs text-base-content/70 mt-0.5">{c.message}</p>
                </div>
                <CompatibilityBadge status={c.status} size="sm" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Pin & Current Meters */}
      {(pins || current) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pins && (
            <div className="card bg-base-100 border border-base-300 p-4 space-y-2.5">
              <h4 className="font-semibold text-sm">Pin Budget (Shared I2C/SPI)</h4>
              <Meter label="Digital Pins (incl. SPI CS)" used={pins.used.digital} max={pins.available.digital} />
              <Meter label="Analog Pins" used={pins.used.analog} max={pins.available.analog} />
              <Meter label="PWM Pins" used={pins.used.pwm} max={pins.available.pwm} />
              <Meter label="UART Ports" used={pins.used.uartPorts} max={pins.available.uartPorts} />
              <div className="text-xs text-base-content/65 pt-1">
                I2C bus: {pins.used.i2cBuses}/{pins.available.i2cBuses} · SPI bus: {pins.used.spiBuses}/{pins.available.spiBuses} (CS pins reserved: {pins.used.spiCsPins})
              </div>
            </div>
          )}

          {current && (
            <div className="card bg-base-100 border border-base-300 p-4 space-y-2.5">
              <h4 className="font-semibold text-sm">Per-Rail Current Draw</h4>
              <Meter label="5V Rail" used={current.rail5v.drawMa} max={current.rail5v.maxMa} unit=" mA" />
              <Meter label="3.3V Rail" used={current.rail3v3.drawMa} max={current.rail3v3.maxMa} unit=" mA" />
              {current.externalDrawMa > 0 && (
                <p className="text-xs text-base-content/70 pt-1">
                  External supply estimate: <strong>{current.externalDrawMa} mA</strong> (separate power rail + common GND)
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* I2C address assignment table */}
      {i2c?.addressMap?.length > 0 && (
        <div className="card bg-base-100 border border-base-300 p-4">
          <h4 className="font-semibold text-sm mb-2">I2C Address Plan</h4>
          <div className="overflow-x-auto">
            <table className="table table-xs">
              <thead>
                <tr>
                  <th>Device</th>
                  <th>Default</th>
                  <th>Assigned</th>
                  <th>Options</th>
                </tr>
              </thead>
              <tbody>
                {i2c.addressMap.map((row) => (
                  <tr key={row.device}>
                    <td>{row.device}</td>
                    <td className="font-mono">{row.defaultAddress}</td>
                    <td className="font-mono font-semibold">
                      {row.assignedAddress || <span className="text-error">CONFLICT</span>}
                    </td>
                    <td className="font-mono text-base-content/70">{row.availableAddresses.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed issues */}
      {report.issues?.length > 0 && (
        <div className="card bg-base-100 border border-base-300 p-4 space-y-2">
          <h4 className="font-semibold text-sm">Findings ({report.issues.length})</h4>
          <ul className="space-y-1.5">
            {report.issues.map((issue, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs">
                <CompatibilityBadge status={issue.severity} size="sm" />
                <span className="pt-0.5">{issue.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Suggestions */}
      {report.suggestions?.length > 0 && (
        <div className="alert alert-info text-xs items-start">
          <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Recommended Fixes &amp; Notes</p>
            <ul className="list-disc ml-4 space-y-0.5">
              {report.suggestions.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <SafetyDisclaimer compact />
    </div>
  );
}
