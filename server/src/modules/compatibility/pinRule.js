/**
 * Pin budget compatibility rule (REQ-17).
 * - I2C bus (SDA/SCL) is shared across devices (uses 1 bus).
 * - SPI bus (MOSI/MISO/SCK) is shared across devices (uses 1 bus),
 *   AND each SPI device instance requires its own dedicated CS/SS digital pin
 *   (in addition to any explicit digital pins declared on the component).
 */
function checkPins(board, items) {
  const boardSpecs = board?.boardSpecs;
  if (!boardSpecs) {
    return {
      rule: 'pins',
      status: 'unverified',
      message: `Board "${board?.name || 'Unknown'}" is missing pin capacity metadata.`,
      issues: [
        {
          rule: 'pins',
          severity: 'unverified',
          componentName: board?.name || 'Board',
          message: 'Cannot verify pin budget because boardSpecs is missing.',
        },
      ],
      suggestions: [],
      metrics: null,
    };
  }

  const used = {
    digital: 0,
    analog: 0,
    pwm: 0,
    i2cBuses: 0,
    spiBuses: 0,
    spiCsPins: 0,
    uartPorts: 0,
  };

  let hasUnverified = false;
  const issues = [];
  const suggestions = [];

  for (const { component, quantity } of items) {
    if (!component || component.specs?.isPassiveAccessory) continue;
    const pins = component.specs?.pinsRequired;
    const interfaces = component.specs?.interfaces || [];

    if (!pins) {
      hasUnverified = true;
      issues.push({
        rule: 'pins',
        severity: 'unverified',
        componentId: component._id || component.id || component.slug,
        componentName: component.name,
        message: `"${component.name}" is missing pinsRequired specification.`,
      });
      continue;
    }

    used.digital += (pins.digital || 0) * quantity;
    used.analog += (pins.analog || 0) * quantity;
    used.pwm += (pins.pwm || 0) * quantity;
    used.uartPorts += (pins.uart || 0) * quantity;

    if ((pins.i2c || 0) > 0 || interfaces.includes('i2c')) {
      used.i2cBuses = 1; // Shared bus
    }
    if ((pins.spi || 0) > 0 || interfaces.includes('spi')) {
      used.spiBuses = 1; // Shared MOSI/MISO/SCK bus
      // Each SPI device needs its own dedicated CS/SS digital pin
      used.spiCsPins += quantity;
      used.digital += quantity;
    }
  }

  const available = {
    digital: boardSpecs.digitalPins || 0,
    analog: boardSpecs.analogPins || 0,
    pwm: boardSpecs.pwmPins || 0,
    i2cBuses: boardSpecs.i2cBuses || 0,
    spiBuses: boardSpecs.spiBuses || 0,
    uartPorts: boardSpecs.uartPorts || 0,
  };

  let hasIncompatible = false;
  let hasWarning = false;

  const comparisons = [
    { key: 'digital', label: 'digital pins (incl. SPI CS)' },
    { key: 'analog', label: 'analog pins' },
    { key: 'pwm', label: 'PWM pins' },
    { key: 'i2cBuses', label: 'I2C bus' },
    { key: 'spiBuses', label: 'SPI bus' },
    { key: 'uartPorts', label: 'UART ports' },
  ];

  for (const { key, label } of comparisons) {
    if (used[key] > available[key]) {
      hasIncompatible = true;
      issues.push({
        rule: 'pins',
        severity: 'incompatible',
        componentName: board.name,
        message: `Pin budget exceeded: kit needs ${used[key]} ${label}, but "${board.name}" only provides ${available[key]}.`,
      });
    } else if (available[key] > 0 && used[key] === available[key] && key !== 'i2cBuses' && key !== 'spiBuses') {
      hasWarning = true;
      issues.push({
        rule: 'pins',
        severity: 'warning',
        componentName: board.name,
        message: `All ${available[key]} ${label} on "${board.name}" are allocated, leaving no spare pins for expansion.`,
      });
    }
  }

  if (used.spiCsPins > 0) {
    suggestions.push(
      `SPI bus lines (MOSI/MISO/SCK) are shared; ${used.spiCsPins} dedicated digital pin(s) are reserved as per-device CS/SS lines.`
    );
  }
  if (used.i2cBuses > 0) {
    suggestions.push('I2C lines (SDA/SCL) are shared across all I2C devices on the bus.');
  }
  if (hasIncompatible) {
    suggestions.push('Switch to a board with higher pin capacity (e.g., ESP32 DevKit V1) or add an I/O expander (e.g., MCP23017).');
  }

  let status = 'compatible';
  let message = 'Pin budget fits within the board capacity (shared I2C/SPI buses accounted for).';
  if (hasIncompatible) {
    status = 'incompatible';
    message = 'Total required pins exceed what the selected board provides.';
  } else if (hasUnverified) {
    status = hasWarning ? 'warning' : 'unverified';
    message = 'Some components are missing pin requirement data.';
  } else if (hasWarning) {
    status = 'warning';
    message = 'Pin budget fits, though one or more pin types are at 100% utilization.';
  }

  return {
    rule: 'pins',
    status,
    message,
    issues,
    suggestions,
    metrics: { used, available },
  };
}

module.exports = { checkPins };
