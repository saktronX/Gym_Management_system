const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");

const derive = promisify(scrypt);
const options = { N: 2 ** 17, r: 8, p: 1, maxmem: 192 * 1024 * 1024 };
const hashPattern = /^([a-f0-9]{32}):([a-f0-9]{64})$/;

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 32, options);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

async function verifyPassword(password, hash) {
  const [, salt, key] = hash.match(hashPattern);
  const candidate = await derive(password, Buffer.from(salt, "hex"), 32, options);
  return timingSafeEqual(candidate, Buffer.from(key, "hex"));
}

module.exports = { hashPassword, hashPattern, verifyPassword };
