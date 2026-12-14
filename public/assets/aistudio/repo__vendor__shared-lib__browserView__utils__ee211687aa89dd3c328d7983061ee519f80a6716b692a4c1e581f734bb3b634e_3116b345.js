const fs = require("fs").promises;
const path = require("path");

/**
 * Recursively deletes a directory and its contents.
 *
 * @param {string} dirPath - Path to the directory to delete.
 * @param {number} retries - Number of retries for deleting the directory.
 * @returns {Promise<void>} A promise that resolves when the directory is deleted.
 */
async function deleteDirectory(dirPath, retries = 3) {
  try {
    const files = await fs.readdir(dirPath);
    await Promise.all(
      files.map(async (file) => {
        const filePath = path.join(dirPath, file);
        const stat = await fs.lstat(filePath);

        if (stat.isDirectory()) {
          await deleteDirectory(filePath, retries); // Rekurzívne odstránenie podadresárov
        } else {
          try {
            await fs.unlink(filePath); // Odstránenie súboru
          } catch (err) {
            if ((err.code === "EPERM" || err.code === "EACCES") && retries > 0) {
              console.warn(`Permission error on file: ${filePath}. Retrying...`);
              await new Promise((resolve) => setTimeout(resolve, 100)); // Oneskorenie 100 ms
              await deleteDirectory(filePath, retries - 1); // Opakovaný pokus
            } else {
              throw err;
            }
          }
        }
      })
    );
    await fs.rmdir(dirPath); // Odstránenie prázdneho adresára
  } catch (err) {
    if (err.code === "ENOENT") {
      console.warn(`Directory not found: ${dirPath}`);
    } else if ((err.code === "ENOTEMPTY" || err.code === "EPERM" || err.code === "EACCES") && retries > 0) {
      console.warn(`Directory not empty or permission error: ${dirPath}. Retrying...`);
      await new Promise((resolve) => setTimeout(resolve, 100)); // Oneskorenie 100 ms
      await deleteDirectory(dirPath, retries - 1); // Opakovaný pokus
    } else {
      throw err;
    }
  }
}

const getZeroWebviewBounds = () => ({
  x: 0,
  y: 0,
  width: 0,
  height: 0,
});

module.exports = { deleteDirectory, getZeroWebviewBounds, path };
