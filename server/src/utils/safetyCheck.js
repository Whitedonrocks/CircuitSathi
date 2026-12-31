/**
 * REQ-52 deterministic safety screening for prohibited listings:
 * - Mains-voltage modules (220V/240V AC etc.)
 * - Damaged lithium batteries (LiPo/Li-ion)
 */
const PROHIBITED_PATTERNS = [
  { regex: /\b(220\s*v|230\s*v|240\s*v|ac\s*mains|mains\s*voltage|high\s*voltage\s*ac)\b/i, reason: 'Mains-voltage modules are prohibited in v1.1 (REQ-52).' },
  { regex: /\b(damaged|swollen|puffed|punctured|leaking|cracked)\s*(li-?po|lithium|li-?ion|18650|battery)\b/i, reason: 'Damaged lithium batteries are prohibited in v1.1 (REQ-52).' },
  { regex: /\b(li-?po|lithium|li-?ion|18650)\s*(damaged|swollen|puffed|punctured|leaking)\b/i, reason: 'Damaged lithium batteries are prohibited in v1.1 (REQ-52).' },
];

function checkListingSafety({ title = '', description = '', condition = '', component = null }) {
  if (String(condition).toLowerCase() === 'damaged') {
    return { allowed: false, reason: 'Damaged condition is not allowed on CircuitSathi (REQ-52).' };
  }
  if (component && component.isMainsVoltage) {
    return {
      allowed: false,
      reason: `Listing "${component.name}" is prohibited because it is flagged as a mains-voltage module (REQ-52).`,
    };
  }
  const combined = `${title} ${description}`;
  for (const rule of PROHIBITED_PATTERNS) {
    if (rule.regex.test(combined)) {
      return { allowed: false, reason: rule.reason };
    }
  }
  const warnings = [];
  if (component && component.isLithiumBattery) {
    warnings.push('Lithium battery listing: Admin will perform extra safety verification before approval.');
  }
  return { allowed: true, warnings };
}

module.exports = { checkListingSafety };
