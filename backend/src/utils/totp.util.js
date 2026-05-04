const crypto = require("crypto");

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

const generateBase32Secret = (length = 32) => {
  const bytes = crypto.randomBytes(length);
  let secret = "";

  for (let index = 0; index < length; index += 1) {
    secret += BASE32_ALPHABET[bytes[index] % BASE32_ALPHABET.length];
  }

  return secret;
};

const base32ToBuffer = (input) => {
  const cleanInput = (input || "").toUpperCase().replace(/=+$/g, "");
  let bits = "";

  for (const char of cleanInput) {
    const value = BASE32_ALPHABET.indexOf(char);
    if (value === -1) {
      throw new Error("Invalid base32 secret");
    }
    bits += value.toString(2).padStart(5, "0");
  }

  const bytes = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(parseInt(bits.slice(index, index + 8), 2));
  }

  return Buffer.from(bytes);
};

const generateTotp = ({
  secret,
  timestamp = Date.now(),
  step = 30,
  digits = 6,
}) => {
  const counter = Math.floor(timestamp / 1000 / step);
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));

  const hmac = crypto
    .createHmac("sha1", base32ToBuffer(secret))
    .update(counterBuffer)
    .digest();

  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(code % 10 ** digits).padStart(digits, "0");
};

const verifyTotp = ({
  secret,
  token,
  window = 1,
  timestamp = Date.now(),
  step = 30,
  digits = 6,
}) => {
  const normalizedToken = String(token || "").trim();
  for (let errorWindow = -window; errorWindow <= window; errorWindow += 1) {
    const candidate = generateTotp({
      secret,
      timestamp: timestamp + errorWindow * step * 1000,
      step,
      digits,
    });
    if (candidate === normalizedToken) {
      return true;
    }
  }

  return false;
};

const buildOtpAuthUrl = ({ secret, accountName, issuer = "SupplierPro" }) => {
  const label = encodeURIComponent(`${issuer}:${accountName}`);
  const encodedIssuer = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
};

module.exports = {
  generateBase32Secret,
  generateTotp,
  verifyTotp,
  buildOtpAuthUrl,
};
