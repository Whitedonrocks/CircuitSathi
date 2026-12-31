const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const env = require('./env');
const ApiError = require('../utils/ApiError');

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB (REQ-59)
const MAX_FILES = 5;

const useCloudinary = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);

if (useCloudinary) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

function detectImageExtension(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPEG, PNG, and WebP images are allowed (REQ-59).'));
    }
    return cb(null, true);
  },
});

async function storeImageBuffer(file) {
  const detected = detectImageExtension(file.buffer);
  if (!detected || !ALLOWED_MIME.has(detected.mime)) {
    throw new ApiError(400, 'Invalid image file signature. Upload a valid JPEG, PNG, or WebP.');
  }

  if (useCloudinary) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'circuitsathi',
          resource_type: 'image',
        },
        (err, result) => {
          if (err) return reject(new ApiError(502, `Image upload failed: ${err.message}`));
          return resolve({ url: result.secure_url, publicId: result.public_id });
        }
      );
      stream.end(file.buffer);
    });
  }

  if (!fs.existsSync(env.uploadsDir)) {
    fs.mkdirSync(env.uploadsDir, { recursive: true });
  }
  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const fullPath = path.join(env.uploadsDir, filename);
  await fs.promises.writeFile(fullPath, file.buffer);
  return {
    url: `/uploads/${filename}`,
    publicId: filename,
  };
}

async function storeImages(files = []) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new ApiError(400, 'Please attach at least one image file.');
  }
  if (files.length > MAX_FILES) {
    throw new ApiError(400, `Maximum ${MAX_FILES} images allowed per upload.`);
  }
  const results = [];
  for (const file of files) {
    results.push(await storeImageBuffer(file));
  }
  return results;
}

module.exports = {
  uploadMiddleware,
  storeImages,
  detectImageExtension,
  MAX_FILE_SIZE,
  MAX_FILES,
};
