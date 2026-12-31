/**
 * Pure, zero-DB CircuitSathi Kit Compatibility Engine (REQ-14 to REQ-20, REQ-53).
 *
 * Accepts:
 *  - board: plain Component object (componentRole === 'board')
 *  - items: Array<{ component: ComponentObj, quantity: number }>
 */
const { checkVoltage } = require('./voltageRule');
const { checkInterfaces } = require('./interfaceRule');
const { checkPins } = require('./pinRule');
const { checkI2cAddresses } = require('./i2cRule');
const { checkCurrentDraw } = require('./currentRule');

const DISCLAIMER =
  'Compatibility results are automated guidance only. Always verify official manufacturer datasheets, pinouts, polarity, and power ratings before powering any circuit (REQ-53).';

const STATUS_RANK = {
  compatible: 0,
  unverified: 1,
  warning: 2,
  incompatible: 3,
};

function normalizeItems(items = []) {
  return items
    .filter((entry) => entry && entry.component && Number(entry.quantity || 1) > 0)
    .map((entry) => ({
      component: entry.component,
      quantity: Math.floor(Number(entry.quantity || 1)),
    }));
}

function evaluateKitCompatibility(board, rawItems = []) {
  if (!board) {
    return {
      overallStatus: 'incompatible',
      checks: [],
      issues: [
        {
          rule: 'board',
          severity: 'incompatible',
          componentName: 'Kit',
          message: 'Please select a main microcontroller board before running compatibility checks.',
        },
      ],
      suggestions: ['Select a board such as Arduino Uno R3, ESP32 DevKit V1, or Raspberry Pi Pico.'],
      metrics: {
        pins: null,
        current: null,
        i2c: null,
      },
      disclaimer: DISCLAIMER,
    };
  }

  const items = normalizeItems(rawItems);
  const checks = [
    checkVoltage(board, items),
    checkInterfaces(board, items),
    checkPins(board, items),
    checkI2cAddresses(board, items),
    checkCurrentDraw(board, items),
  ];

  let overallStatus = 'compatible';
  for (const c of checks) {
    if (STATUS_RANK[c.status] > STATUS_RANK[overallStatus]) {
      overallStatus = c.status;
    }
  }

  const issues = checks.flatMap((c) => c.issues || []);
  const suggestions = [...new Set(checks.flatMap((c) => c.suggestions || []))];

  const pinCheck = checks.find((c) => c.rule === 'pins');
  const currentCheck = checks.find((c) => c.rule === 'current');
  const i2cCheck = checks.find((c) => c.rule === 'i2c');

  return {
    overallStatus,
    checks: checks.map(({ rule, status, message, issues: ruleIssues }) => ({
      rule,
      status,
      message,
      issueCount: (ruleIssues || []).length,
    })),
    issues,
    suggestions,
    metrics: {
      pins: pinCheck?.metrics || null,
      current: currentCheck?.metrics || null,
      i2c: i2cCheck?.metrics || null,
    },
    disclaimer: DISCLAIMER,
  };
}

module.exports = {
  evaluateKitCompatibility,
  DISCLAIMER,
  checkVoltage,
  checkInterfaces,
  checkPins,
  checkI2cAddresses,
  checkCurrentDraw,
};
