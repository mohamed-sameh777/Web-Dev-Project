const multer = require("multer");

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const invalidImageType = "Choose a JPG, PNG or WebP image.";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, done) => {
    if (imageTypes.has(file.mimetype)) {
      return done(null, true);
    }
    done(new Error(invalidImageType));
  },
});

function receiveImage(field) {
  const receive = upload.single(field);
  return (req, res, next) => {
    receive(req, res, (error) => {
      if (error?.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ message: "Image size must not exceed 5 MB." });
      }
      if (error?.message === invalidImageType) {
        return res.status(400).json({ message: invalidImageType });
      }
      if (error) {
        return res.status(400).json({ message: `Send at most one image in the "${field}" field.` });
      }
      if (req.file?.size === 0) {
        return res.status(400).json({ message: "The selected image is empty." });
      }
      next();
    });
  };
}

module.exports = receiveImage;
