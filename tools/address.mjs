// Prints the base58 Solana address of a solana-keygen style keypair file (dev utility, not part of the game).
import { readFileSync } from 'node:fs';

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function base58(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = '';
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = '1' + out;
  }
  return out;
}

const keypair = JSON.parse(readFileSync(process.argv[2], 'utf8'));
console.log(base58(Uint8Array.from(keypair.slice(32, 64))));
