/**
 * I2C address collision rule (REQ-18).
 * Distinguishes between:
 *  - Collisions resolvable via alternate jumper addresses (warning + instructions)
 *  - Fixed or exhausted address pools (incompatible)
 */
function normalizeAddr(addr) {
  return String(addr || '').trim().toLowerCase();
}

function checkI2cAddresses(board, items) {
  const i2cDevices = [];
  let hasUnverified = false;
  const issues = [];
  const suggestions = [];

  for (const { component, quantity } of items) {
    if (!component || component.specs?.isPassiveAccessory) continue;
    const interfaces = component.specs?.interfaces || [];
    const usesI2c = interfaces.includes('i2c') || (component.specs?.pinsRequired?.i2c || 0) > 0;
    if (!usesI2c) continue;

    const rawAddresses = Array.isArray(component.specs?.i2cAddresses)
      ? component.specs.i2cAddresses.map(normalizeAddr).filter(Boolean)
      : [];
    const defaultAddr = normalizeAddr(component.specs?.defaultI2cAddress || rawAddresses[0]);

    if (!defaultAddr) {
      hasUnverified = true;
      issues.push({
        rule: 'i2c',
        severity: 'unverified',
        componentId: component._id || component.id || component.slug,
        componentName: component.name,
        message: `"${component.name}" uses I2C but has no declared I2C address — check its datasheet.`,
      });
      continue;
    }

    const pool = rawAddresses.length > 0 ? [...new Set(rawAddresses)] : [defaultAddr];
    for (let i = 0; i < quantity; i += 1) {
      i2cDevices.push({
        name: component.name,
        instanceLabel: quantity > 1 ? `${component.name} #${i + 1}` : component.name,
        defaultAddr,
        pool,
      });
    }
  }

  if (i2cDevices.length === 0) {
    return {
      rule: 'i2c',
      status: hasUnverified ? 'unverified' : 'compatible',
      message: hasUnverified
        ? 'I2C address check has unverified component(s).'
        : 'No I2C address conflicts detected.',
      issues,
      suggestions,
      metrics: { addressMap: [] },
    };
  }

  // Group devices by default address to detect collisions
  const defaultGroups = new Map();
  for (const dev of i2cDevices) {
    const list = defaultGroups.get(dev.defaultAddr) || [];
    list.push(dev);
    defaultGroups.set(dev.defaultAddr, list);
  }

  // Attempt greedy assignment to check if all collisions are resolvable
  const usedAddresses = new Set();
  let hasIncompatible = false;
  let hasWarning = false;

  // Sort most-constrained devices first (smallest alternate address pool)
  const sorted = [...i2cDevices].sort((a, b) => a.pool.length - b.pool.length);
  const assignments = [];

  for (const dev of sorted) {
    const freeAddr = dev.pool.find((addr) => !usedAddresses.has(addr));
    if (!freeAddr) {
      hasIncompatible = true;
      issues.push({
        rule: 'i2c',
        severity: 'incompatible',
        componentName: dev.instanceLabel,
        message: `Unresolvable I2C address collision: "${dev.instanceLabel}" has no remaining free address in [${dev.pool.join(', ')}].`,
      });
      assignments.push({
        device: dev.instanceLabel,
        defaultAddress: dev.defaultAddr,
        assignedAddress: null,
        availableAddresses: dev.pool,
        conflict: true,
      });
    } else {
      usedAddresses.add(freeAddr);
      assignments.push({
        device: dev.instanceLabel,
        defaultAddress: dev.defaultAddr,
        assignedAddress: freeAddr,
        availableAddresses: dev.pool,
        conflict: false,
      });
    }
  }

  for (const [addr, devs] of defaultGroups.entries()) {
    if (devs.length > 1) {
      const names = devs.map((d) => d.instanceLabel).join(', ');
      const allResolved = devs.every((d) =>
        assignments.some((a) => a.device === d.instanceLabel && a.assignedAddress)
      );
      if (allResolved) {
        hasWarning = true;
        issues.push({
          rule: 'i2c',
          severity: 'warning',
          componentName: names,
          message: `I2C default address collision at ${addr}: (${names}). Reconfigure solder/AD0/SDO jumper to alternate address(es).`,
        });
        suggestions.push(
          `Reassign I2C jumper on one of (${names}) so each device uses a unique address on the shared bus.`
        );
      }
    }
  }

  if (hasIncompatible) {
    suggestions.push('Add an I2C multiplexer (e.g., TCA9548A) to isolate duplicate fixed-address I2C devices.');
  }

  let status = 'compatible';
  let message = 'All I2C devices have unique addresses.';
  if (hasIncompatible) {
    status = 'incompatible';
    message = 'Unresolvable I2C address conflict detected — use an I2C multiplexer.';
  } else if (hasWarning) {
    status = 'warning';
    message = 'Default I2C address collision detected; resolvable via alternate jumper addresses.';
  } else if (hasUnverified) {
    status = 'unverified';
    message = 'One or more I2C components are missing address data.';
  }

  return {
    rule: 'i2c',
    status,
    message,
    issues,
    suggestions,
    metrics: { addressMap: assignments },
  };
}

module.exports = { checkI2cAddresses };
