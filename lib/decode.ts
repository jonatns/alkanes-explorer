export interface DecodedData {
  asU128?: string;
  asU64?: string;
  asU32?: string;
  asString?: string;
  bytes?: number[];
  byteLength?: number;
}

export function decodeReturnData(hexData: string): DecodedData {
  const decoded: DecodedData = {};
  
  if (!hexData || hexData === '0x') {
    return decoded;
  }

  const hex = hexData.startsWith('0x') ? hexData.slice(2) : hexData;
  const bytes = Buffer.from(hex, 'hex');

  // Try as u128 (little-endian)
  if (bytes.length >= 16) {
    let val = BigInt(0);
    for (let i = 15; i >= 0; i--) {
      val = val * 256n + BigInt(bytes[i] || 0);
    }
    decoded.asU128 = val.toString();
  }

  // Try as u64
  if (bytes.length >= 8) {
    let val = BigInt(0);
    for (let i = 7; i >= 0; i--) {
      val = val * 256n + BigInt(bytes[i] || 0);
    }
    decoded.asU64 = val.toString();
  }

  // Try as u32
  if (bytes.length >= 4) {
    let val = 0;
    for (let i = 3; i >= 0; i--) {
      val = val * 256 + (bytes[i] || 0);
    }
    decoded.asU32 = val.toString();
  }

  // Try as string (filter nulls and non-printable)
  const strBytes = Array.from(bytes).filter(b => b !== 0 && b >= 32 && b < 127);
  if (strBytes.length > 0) {
    decoded.asString = String.fromCharCode(...strBytes);
  }

  // Raw bytes
  decoded.bytes = Array.from(bytes.slice(0, 64));
  decoded.byteLength = bytes.length;

  return decoded;
}

