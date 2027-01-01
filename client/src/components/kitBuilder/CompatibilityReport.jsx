import { useState } from 'react';
import { Lightbulb, Zap, Cpu, Cable, Activity, Copy, Check, Plus, Sparkles } from 'lucide-react';
import CompatibilityBadge from '../common/CompatibilityBadge';
import SafetyDisclaimer from '../common/SafetyDisclaimer';

const RULE_META = {
  voltage: { label: 'Logic Voltage', Icon: Zap },
  interfaces: { label: 'Interfaces', Icon: Cable },
  pins: { label: 'Pin Budget', Icon: Cpu },
  i2c: { label: 'I2C Addresses', Icon: Cable },
  current: { label: 'Current Draw (5V / 3.3V)', Icon: Activity },
};

const VERDICT_COPY = {
  compatible: {
    heading: 'System Ready',
    sub: 'Every checked electrical and pin requirement fits cleanly.',
  },
  warning: {
    heading: 'Review Warnings',
    sub: 'Works with minor precautions — check jumper or power notes below.',
  },
  incompatible: {
    heading: 'Hardware Conflict',
    sub: 'One or more mismatches can prevent operation or damage pins.',
  },
  unverified: {
    heading: 'Verification Needed',
    sub: 'Some components are missing datasheet specs — confirm before powering.',
  },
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

export default function CompatibilityReport({
  report,
  checking = false,
  totalParts = 0,
  onCopyBom,
  hasLevelShifter = false,
  onQuickAddLevelShifter,
}) {
  const [copied, setCopied] = useState(false);

  if (!report) return null;

  const handleCopyClick = () => {
    onCopyBom?.();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const pins = report.metrics?.pins;
  const current = report.metrics?.current;
  const i2c = report.metrics?.i2c;
  const verdict = VERDICT_COPY[report.overallStatus] || VERDICT_COPY.unverified;

  const needsShifterFix =
    !hasLevelShifter &&
    onQuickAddLevelShifter &&
    (report.suggestions || []).some((s) => /level shifter/i.test(s));

  const peakCurrentSummary = (() => {
    if (!current) return '—';
    const parts = [];
    if (current.rail5v?.drawMa > 0) parts.push(`${current.rail5v.drawMa}mA @5V`);
    if (current.rail3v3?.drawMa > 0) parts.push(`${current.rail3v3.drawMa}mA @3.3V`);
    return parts.length > 0 ? parts.join(' · ') : '0 mA';
  })();

  return (
    <div className="space-y-8">
      {/* Verdict Header + Actions */}
      <div className="space-y-5 pb-6 border-b border-base-300/40">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-base-content/55">
              <span className="relative flex size-2" aria-hidden="true">
                <span
                  className={`animate-led-ring absolute inline-flex h-full w-full rounded-full ${
                    report.overallStatus === 'compatible'
                      ? 'bg-success'
                      : report.overallStatus === 'warning'
                        ? 'bg-warning'
                        : report.overallStatus === 'incompatible'
                          ? 'bg-error'
                          : 'bg-info'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full size-2 ${
                    report.overallStatus === 'compatible'
                      ? 'bg-success'
                      : report.overallStatus === 'warning'
                        ? 'bg-warning'
                        : report.overallStatus === 'incompatible'
                          ? 'bg-error'
                          : 'bg-info'
                  }`}
                />
              </span>
              <span>Live Verdict</span>
            </div>
            <h2
              key={report.overallStatus}
              className="font-display text-2xl font-medium tracking-tight flex items-center gap-2 animate-page-enter"
            >
              <span>{verdict.heading}</span>
              {report.overallStatus === 'compatible' && totalParts > 0 && (
                <Sparkles className="size-5 text-success animate-spark" aria-hidden="true" />
              )}
            </h2>
            <p className="text-xs text-base-content/65">{verdict.sub}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {checking ? (
              <span className="loading loading-spinner loading-sm text-primary" aria-label="Checking compatibility" />
            ) : (
              <CompatibilityBadge status={report.overallStatus} size="lg" />
            )}
            {onCopyBom && (
              <button
                type="button"
                onClick={handleCopyClick}
                className="btn-arch !py-1.5 !px-3"
                title="Copy Bill of Materials"
              >
                {copied ? (
                  <>
                    <Check className="size-3.5 text-success animate-pop" />
                    <span className="hidden sm:inline">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span className="hidden sm:inline">Copy BOM</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* 3-Metric Telemetry Pills */}
        <div className="grid grid-cols-3 gap-3 pt-1">
          <div className="rounded-2xl bg-base-200/65 p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-base-content/55">Parts</div>
            <div className="font-mono text-sm font-medium tabular-nums mt-0.5">{totalParts}</div>
          </div>
          <div className="rounded-2xl bg-base-200/65 p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-base-content/55">Pins (D / A)</div>
            <div className="font-mono text-sm font-medium tabular-nums mt-0.5">
              {pins ? `${pins.used.digital}/${pins.available.digital} · ${pins.used.analog}/${pins.available.analog}` : '—'}
            </div>
          </div>
          <div className="rounded-2xl bg-base-200/65 p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-base-content/55">Rail Draw</div>
            <div className="font-mono text-sm font-medium tabular-nums mt-0.5 truncate">{peakCurrentSummary}</div>
          </div>
        </div>
      </div>

      {/* 5-Rule Open Diagnostics List */}
      <div>
        <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-base-content/60 mb-2">
          5-Point Diagnostics
        </h3>
        <ul className="space-y-1">
          {(report.checks || []).map((c) => {
            const meta = RULE_META[c.rule] || { label: c.rule, Icon: Cpu };
            const Icon = meta.Icon;
            return (
              <li
                key={c.rule}
                className="rounded-2xl px-3 py-3 -mx-3 hover:bg-base-200/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="size-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Icon className="size-4 text-primary" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-base-content">{meta.label}</div>
                    <p className="text-xs text-base-content/65 mt-0.5 leading-relaxed text-pretty">
                      {c.message}
                    </p>
                  </div>
                </div>
                <div className="pl-11 sm:pl-0 shrink-0">
                  <CompatibilityBadge status={c.status} size="sm" />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Relaxed 2-Column Capacity Meters */}
      {(pins || current) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
          {pins && (
            <div className="rounded-2xl bg-base-200/50 p-4 space-y-3.5">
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
            <div className="rounded-2xl bg-base-200/50 p-4 space-y-3.5">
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
        <div className="pt-2 space-y-3">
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
        <div className="pt-2 space-y-3">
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

      {/* Recommended Fixes + 1-Click Level Shifter Action */}
      {report.suggestions?.length > 0 && (
        <div className="rounded-2xl bg-base-200/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-base-content">
              <Lightbulb className="size-4 text-primary shrink-0" aria-hidden="true" />
              <span>Recommended Fixes &amp; Notes</span>
            </div>
            {needsShifterFix && (
              <button
                type="button"
                onClick={onQuickAddLevelShifter}
                className="btn-arch-solid !py-1.5 !px-3"
              >
                <Plus className="size-3.5" /> Add 4-Ch Logic Level Shifter
              </button>
            )}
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
