const env = require('../../config/env');
const { generateHmacSha256Base64, safeEqualString } = require('../../utils/crypto');
const ApiError = require('../../utils/ApiError');

function formatAmount(amount) {
  const num = Number(amount);
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

/**
 * Generates eSewa ePay v2 HMAC-SHA256 Base64 signature.
 * Signed format: total_amount=<TOTAL>,transaction_uuid=<UUID>,product_code=<CODE>
 */
function signEsewaPayload({ totalAmount, transactionUuid, productCode = env.esewa.productCode }, secretKey = env.esewa.secretKey) {
  const message = `total_amount=${formatAmount(totalAmount)},transaction_uuid=${transactionUuid},product_code=${productCode}`;
  return generateHmacSha256Base64(message, secretKey);
}

/**
 * Generic verifier for eSewa callback signed_field_names.
 */
function verifyEsewaCallbackSignature(decodedPayload, secretKey = env.esewa.secretKey) {
  if (!decodedPayload || !decodedPayload.signature || !decodedPayload.signed_field_names) {
    return false;
  }
  const fields = String(decodedPayload.signed_field_names)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const message = fields.map((f) => `${f}=${decodedPayload[f] ?? ''}`).join(',');
  const expected = generateHmacSha256Base64(message, secretKey);
  return safeEqualString(expected, String(decodedPayload.signature));
}

function decodeEsewaBase64Data(base64Data) {
  try {
    const json = Buffer.from(String(base64Data), 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    throw new ApiError(400, 'Invalid eSewa callback payload encoding.');
  }
}

async function initiate({ amount, transactionUuid, successUrl, failureUrl }) {
  const totalAmount = formatAmount(amount);
  const productCode = env.esewa.productCode;
  const signature = signEsewaPayload({ totalAmount, transactionUuid, productCode });

  return {
    gateway: 'esewa',
    transactionUuid,
    formUrl: env.esewa.formUrl,
    method: 'POST',
    fields: {
      amount: totalAmount,
      tax_amount: '0',
      total_amount: totalAmount,
      transaction_uuid: transactionUuid,
      product_code: productCode,
      product_service_charge: '0',
      product_delivery_charge: '0',
      success_url: successUrl,
      failure_url: failureUrl,
      signed_field_names: 'total_amount,transaction_uuid,product_code',
      signature,
    },
  };
}

/**
 * Verifies eSewa status via server-side lookup API.
 */
async function checkTransactionStatus({ transactionUuid, totalAmount }) {
  const params = new URLSearchParams({
    product_code: env.esewa.productCode,
    total_amount: formatAmount(totalAmount),
    transaction_uuid: transactionUuid,
  });
  const url = `${env.esewa.statusUrl}?${params.toString()}`;
  const response = await fetch(url, { method: 'GET' });
  if (!response.ok) {
    throw new ApiError(502, `eSewa status lookup failed with HTTP ${response.status}.`);
  }
  return response.json();
}

module.exports = {
  name: 'esewa',
  formatAmount,
  signEsewaPayload,
  verifyEsewaCallbackSignature,
  decodeEsewaBase64Data,
  initiate,
  checkTransactionStatus,
};
