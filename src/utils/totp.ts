import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';

export interface TotpSetupPayload {
  secret: string;
  otpauthUri: string;
  qrDataUrl: string;
  backupCodes: string[];
}

function generateBackupCodes(): string[] {
  const codes: string[] = [];
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 6; i++) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    let code = '';
    for (let j = 0; j < 8; j++) {
      code += chars[bytes[j] % chars.length];
      if (j === 3) code += '-';
    }
    codes.push(code);
  }
  return codes;
}

export async function createTotpSetup(email: string): Promise<TotpSetupPayload> {
  const secretObj = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer: 'KhelaPay Arena',
    label: email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: secretObj
  });

  const otpauthUri = totp.toString();
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
    width: 220,
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff'
    }
  });

  return {
    secret: secretObj.base32,
    otpauthUri,
    qrDataUrl,
    backupCodes: generateBackupCodes()
  };
}

export function verifyTotpToken(secretBase32: string, token: string): boolean {
  const cleaned = token.replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(cleaned)) return false;
  try {
    const totp = new OTPAuth.TOTP({
      issuer: 'KhelaPay Arena',
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32)
    });
    const delta = totp.validate({ token: cleaned, window: 1 });
    return delta !== null;
  } catch {
    return false;
  }
}

export function getCurrentTotpPreview(secretBase32: string): string {
  try {
    const totp = new OTPAuth.TOTP({
      issuer: 'KhelaPay Arena',
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32)
    });
    return totp.generate();
  } catch {
    return '000000';
  }
}
