const fs = require("fs").promises;
const path = require("path");
const os = require("os");
const { v4: uuidv4 } = require("uuid");

const TEMP_SUBDIR = "media-cloud-processing";

/**
 * Returns the absolute path to the application's temporary working directory.
 * @returns {string}
 */
const getTempDirPath = () => {
  return path.join(os.tmpdir(), TEMP_SUBDIR);
};

/**
 * Asynchronously ensures that the temporary directory exists.
 * @returns {Promise<string>} The absolute path to the temp directory.
 */
const ensureTempDir = async () => {
  const tempDir = getTempDirPath();
  await fs.mkdir(tempDir, { recursive: true });
  return tempDir;
};

/**
 * Generates an isolated, randomized temporary file path inside the temp directory.
 * User-provided filenames are NEVER used here to prevent path traversal and command injection.
 * 
 * @param {string} [extension=""] File extension (e.g. ".mp4", "jpg", or "")
 * @returns {Promise<string>} Full path to the non-existent temporary file target
 */
const getTempFilePath = async (extension = "") => {
  const tempDir = await ensureTempDir();
  const normalizedExt = extension
    ? extension.startsWith(".")
      ? extension
      : `.${extension}`
    : "";
  const uniqueName = `mcp-${uuidv4()}${normalizedExt}`;
  return path.join(tempDir, uniqueName);
};

/**
 * Writes an in-memory buffer to a newly allocated temporary file.
 * 
 * @param {Buffer} buffer The binary data buffer to write
 * @param {string} [extension=""] Optional file extension
 * @returns {Promise<string>} Path to the created temporary file
 */
const writeTempFile = async (buffer, extension = "") => {
  if (!Buffer.isBuffer(buffer)) {
    throw new TypeError("Expected a Buffer to write to temporary file");
  }
  const filePath = await getTempFilePath(extension);
  await fs.writeFile(filePath, buffer);
  return filePath;
};

/**
 * Safely removes a temporary file from disk.
 * Silently ignores ENOENT (file not found) to guarantee safe invocation in finally blocks.
 * 
 * @param {string} filePath Absolute path to the temp file
 * @returns {Promise<boolean>} True if file was deleted, false if file did not exist
 */
const cleanupTempFile = async (filePath) => {
  if (!filePath || typeof filePath !== "string") {
    return false;
  }
  try {
    await fs.unlink(filePath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") {
      return false; // Already deleted or never created
    }
    console.error(`[tempFileManager] Failed to clean up temp file: ${filePath}`, error);
    throw error;
  }
};

/**
 * Batch cleanup helper for multiple temporary files.
 * 
 * @param {string[]} filePaths Array of file paths to clean up
 * @returns {Promise<void>}
 */
const cleanupTempFiles = async (filePaths = []) => {
  if (!Array.isArray(filePaths)) return;
  await Promise.all(
    filePaths
      .filter((fp) => typeof fp === "string" && fp.trim().length > 0)
      .map((fp) => cleanupTempFile(fp).catch(() => {}))
  );
};

module.exports = {
  getTempDirPath,
  ensureTempDir,
  getTempFilePath,
  writeTempFile,
  cleanupTempFile,
  cleanupTempFiles,
};
