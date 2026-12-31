const mongoose = require('mongoose');
const { Component, ComponentRequest } = require('../models');
const ApiError = require('../utils/ApiError');

function slugify(name) {
  return String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function listComponents(query = {}) {
  const filter = {};
  if (query.includeRestricted !== 'true') {
    filter.isActive = true;
  }
  if (query.role === 'board' || query.role === 'part') {
    filter.componentRole = query.role;
  }
  if (query.category) {
    filter.category = String(query.category);
  }
  if (query.q) {
    const escaped = String(query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: new RegExp(escaped, 'i') },
      { category: new RegExp(escaped, 'i') },
      { description: new RegExp(escaped, 'i') },
    ];
  }
  return Component.find(filter).sort({ componentRole: 1, name: 1 }).lean();
}

async function getComponentByIdOrSlug(idOrSlug) {
  const filter = mongoose.isValidObjectId(idOrSlug)
    ? { _id: idOrSlug }
    : { slug: String(idOrSlug).toLowerCase() };
  const component = await Component.findOne(filter).lean();
  if (!component) throw new ApiError(404, 'Component not found.');
  return component;
}

async function createComponentRequest(userId, payload) {
  return ComponentRequest.create({
    requestedBy: userId,
    name: payload.name,
    category: payload.category,
    datasheetUrl: payload.datasheetUrl || '',
    notes: payload.notes || '',
  });
}

module.exports = {
  slugify,
  listComponents,
  getComponentByIdOrSlug,
  createComponentRequest,
};
