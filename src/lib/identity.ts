import type { DocumentSignatory, SignatureField, User } from '../types';

/**
 * Matches a DocumentSignatory against a logged-in User by real Auth UUID,
 * deterministic preset ID (`preset:<username>`), email, or username.
 * This allows pre-authorized regional accounts to be designated as signatories
 * before they have ever logged in, and still match seamlessly once they sign in.
 */
export function isSignatoryForUser(
  signatory: Partial<DocumentSignatory> | undefined | null,
  user: Partial<User> | undefined | null
): boolean {
  if (!signatory || !user) return false;

  if (user.id && signatory.userId === user.id) return true;

  const userUsername = (user.username || '').trim().toLowerCase();
  if (userUsername && signatory.userId === `preset:${userUsername}`) return true;

  const userEmail = (user.email || '').trim().toLowerCase();
  const sigEmail = (signatory.user?.email || '').trim().toLowerCase();
  if (userEmail && sigEmail && userEmail === sigEmail) return true;

  const sigUsername = (signatory.user?.username || '').trim().toLowerCase();
  if (userUsername && sigUsername && userUsername === sigUsername) return true;

  return false;
}

/**
 * Matches a SignatureField against a logged-in User by real Auth UUID or preset username ID.
 */
export function isFieldForUser(
  field: Partial<SignatureField> | undefined | null,
  user: Partial<User> | undefined | null
): boolean {
  if (!field || !user) return false;

  if (user.id && field.userId === user.id) return true;

  const userUsername = (user.username || '').trim().toLowerCase();
  if (userUsername) {
    if (field.userId === `preset:${userUsername}`) return true;
    if (field.signatoryId === `signtry-preset:${userUsername}`) return true;
  }

  return false;
}

const REGION_ROMAN_TO_NUM: Record<string, string> = {
  i: '1',
  ii: '2',
  iii: '3',
  iva: '4a',
  ivb: '4b',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
  ix: '9',
  x: '10',
  xi: '11',
  xii: '12',
  xiii: '13',
};

const REGION_NAME_TO_EMAIL: Record<string, string> = {
  ilocos: 'region1@signflow.gov.ph',
  ilocosregion: 'region1@signflow.gov.ph',
  cagayan: 'region2@signflow.gov.ph',
  cagayanvalley: 'region2@signflow.gov.ph',
  centralluzon: 'region3@signflow.gov.ph',
  calabarzon: 'region4a@signflow.gov.ph',
  mimaropa: 'region4b@signflow.gov.ph',
  bicol: 'region5@signflow.gov.ph',
  bicolregion: 'region5@signflow.gov.ph',
  westernvisayas: 'region6@signflow.gov.ph',
  centralvisayas: 'region7@signflow.gov.ph',
  easternvisayas: 'region8@signflow.gov.ph',
  zamboanga: 'region9@signflow.gov.ph',
  zamboangapeninsula: 'region9@signflow.gov.ph',
  northernmindanao: 'region10@signflow.gov.ph',
  davao: 'region11@signflow.gov.ph',
  davaoregion: 'region11@signflow.gov.ph',
  soccsksargen: 'region12@signflow.gov.ph',
  caraga: 'region13@signflow.gov.ph',
  caragaadministrativeregion: 'region13@signflow.gov.ph',
  nationalcapitalregion: 'ncr@signflow.gov.ph',
  cordillera: 'car@signflow.gov.ph',
  cordilleraadministrativeregion: 'car@signflow.gov.ph',
  negrosisland: 'nir@signflow.gov.ph',
  negrosislandregion: 'nir@signflow.gov.ph',
  bangsamoro: 'barmm@signflow.gov.ph',
  bangsamoroautonomousregion: 'barmm@signflow.gov.ph',
};

/**
 * Resolves a username, @-handle, short code, region name, Roman numeral region,
 * or full email address to its canonical NFSSLG email identifier.
 */
export function resolveNfsslgEmail(identifier: string): string {
  const raw = (identifier || '').trim().replace(/^@+/, '').toLowerCase();
  if (!raw) return '';

  // Only treat as literal email if it looks like a valid email address
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw)) {
    return raw;
  }

  const clean = raw.replace(/[\s_\-\.]+/g, '');
  if (!clean) return '';

  if (
    [
      'nfsslgyfd',
      'yfd',
      'centraloffice',
      'central',
      'co',
      'secretariat',
      'admin',
      'youthformationdivision',
      'centralofficeyfd',
    ].includes(clean)
  ) {
    return 'centraloffice@signflow.gov.ph';
  }

  if (['nfsslgncr', 'ncr'].includes(clean)) return 'ncr@signflow.gov.ph';
  if (['nfsslgcar', 'car'].includes(clean)) return 'car@signflow.gov.ph';
  if (['nfsslgnir', 'nir'].includes(clean)) return 'nir@signflow.gov.ph';
  if (['nfsslgbarmm', 'barmm'].includes(clean)) return 'barmm@signflow.gov.ph';
  if (['nfsslgr4a', 'r4a', 'r04a', 'region4a', 'region04a', 'regioniva', 'nfsslgregion4a'].includes(clean)) {
    return 'region4a@signflow.gov.ph';
  }
  if (['nfsslgr4b', 'r4b', 'r04b', 'region4b', 'region04b', 'regionivb', 'nfsslgregion4b'].includes(clean)) {
    return 'region4b@signflow.gov.ph';
  }

  if (REGION_NAME_TO_EMAIL[clean]) {
    return REGION_NAME_TO_EMAIL[clean];
  }

  // Strip optional leading prefixes ("rfsslgpresident", "nfsslg", "region", "reg", "r")
  const rMatch = clean.match(/^(?:rfsslg(?:president)?)?(?:nfsslg)?(?:region|reg|r)(\d{1,2})([ab])?$/);
  if (rMatch) {
    const num = Number(rMatch[1]);
    const suffix = rMatch[2] || '';
    if (num === 4 && (suffix === 'a' || suffix === 'b')) {
      return `region4${suffix}@signflow.gov.ph`;
    }
    if (!suffix && num >= 1 && num <= 13) {
      return `region${num}@signflow.gov.ph`;
    }
  }

  // Roman numeral regions (e.g. "region iv-a", "region xi", "nfsslg region iii")
  const romanMatch = clean.match(/^(?:rfsslg(?:president)?)?(?:nfsslg)?(?:region|reg|r)(xiii|xii|xi|x|ix|viii|vii|vi|iva|ivb|v|iii|ii|i)$/);
  if (romanMatch) {
    const mapped = REGION_ROMAN_TO_NUM[romanMatch[1]];
    if (mapped) {
      return `region${mapped}@signflow.gov.ph`;
    }
  }

  // Check if any known region name appears inside a longer label like "rfsslgpresidentdavaoregion"
  for (const [key, email] of Object.entries(REGION_NAME_TO_EMAIL)) {
    if (key.length >= 5 && clean.includes(key)) {
      return email;
    }
  }

  return '';
}

