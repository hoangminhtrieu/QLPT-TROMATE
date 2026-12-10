import { prisma } from '../index.js'
import { ContractError, ownerScope, tenantScope, withContractLock, withOwnerContract } from './contractService.js'
import { photoContentType } from './roomAssetService.js'

export const maxDocumentBytes = 2 * 1024 * 1024
const documentSummary = { id: true, tenantId: true, mediaType: true, createdAt: true } as const
const requestSummary = {
  id: true, tenantId: true, reason: true, status: true, basis: true, createdAt: true, reviewedAt: true, deletedCount: true,
} as const
type Disposition = 'RETAINED' | 'DOCUMENTS_DELETED'

export function identityMediaType(data: Buffer) {
  if (data.length >= 12 && data.toString('ascii', 0, 5) === '%PDF-'
    && data.subarray(-128).toString('ascii').trimEnd().endsWith('%%EOF')) return 'application/pdf'
  return photoContentType(data)
}

export async function getOwnerPrivacy(landlordId: number, contractId: number) {
  const contract = await prisma.contract.findFirst({
    where: { id: contractId, ...ownerScope(landlordId) },
    select: {
      identityDocuments: { select: documentSummary, orderBy: { id: 'desc' } },
      privacyRequests: { select: requestSummary, orderBy: { id: 'desc' } },
    },
  })
  if (!contract) throw new ContractError(404, 'CONTRACT_NOT_FOUND', 'Không tìm thấy hợp đồng')
  return contract
}

export function storeIdentityDocument(landlordId: number, contractId: number, tenantId: number, mediaType: string, content: Buffer) {
  return withOwnerContract(landlordId, contractId, async (tx, contract) => {
    if (contract.tenantId !== tenantId && !await tx.contractOccupant.findUnique({ where: { contractId_tenantId: { contractId, tenantId } } })) {
      throw new ContractError(404, 'TENANT_NOT_FOUND', 'Người thuê không tham gia hợp đồng')
    }
    const count = await tx.contractIdentityDocument.count({ where: { contractId, tenantId } })
    if (count >= 10) throw new ContractError(409, 'DOCUMENT_LIMIT', 'Mỗi người thuê lưu tối đa 10 tệp trong hợp đồng')
    return tx.contractIdentityDocument.create({ data: { contractId, tenantId, mediaType, content }, select: documentSummary })
  })
}

export async function readIdentityDocument(landlordId: number, contractId: number, id: number) {
  const file = await prisma.contractIdentityDocument.findFirst({
    where: { id, contractId, contract: ownerScope(landlordId) },
    select: { content: true, mediaType: true },
  })
  if (!file) throw new ContractError(404, 'DOCUMENT_NOT_FOUND', 'Không tìm thấy giấy tờ')
  return file
}

export async function getTenantPrivacy(tenantId: number, contractId: number) {
  const contract = await prisma.contract.findFirst({
    where: { id: contractId, ...tenantScope(tenantId) },
    select: { privacyRequests: { where: { tenantId }, select: requestSummary, orderBy: { id: 'desc' } } },
  })
  if (!contract) throw new ContractError(404, 'CONTRACT_NOT_FOUND', 'Không tìm thấy hợp đồng')
  return contract.privacyRequests
}

export function requestDocumentDeletion(tenantId: number, contractId: number, reason: string) {
  return withContractLock({ id: contractId, ...tenantScope(tenantId) }, async (tx) => {
    if (await tx.contractPrivacyRequest.findFirst({ where: { contractId, tenantId, status: 'PENDING' } })) {
      throw new ContractError(409, 'REQUEST_ALREADY_PENDING', 'Bạn đã có yêu cầu đang chờ xử lý')
    }
    return tx.contractPrivacyRequest.create({ data: { contractId, tenantId, reason }, select: requestSummary })
  })
}

export function reviewDocumentDeletion(landlordId: number, contractId: number, id: number, outcome: Disposition, basis: string) {
  return withOwnerContract(landlordId, contractId, async (tx) => {
    const request = await tx.contractPrivacyRequest.findFirst({ where: { id, contractId } })
    if (!request) throw new ContractError(404, 'REQUEST_NOT_FOUND', 'Không tìm thấy yêu cầu')
    if (request.status !== 'PENDING') throw new ContractError(409, 'REQUEST_REVIEWED', 'Yêu cầu đã được xử lý')
    const deletedCount = outcome === 'DOCUMENTS_DELETED'
      ? (await tx.contractIdentityDocument.deleteMany({ where: { contractId, tenantId: request.tenantId } })).count
      : null
    await tx.contractPrivacyRequest.update({
      where: { id }, data: { status: outcome, basis, deletedCount, reviewedBy: landlordId, reviewedAt: new Date() },
    })
  })
}
