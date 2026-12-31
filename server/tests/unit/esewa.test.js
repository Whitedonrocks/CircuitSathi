const crypto = require('crypto');
const esewa = require('../../src/services/paymentGateways/esewaGateway');
const khalti = require('../../src/services/paymentGateways/khaltiGateway');

describe('Payment Gateway Helpers (unit)', () => {
  test('eSewa HMAC-SHA256 signature matches exact formula', () => {
    const totalAmount = '100';
    const transactionUuid = 'ab14a8f2b02c3';
    const productCode = 'EPAYTEST';
    const secret = '8gBm/:&EnhH.1/q';

    const expected = crypto
      .createHmac('sha256', secret)
      .update(`total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${productCode}`)
      .digest('base64');

    const actual = esewa.signEsewaPayload({ totalAmount, transactionUuid, productCode }, secret);
    expect(actual).toBe(expected);
  });

  test('eSewa callback signature verifier rejects tampered payloads', () => {
    const secret = '8gBm/:&EnhH.1/q';
    const payload = {
      transaction_code: '000AWEO',
      status: 'COMPLETE',
      total_amount: '1000',
      transaction_uuid: 'CS-TEST-001',
      product_code: 'EPAYTEST',
      signed_field_names: 'total_amount,transaction_uuid,product_code',
    };
    payload.signature = esewa.signEsewaPayload(
      {
        totalAmount: payload.total_amount,
        transactionUuid: payload.transaction_uuid,
        productCode: payload.product_code,
      },
      secret
    );

    expect(esewa.verifyEsewaCallbackSignature(payload, secret)).toBe(true);
    expect(esewa.verifyEsewaCallbackSignature({ ...payload, total_amount: '1' }, secret)).toBe(false);
  });

  test('Khalti paisa conversion math is exact', () => {
    expect(khalti.rupeesToPaisa(125.5)).toBe(12550);
    expect(khalti.paisaToRupees(12550)).toBe(125.5);
  });
});
