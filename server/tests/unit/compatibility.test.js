const { evaluateKitCompatibility, DISCLAIMER } = require('../../src/modules/compatibility');
const { COMPONENTS_DATA } = require('../../src/seeds/componentsData');

const bySlug = (slug) => COMPONENTS_DATA.find((c) => c.slug === slug);

describe('Compatibility Engine (unit, zero-DB)', () => {
  test('Arduino Uno R3 + DHT22 + OLED + Breadboard is compatible and includes REQ-53 disclaimer', () => {
    const uno = bySlug('arduino-uno-r3');
    const result = evaluateKitCompatibility(uno, [
      { component: bySlug('dht22-am2302'), quantity: 1 },
      { component: bySlug('ssd1306-oled-i2c'), quantity: 1 },
      { component: bySlug('mb102-breadboard-830'), quantity: 1 },
      { component: bySlug('dupont-jumper-wires-40pcs'), quantity: 1 },
    ]);

    expect(result.overallStatus).toBe('warning'); // 3.3V sensor tolerated on 5V Uno
    expect(result.checks.find((c) => c.rule === 'interfaces').status).toBe('compatible');
    expect(result.checks.find((c) => c.rule === 'pins').status).toBe('compatible');
    expect(result.checks.find((c) => c.rule === 'i2c').status).toBe('compatible');
    expect(result.disclaimer).toBe(DISCLAIMER);
  });

  test('Flags 5V HC-SR04 on 3.3V ESP32 DevKit V1 as incompatible and suggests level shifter (REQ-15)', () => {
    const esp32 = bySlug('esp32-devkit-v1');
    const result = evaluateKitCompatibility(esp32, [
      { component: bySlug('hc-sr04-ultrasonic'), quantity: 1 },
    ]);

    expect(result.overallStatus).toBe('incompatible');
    expect(result.checks.find((c) => c.rule === 'voltage').status).toBe('incompatible');
    expect(result.suggestions.some((s) => /level shifter/i.test(s))).toBe(true);
  });

  test('Flags missing analog pin capacity on NodeMCU ESP8266 when adding 2 analog sensors (REQ-17)', () => {
    const nodemcu = bySlug('nodemcu-esp8266');
    const result = evaluateKitCompatibility(nodemcu, [
      { component: bySlug('soil-moisture-sensor'), quantity: 2 },
    ]);

    expect(result.overallStatus).toBe('incompatible');
    const pinCheck = result.checks.find((c) => c.rule === 'pins');
    expect(pinCheck.status).toBe('incompatible');
    expect(result.issues.some((i) => /analog/i.test(i.message))).toBe(true);
  });

  test('Allows shared I2C and SPI buses while reserving 1 CS digital pin per SPI device (REQ-17)', () => {
    const uno = bySlug('arduino-uno-r3');
    const result = evaluateKitCompatibility(uno, [
      { component: bySlug('ssd1306-oled-i2c'), quantity: 1 },
      { component: bySlug('lcd-16x2-i2c'), quantity: 1 },
      { component: bySlug('rc522-rfid-spi'), quantity: 2 },
    ]);

    expect(result.metrics.pins.used.i2cBuses).toBe(1);
    expect(result.metrics.pins.used.spiBuses).toBe(1);
    expect(result.metrics.pins.used.spiCsPins).toBe(2);
    // Each RC522 declares 1 digital + 1 dedicated CS = 2 digital per unit -> 4 total
    expect(result.metrics.pins.used.digital).toBe(4);
  });

  test('Distinguishes resolvable I2C address collision (warning) from exhausted pool (incompatible) (REQ-18)', () => {
    const esp32 = bySlug('esp32-devkit-v1');
    const twoBme = evaluateKitCompatibility(esp32, [
      { component: bySlug('bmp280-pressure'), quantity: 2 },
    ]);
    expect(twoBme.checks.find((c) => c.rule === 'i2c').status).toBe('warning');

    const threeBme = evaluateKitCompatibility(esp32, [
      { component: bySlug('bmp280-pressure'), quantity: 3 },
    ]);
    expect(threeBme.checks.find((c) => c.rule === 'i2c').status).toBe('incompatible');
    expect(threeBme.suggestions.some((s) => /multiplexer/i.test(s))).toBe(true);
  });

  test('Checks 5V and 3.3V current limits separately (REQ-19)', () => {
    const uno = bySlug('arduino-uno-r3'); // 3.3V max = 50mA, 5V max = 450mA
    const over3v3 = evaluateKitCompatibility(uno, [
      { component: bySlug('ssd1306-oled-i2c'), quantity: 3 }, // 60mA on 3.3V rail
    ]);
    expect(over3v3.issues.some((i) => /3\.3V rail current draw/i.test(i.message))).toBe(true);

    const over5v = evaluateKitCompatibility(uno, [
      { component: bySlug('sg90-micro-servo'), quantity: 2 }, // 500mA on 5V rail
    ]);
    expect(over5v.issues.some((i) => /5V rail current draw/i.test(i.message))).toBe(true);
  });

  test('Reports unverified when non-passive component is missing required attributes (REQ-20)', () => {
    const uno = bySlug('arduino-uno-r3');
    const mysterySensor = {
      name: 'Mystery Unlabeled Sensor',
      slug: 'mystery',
      specs: {
        logicVoltage: null,
        interfaces: [],
        currentDrawMa: null,
      },
    };
    const result = evaluateKitCompatibility(uno, [{ component: mysterySensor, quantity: 1 }]);
    expect(result.overallStatus).toBe('unverified');
    expect(result.issues.some((i) => i.severity === 'unverified')).toBe(true);
  });

  test('Evaluates a 20-item kit in well under 2 seconds (REQ-51)', () => {
    const esp32 = bySlug('esp32-devkit-v1');
    const parts = COMPONENTS_DATA.filter((c) => c.componentRole === 'part').slice(0, 20);
    const start = Date.now();
    const result = evaluateKitCompatibility(
      esp32,
      parts.map((component) => ({ component, quantity: 1 }))
    );
    const elapsedMs = Date.now() - start;
    expect(elapsedMs).toBeLessThan(2000);
    expect(result.checks).toHaveLength(5);
  });
});
