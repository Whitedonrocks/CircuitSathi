const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');

function rupeesToPaisa(amountNpr) {
  return Math.round(Number(amountNpr) * 100);
}

function paisaToRupees(paisa) {
  return Number(paisa) / 100;
}

async function initiate({ amount, transactionUuid, successUrl, purchaseOrderName, customerInfo }) {
  if (!env.khalti.secretKey) {
    throw new ApiError(
      503,
      'Khalti sandbox is not configured (missing KHALTI_SECRET_KEY). Please use eSewa ePay v2 Sandbox.'
    );
  }
  const response = await fetch(`${env.khalti.baseUrl}/epayment/initiate/`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${env.khalti.secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      return_url: successUrl,
      website_url: env.clientUrl,
      amount: rupeesToPaisa(amount),
      purchase_order_id: transactionUuid,
      purchase_order_name: purchaseOrderName || `CircuitSathi Order ${transactionUuid}`,
      customer_info: customerInfo || undefined,
    }),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new ApiError(502, `Khalti initiate failed (${response.status}): ${errText}`);
  }
  const data = await response.json();
  return {
    gateway: 'khalti',
    transactionUuid,
    pidx: data.pidx,
    paymentUrl: data.payment_url,
    raw: data,
  };
}

async function lookup(pidx) {
  if (!env.khalti.secretKey) {
    throw new ApiError(503, 'Khalti sandbox is not configured (missing KHALTI_SECRET_KEY).');
  }
  const response = await fetch(`${env.khalti.baseUrl}/epayment/lookup/`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${env.khalti.secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pidx }),
  });
  if (!response.ok) {
    throw new ApiError(502, `Khalti lookup failed with HTTP ${response.status}.`);
  }
  return response.json();
}

module.exports = {
  name: 'khalti',
  rupeesToPaisa,
  paisaToRupees,
  initiate,
  lookup,
};
