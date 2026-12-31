/**
 * Interface compatibility rule (REQ-16).
 * Verifies the board supports each required interface: digital, analog, pwm, i2c, spi, uart.
 */
function boardSupportsInterface(boardSpecs, iface) {
  switch (iface) {
    case 'digital':
      return (boardSpecs.digitalPins || 0) > 0;
    case 'analog':
      return (boardSpecs.analogPins || 0) > 0;
    case 'pwm':
      return (boardSpecs.pwmPins || 0) > 0;
    case 'i2c':
      return (boardSpecs.i2cBuses || 0) > 0;
    case 'spi':
      return (boardSpecs.spiBuses || 0) > 0;
    case 'uart':
      return (boardSpecs.uartPorts || 0) > 0;
    case 'passive':
      return true;
    default:
      return false;
  }
}

function checkInterfaces(board, items) {
  const boardSpecs = board?.boardSpecs;
  if (!boardSpecs) {
    return {
      rule: 'interfaces',
      status: 'unverified',
      message: `Board "${board?.name || 'Unknown'}" is missing boardSpecs interface definitions.`,
      issues: [
        {
          rule: 'interfaces',
          severity: 'unverified',
          componentName: board?.name || 'Board',
          message: 'Cannot verify interface support because boardSpecs is missing.',
        },
      ],
      suggestions: [],
    };
  }

  const issues = [];
  const suggestions = [];
  let hasIncompatible = false;
  let hasUnverified = false;

  for (const { component } of items) {
    if (!component || component.specs?.isPassiveAccessory) continue;
    const interfaces = component.specs?.interfaces;

    if (!Array.isArray(interfaces) || interfaces.length === 0) {
      hasUnverified = true;
      issues.push({
        rule: 'interfaces',
        severity: 'unverified',
        componentId: component._id || component.id || component.slug,
        componentName: component.name,
        message: `"${component.name}" has no declared communication interfaces — verify datasheet.`,
      });
      continue;
    }

    for (const iface of interfaces) {
      if (!boardSupportsInterface(boardSpecs, iface)) {
        hasIncompatible = true;
        issues.push({
          rule: 'interfaces',
          severity: 'incompatible',
          componentId: component._id || component.id || component.slug,
          componentName: component.name,
          message: `"${component.name}" requires ${iface.toUpperCase()}, which "${board.name}" does not provide.`,
        });
      }
    }
  }

  if (hasIncompatible) {
    suggestions.push('Select a board supporting the missing interface(s) or use an external adapter/expander module.');
  }

  let status = 'compatible';
  let message = 'The selected board supports all required component interfaces.';
  if (hasIncompatible) {
    status = 'incompatible';
    message = 'One or more components require an interface not supported by the selected board.';
  } else if (hasUnverified) {
    status = 'unverified';
    message = 'Some components are missing interface metadata.';
  }

  return { rule: 'interfaces', status, message, issues, suggestions };
}

module.exports = { checkInterfaces };
