import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
	const salt = randomBytes(16).toString("hex");
	const derivedKey = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
	return `scrypt$16384$8$1$${salt}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password, storedHash) {
	const [algorithm, cost, blockSize, parallelism, salt, keyHex] = storedHash.split("$");
	if (
		algorithm !== "scrypt" ||
		cost !== "16384" ||
		blockSize !== "8" ||
		parallelism !== "1" ||
		!/^[a-f0-9]{32}$/.test(salt || "") ||
		!/^[a-f0-9]{128}$/.test(keyHex || "")
	) {
		return false;
	}

	const expected = Buffer.from(keyHex, "hex");
	const actual = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
	return timingSafeEqual(actual, expected);
}
