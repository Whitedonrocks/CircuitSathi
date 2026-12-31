/**
 * Per-rail current budget compatibility rule (REQ-19).
 * Separately sums estimated draw for the 5V rail and the 3.3V rail
 * against the board's supply limits.
 */
function checkCurrentDraw(board, items) {
  const boardSpecs = board?.boardSpecs;
  const max5v = boardSpecs?.maxCurrent5vMa ?? null;
  const max3v3 = boardSpecs?.maxCurrent3v3Ma ?? null;

  let draw5v = 0;
  let draw3v3 = 0;
  let externalDraw = 0;
  let hasUnverified = false;
  let hasWarning = false;

  const issues = [];
  const suggestions = [];

  for (const { component, quantity } of items) {
    if (!component || component.specs?.isPassiveAccessory) continue;
    const specs = component.specs || {};
    const current = specs.currentDrawMa;
    const rail = specs.supplyRail || (specs.logicVoltage === 3.3 ? '3.3v' : specs.logicVoltage === 5 ? '5v' : null);

    if (current == null) {
      hasUnverified = true;
      issues.push({
        rule: 'current',
        severity: 'unverified',
        componentId: component._id || component.id || component.slug,
        componentName: component.name,
        message: `"${component.name}" is missing currentDrawMa specification — check datasheet.`,
      });
      continue;
    }

    const total = current * quantity;
    if (rail === 'external') {
      externalDraw += total;
      suggestions.push(
        `"${component.name}" (${total} mA) should be powered from an external regulated supply sharing a common GND with "${board.name}".`
      );
    } else if (rail === '3.3v') {
      draw3v3 += total;
    } else if (rail === '5v') {
      draw5v += total;
    } else {
      hasUnverified = true;
      issues.push({
        rule: 'current',
        severity: 'unverified',
        componentName: component.name,
        message: `"${component.name}" does not specify its supply rail (5v, 3.3v, or external).`,
      });
    }
  }

  if (draw3v3 > 0) {
    if (max3v3 == null) {
      hasUnverified = true;
      issues.push({
        rule: 'current',
        severity: 'unverified',
        componentName: board?.name || 'Board',
        message: `"${board?.name}" is missing maxCurrent3v3Ma limit.`,
      });
    } else if (draw3v3 > max3v3) {
      hasWarning = true;
      issues.push({
        rule: 'current',
        severity: 'warning',
        componentName: board.name,
        message: `3.3V rail current draw (${draw3v3} mA) exceeds "${board.name}" 3.3V limit (${max3v3} mA).`,
      });
      suggestions.push('Add an external 3.3V voltage regulator (e.g., AMS1117-3.3 / LD1117V33) with common GND.');
    } else if (draw3v3 >= max3v3 * 0.8) {
      hasWarning = true;
      issues.push({
        rule: 'current',
        severity: 'warning',
        componentName: board.name,
        message: `3.3V rail draw (${draw3v3} mA) is close to "${board.name}" limit (${max3v3} mA).`,
      });
    }
  }

  if (draw5v > 0) {
    if (max5v == null) {
      hasUnverified = true;
      issues.push({
        rule: 'current',
        severity: 'unverified',
        componentName: board?.name || 'Board',
        message: `"${board?.name}" is missing maxCurrent5vMa limit.`,
      });
    } else if (draw5v > max5v) {
      hasWarning = true;
      issues.push({
        rule: 'current',
        severity: 'warning',
        componentName: board.name,
        message: `5V rail current draw (${draw5v} mA) exceeds "${board.name}" 5V limit (${max5v} mA).`,
      });
      suggestions.push('Use an external regulated 5V supply (at least 2A for servos/motors/GSM modules) with common GND.');
    } else if (draw5v >= max5v * 0.8) {
      hasWarning = true;
      issues.push({
        rule: 'current',
        severity: 'warning',
        componentName: board.name,
        message: `5V rail draw (${draw5v} mA) is close to "${board.name}" limit (${max5v} mA).`,
      });
    }
  }

  let status = 'compatible';
  let message = 'Per-rail estimated current draw is within board supply limits.';
  if (hasWarning) {
    status = 'warning';
    message = 'Estimated current draw approaches or exceeds one or more board power rail limits.';
  } else if (hasUnverified) {
    status = 'unverified';
    message = 'Current draw could not be fully verified due to missing metadata.';
  }

  return {
    rule: 'current',
    status,
    message,
    issues,
    suggestions,
    metrics: {
      rail5v: { drawMa: draw5v, maxMa: max5v },
      rail3v3: { drawMa: draw3v3, maxMa: max3v3 },
      externalDrawMa: externalDraw,
    },
  };
}

module.exports = { checkCurrentDraw };
