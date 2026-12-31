const esewaGateway = require('./esewaGateway');
const khaltiGateway = require('./khaltiGateway');
const ApiError = require('../../utils/ApiError');

const gateways = {
  esewa: esewaGateway,
  khalti: khaltiGateway,
};

function getGateway(name) {
  const gw = gateways[String(name || '').toLowerCase()];
  if (!gw) {
    throw new ApiError(400, `Unsupported payment gateway: "${name}". Use "esewa" or "khalti".`);
  }
  return gw;
}

module.exports = {
  getGateway,
  esewaGateway,
  khaltiGateway,
};
