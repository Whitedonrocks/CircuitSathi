/**
 * Voltage compatibility rule (REQ-15).
 * Checks each part's logic voltage against the selected board's logic voltage
 * (respecting tolerance) and recommends a bidirectional logic level shifter
 * or voltage regulator when needed.
 */
function checkVoltage(board, items) {
  const issues = [];
  const suggestions = [];
  const boardLogic = board?.specs?.logicVoltage;

  if (boardLogic == null) {
    return {
      rule: 'voltage',
      status: 'unverified',
      message: `Board "${board?.name || 'Unknown'}" is missing logicVoltage specification.`,
      issues: [
        {
          rule: 'voltage',
          severity: 'unverified',
          componentName: board?.name || 'Board',
          message: `Cannot verify logic voltage compatibility because "${board?.name}" has no logicVoltage defined.`,
        },
      ],
      suggestions: [],
    };
  }

  let hasIncompatible = false;
  let hasWarning = false;
  let hasUnverified = false;
  let needsLevelShifter = false;
  let needsRegulator = false;

  for (const { component, quantity } of items) {
    if (!component || component.specs?.isPassiveAccessory) continue;
    const specs = component.specs || {};

    if (specs.logicVoltage == null) {
      hasUnverified = true;
      issues.push({
        rule: 'voltage',
        severity: 'unverified',
        componentId: component._id || component.id || component.slug,
        componentName: component.name,
        message: `"${component.name}" is missing logicVoltage — verify its datasheet before connecting.`,
      });
      continue;
    }

    const partLogic = specs.logicVoltage;
    const tolerantMax = specs.logicVoltageTolerantMax ?? partLogic;
    const boardTolerantMax = board.specs?.logicVoltageTolerantMax ?? boardLogic;

    // Case 1: Part logic > board logic (e.g., 5V sensor output to 3.3V-only board pin)
    if (partLogic > boardLogic && partLogic > boardTolerantMax) {
      hasIncompatible = true;
      needsLevelShifter = true;
      issues.push({
        rule: 'voltage',
        severity: 'incompatible',
        componentId: component._id || component.id || component.slug,
        componentName: component.name,
        message: `Voltage mismatch: "${component.name}" uses ${partLogic}V logic, which can damage ${boardLogic}V-only pins on "${board.name}".`,
      });
      if (specs.supplyVoltageMin != null && specs.supplyVoltageMin > boardLogic) {
        needsRegulator = true;
      }
    }
    // Case 2: Board logic > part logic (e.g., 5V board driving 3.3V part without 5V tolerance)
    else if (boardLogic > partLogic && boardLogic > tolerantMax) {
      hasIncompatible = true;
      needsLevelShifter = true;
      issues.push({
        rule: 'voltage',
        severity: 'incompatible',
        componentId: component._id || component.id || component.slug,
        componentName: component.name,
        message: `Voltage mismatch: "${board.name}" outputs ${boardLogic}V logic, exceeding "${component.name}" max logic tolerance (${tolerantMax}V).`,
      });
    }
    // Case 3: Logic differs but tolerated (e.g., 3.3V sensor driving 5V Uno input - may have marginal HIGH threshold)
    else if (partLogic !== boardLogic) {
      hasWarning = true;
      issues.push({
        rule: 'voltage',
        severity: 'warning',
        componentId: component._id || component.id || component.slug,
        componentName: component.name,
        message: `"${component.name}" (×${quantity}) uses ${partLogic}V logic with a ${boardLogic}V board. Tolerated, but a logic level shifter is recommended for reliable bidirectional signals.`,
      });
    }

    // Check supply rail support
    if (
      specs.supplyVoltageMin != null &&
      Array.isArray(board.boardSpecs?.supportedVoltages) &&
      board.boardSpecs.supportedVoltages.length > 0 &&
      specs.supplyRail !== 'external'
    ) {
      const supported = board.boardSpecs.supportedVoltages;
      const canSupply = supported.some(
        (v) => v >= specs.supplyVoltageMin && (specs.supplyVoltageMax == null || v <= specs.supplyVoltageMax)
      );
      if (!canSupply) {
        hasWarning = true;
        needsRegulator = true;
        issues.push({
          rule: 'voltage',
          severity: 'warning',
          componentId: component._id || component.id || component.slug,
          componentName: component.name,
          message: `"${component.name}" requires ${specs.supplyVoltageMin}V–${specs.supplyVoltageMax ?? specs.supplyVoltageMin}V supply, which "${board.name}" rails (${supported.join('V, ')}V) do not provide directly.`,
        });
      }
    }
  }

  if (needsLevelShifter) {
    suggestions.push('Add a 4-Channel Bidirectional Logic Level Shifter (3.3V ↔ 5V) between the board and mismatched signal lines.');
  }
  if (needsRegulator) {
    suggestions.push('Use an external regulated power supply or buck/boost voltage regulator (with common GND) for the part power rail.');
  }

  let status = 'compatible';
  let message = 'All checked logic voltages match the selected board.';
  if (hasIncompatible) {
    status = 'incompatible';
    message = 'One or more components have an unsafe logic voltage mismatch with the selected board.';
  } else if (hasUnverified) {
    status = hasWarning ? 'warning' : 'unverified';
    message = 'Voltage check completed with missing attributes on one or more components.';
  } else if (hasWarning) {
    status = 'warning';
    message = 'Voltage levels are tolerated with minor precautions.';
  }

  return { rule: 'voltage', status, message, issues, suggestions };
}

module.exports = { checkVoltage };
