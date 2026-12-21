const cloudinary = require("cloudinary").v2;

class ImageUploadError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function uploadToCloudinary(fileBuffer, folder) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ImageUploadError(
      "Image uploads are unavailable. You can use an image URL instead.",
      503
    );
  }

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
  return new Promise((resolve, reject) => {
    const handleResult = (error, result) => {
      if (error || !result?.secure_url) {
        return reject(new ImageUploadError("Could not store the image. Please try again.", 502));
      }
      resolve(result.secure_url);
    };
    cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      handleResult
    ).end(fileBuffer);
  });
}

module.exports = {
  ImageUploadError,
  uploadToCloudinary,
};
