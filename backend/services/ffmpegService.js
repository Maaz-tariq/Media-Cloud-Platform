const { spawn } = require("child_process");
const ffmpegPath = require("ffmpeg-static");
const ffprobeStatic = require("ffprobe-static");

// Sensible default timeout for FFmpeg / FFprobe operations (30 seconds)
// Prevents hung operations from blocking resources on memory-constrained servers like Render.
const DEFAULT_TIMEOUT_MS = 30000;

/**
 * Returns the resolved binary path for FFmpeg.
 * Throws an error if the binary is unavailable.
 * @returns {string}
 */
const getFFmpegPath = () => {
  if (!ffmpegPath) {
    throw new Error("FFmpeg static binary path could not be resolved from ffmpeg-static.");
  }
  return ffmpegPath;
};

/**
 * Returns the resolved binary path for FFprobe.
 * Throws an error if the binary is unavailable.
 * @returns {string}
 */
const getFFprobePath = () => {
  const probePath = ffprobeStatic?.path;
  if (!probePath) {
    throw new Error("FFprobe static binary path could not be resolved from ffprobe-static.");
  }
  return probePath;
};

/**
 * Executes a binary via child_process.spawn using an argument array.
 * NEVER invokes shell execution (exec) to guarantee safety against command injection.
 * 
 * @param {string} binaryPath Absolute path to the executable binary
 * @param {string[]} args Array of individual command line arguments
 * @param {Object} [options={}] Execution options
 * @param {number} [options.timeoutMs=DEFAULT_TIMEOUT_MS] Maximum execution time in milliseconds
 * @returns {Promise<{ stdout: string, stderr: string, exitCode: number }>}
 */
const executeProcess = (binaryPath, args = [], options = {}) => {
  return new Promise((resolve, reject) => {
    if (!binaryPath || typeof binaryPath !== "string") {
      return reject(new TypeError("binaryPath must be a non-empty string."));
    }

    if (!Array.isArray(args)) {
      return reject(new TypeError("Arguments must be provided as an array of strings."));
    }

    const timeoutMs = typeof options.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_TIMEOUT_MS;

    let child;
    let timeoutTimer = null;
    let isTimedOut = false;
    let isSettled = false;

    const stdoutChunks = [];
    const stderrChunks = [];

    const cleanup = () => {
      if (timeoutTimer) {
        clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
    };

    try {
      // Spawn directly without shell interpolation
      child = spawn(binaryPath, args, {
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      });
    } catch (spawnError) {
      return reject(spawnError);
    }

    // Set timeout to prevent resource starvation or hung demuxers
    timeoutTimer = setTimeout(() => {
      isTimedOut = true;
      try {
        child.kill("SIGKILL");
      } catch (killErr) {
        // Child may have already exited
      }
    }, timeoutMs);

    if (child.stdout) {
      child.stdout.on("data", (chunk) => {
        stdoutChunks.push(chunk);
      });
    }

    if (child.stderr) {
      child.stderr.on("data", (chunk) => {
        stderrChunks.push(chunk);
      });
    }

    child.on("error", (error) => {
      if (isSettled) return;
      isSettled = true;
      cleanup();
      reject(new Error(`Process execution failed to start or encountered an error: ${error.message}`));
    });

    child.on("close", (exitCode, signal) => {
      if (isSettled) return;
      isSettled = true;
      cleanup();

      const stdout = Buffer.concat(stdoutChunks).toString("utf8");
      const stderr = Buffer.concat(stderrChunks).toString("utf8");

      if (isTimedOut) {
        const timeoutError = new Error(`Process timed out after ${timeoutMs}ms and was terminated.`);
        timeoutError.name = "TimeoutError";
        timeoutError.stdout = stdout;
        timeoutError.stderr = stderr;
        return reject(timeoutError);
      }

      if (exitCode !== 0) {
        const errorMsg = stderr.trim() || stdout.trim() || `Process exited with code ${exitCode} (signal: ${signal || "none"})`;
        const exitError = new Error(`FFmpeg/FFprobe process failed (code ${exitCode}): ${errorMsg}`);
        exitError.exitCode = exitCode;
        exitError.signal = signal;
        exitError.stdout = stdout;
        exitError.stderr = stderr;
        return reject(exitError);
      }

      resolve({
        stdout,
        stderr,
        exitCode,
      });
    });
  });
};

/**
 * Executes FFmpeg with the provided argument array.
 * Automatically prepends '-nostdin' if not present to ensure non-interactive execution.
 * 
 * @param {string[]} args Array of arguments for FFmpeg
 * @param {Object} [options={}] Optional options such as timeoutMs
 * @returns {Promise<{ stdout: string, stderr: string, exitCode: number }>}
 */
const runFFmpeg = async (args = [], options = {}) => {
  const binary = getFFmpegPath();
  const safeArgs = args.includes("-nostdin") ? args : ["-nostdin", ...args];
  return executeProcess(binary, safeArgs, options);
};

/**
 * Executes FFprobe with the provided argument array.
 * 
 * @param {string[]} args Array of arguments for FFprobe
 * @param {Object} [options={}] Optional options such as timeoutMs
 * @returns {Promise<{ stdout: string, stderr: string, exitCode: number }>}
 */
const runFFprobe = async (args = [], options = {}) => {
  const binary = getFFprobePath();
  return executeProcess(binary, args, options);
};

module.exports = {
  getFFmpegPath,
  getFFprobePath,
  runFFmpeg,
  runFFprobe,
  DEFAULT_TIMEOUT_MS,
};
