/**
 * US-071: EMVCo / NAPAS 247 VietQR TLV payload generator with CRC-16/CCITT-FALSE.
 * Pure, dependency-free, validates bank BIN, account number, positive VND amount, and reference before building.
 */

export interface VietQrInput {
  bankCode: string
  bankAccountNo: string
  amount: number | string
  reference: string
}

function tlv(id: string, value: string): string {
  const len = Buffer.byteLength(value, 'utf8')
  if (len > 99) throw new Error(`VietQR field ${id} exceeds 99 bytes`)
  return `${id}${String(len).padStart(2, '0')}${value}`
}

export function crc16CcittFalse(payload: string): string {
  let crc = 0xffff
  const bytes = Buffer.from(payload, 'utf8')
  for (const byte of bytes) {
    crc ^= byte << 8
    for (let i = 0; i < 8; i++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function sanitizeVietQrReference(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9\-_ ]+/g, '')
    .trim()
    .slice(0, 50)
}

export function buildVietQrPayload(input: VietQrInput): {
  payload: string
  bankCode: string
  bankAccountNo: string
  amount: string
  reference: string
} {
  const bankCode = input.bankCode.trim()
  const bankAccountNo = input.bankAccountNo.trim()
  const amountNum = Number(input.amount)
  const reference = sanitizeVietQrReference(input.reference)

  if (!/^\d{6}$/.test(bankCode)) {
    throw new Error('Mã BIN ngân hàng không hợp lệ (cần đúng 6 chữ số NAPAS)')
  }
  if (!/^[A-Za-z0-9]{4,30}$/.test(bankAccountNo)) {
    throw new Error('Số tài khoản thụ hưởng không hợp lệ')
  }
  if (!Number.isFinite(amountNum) || amountNum <= 0 || !Number.isInteger(amountNum)) {
    throw new Error('Số tiền VietQR phải là số nguyên dương (VND)')
  }
  if (!reference) {
    throw new Error('Nội dung chuyển khoản (reference) không được để trống')
  }

  const amountStr = String(amountNum)
  const beneficiaryInfo = tlv('00', bankCode) + tlv('01', bankAccountNo)
  const napasAccount =
    tlv('00', 'A000000727') +
    tlv('01', beneficiaryInfo) +
    tlv('02', 'QRIBFTTA')

  const additionalData = tlv('08', reference)

  const body =
    tlv('00', '01') +
    tlv('01', '12') + // dynamic QR with fixed amount
    tlv('38', napasAccount) +
    tlv('53', '704') + // VND
    tlv('54', amountStr) +
    tlv('58', 'VN') +
    tlv('62', additionalData) +
    '6304'

  const crc = crc16CcittFalse(body)
  return {
    payload: body + crc,
    bankCode,
    bankAccountNo,
    amount: amountStr,
    reference,
  }
}
