const path = require("path");
const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
});

const ALLOWED_FORMATS = ["png", "jpg", "jpeg", "avif"];

/**
 * Custom Multer storage engine backed by Cloudinary v2 upload_stream.
 * Replaces the unmaintained multer-storage-cloudinary package.
 */
class CloudinaryStorage {
  constructor(options = {}) {
    this.cloudinary = options.cloudinary || cloudinary;
    this.folder = options.folder || "wanderlust_dev";
    this.allowedFormats = options.allowedFormats || ALLOWED_FORMATS;
  }

  _isAllowedFile(file) {
    const ext = path.extname(file.originalname || "").slice(1).toLowerCase();
    const mimeSubtype = (file.mimetype || "").split("/")[1]?.toLowerCase();
    return (
      this.allowedFormats.includes(ext) ||
      this.allowedFormats.includes(mimeSubtype)
    );
  }

  _handleFile(req, file, cb) {
    if (!this._isAllowedFile(file)) {
      file.stream.resume();
      return cb(
        new Error(
          `Unsupported image format. Allowed formats: ${this.allowedFormats.join(", ")}`
        )
      );
    }

    const uploadStream = this.cloudinary.uploader.upload_stream(
      {
        folder: this.folder,
        allowed_formats: this.allowedFormats,
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return cb(error);
        }
        return cb(null, {
          path: result.secure_url,
          filename: result.public_id,
          size: result.bytes,
        });
      }
    );

    file.stream.on("error", (err) => cb(err));
    file.stream.pipe(uploadStream);
  }

  _removeFile(req, file, cb) {
    if (!file || !file.filename) {
      return cb(null);
    }
    this.cloudinary.uploader.destroy(file.filename, (err) => {
      cb(err || null);
    });
  }
}

const storage = new CloudinaryStorage({
  cloudinary,
  folder: "wanderlust_dev",
  allowedFormats: ALLOWED_FORMATS,
});

async function verifyCloudinaryConnection() {
  if (!process.env.CLOUD_NAME || !process.env.CLOUD_API_KEY || !process.env.CLOUD_API_SECRET) {
    console.warn("Cloudinary not configured (missing credentials)");
    return false;
  }
  try {
    const res = await cloudinary.api.ping();
    if (res && res.status === "ok") {
      console.log("connected to Cloudinary");
      return true;
    }
    console.warn("Cloudinary ping returned unexpected status");
    return false;
  } catch (err) {
    console.error("Cloudinary connection failed:", err.message);
    return false;
  }
}

module.exports = {
  cloudinary,
  storage,
  CloudinaryStorage,
  verifyCloudinaryConnection,
};
