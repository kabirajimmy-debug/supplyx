import type { StatusTone } from "@/components/status-badge"

export const SUPPLIER_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  APPLICATION: { label: "Application", tone: "faint" },
  VERIFICATION: { label: "Verification", tone: "warning" },
  DOCUMENT_REVIEW: { label: "Document Review", tone: "warning" },
  APPROVAL: { label: "Approval", tone: "warning" },
  ACTIVE: { label: "Active", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
}

export const ORGANIZATION_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  PENDING: { label: "Pending", tone: "warning" },
  ACTIVE: { label: "Active", tone: "success" },
  TRIAL: { label: "Trial", tone: "info" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
  EXPIRED: { label: "Expired", tone: "faint" },
}

export const PRODUCT_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  ACTIVE: { label: "Active", tone: "success" },
  DISCONTINUED: { label: "Discontinued", tone: "danger" },
}

export const SUPPLIER_DOCUMENT_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  PENDING: { label: "Pending", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
}

export const REQUISITION_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  PENDING_APPROVAL: { label: "Pending Approval", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CONVERTED: { label: "Converted", tone: "info" },
}

export const RFQ_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  OPEN: { label: "Open", tone: "info" },
  QUOTES_RECEIVED: { label: "Quotes Received", tone: "brand" },
  AWARDED: { label: "Awarded", tone: "success" },
  CLOSED: { label: "Closed", tone: "faint" },
}

export const QUOTATION_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  SUBMITTED: { label: "Submitted", tone: "info" },
  AWARDED: { label: "Awarded", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
}

export const PO_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  PENDING_APPROVAL: { label: "Pending Approval", tone: "warning" },
  APPROVED: { label: "Approved", tone: "info" },
  SENT: { label: "Sent", tone: "info" },
  PARTIALLY_RECEIVED: { label: "Partially Received", tone: "warning" },
  RECEIVED: { label: "Received", tone: "success" },
  CLOSED: { label: "Closed", tone: "faint" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
}

export const CONTRACT_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  ACTIVE: { label: "Active", tone: "success" },
  EXPIRED: { label: "Expired", tone: "danger" },
  TERMINATED: { label: "Terminated", tone: "danger" },
}

export const MATCH_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  MATCHED: { label: "Matched", tone: "success" },
  PARTIAL: { label: "Partial", tone: "warning" },
  MISMATCHED: { label: "Mismatched", tone: "danger" },
}

export const INSPECTION_RESULT_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  PENDING: { label: "Pending", tone: "faint" },
  PASS: { label: "Pass", tone: "success" },
  FAIL: { label: "Fail", tone: "danger" },
}

export const NC_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  OPEN: { label: "Open", tone: "danger" },
  IN_PROGRESS: { label: "In Progress", tone: "warning" },
  CLOSED: { label: "Closed", tone: "success" },
}

export const NC_SEVERITY_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  LOW: { label: "Low", tone: "success" },
  MEDIUM: { label: "Medium", tone: "warning" },
  HIGH: { label: "High", tone: "brand" },
  CRITICAL: { label: "Critical", tone: "danger" },
}

export const WORK_ORDER_PRIORITY_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  LOW: { label: "Low", tone: "faint" },
  MEDIUM: { label: "Medium", tone: "info" },
  HIGH: { label: "High", tone: "warning" },
  CRITICAL: { label: "Critical", tone: "danger" },
}

export const EQUIPMENT_CRITICALITY_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  LOW: { label: "Low", tone: "faint" },
  MEDIUM: { label: "Medium", tone: "info" },
  HIGH: { label: "High", tone: "warning" },
  CRITICAL: { label: "Critical", tone: "danger" },
}

export const WORK_ORDER_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  REQUESTED: { label: "Requested", tone: "faint" },
  APPROVED: { label: "Approved", tone: "info" },
  SCHEDULED: { label: "Scheduled", tone: "info" },
  IN_PROGRESS: { label: "In Progress", tone: "warning" },
  WAITING_FOR_PARTS: { label: "Waiting for Parts", tone: "warning" },
  ON_HOLD: { label: "On Hold", tone: "faint" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
}

export const EQUIPMENT_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  OPERATIONAL: { label: "Operational", tone: "success" },
  DOWN: { label: "Out of Service", tone: "danger" },
  MAINTENANCE: { label: "Under Maintenance", tone: "warning" },
  SCHEDULED_MAINTENANCE: { label: "Scheduled for Maintenance", tone: "info" },
  RETIRED: { label: "Retired", tone: "faint" },
}

export const PRODUCTION_ORDER_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  RELEASED: { label: "Released", tone: "info" },
  IN_PROGRESS: { label: "In Progress", tone: "warning" },
  COMPLETED: { label: "Completed", tone: "success" },
  CLOSED: { label: "Closed", tone: "faint" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
}

export const INVENTORY_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  IN_STOCK: { label: "In Stock", tone: "success" },
  LOW_STOCK: { label: "Low Stock", tone: "warning" },
  OUT_OF_STOCK: { label: "Out of Stock", tone: "danger" },
  OVERSTOCK: { label: "Overstock", tone: "info" },
}

export const SHIPMENT_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  PLANNED: { label: "Planned", tone: "faint" },
  BOOKED: { label: "Booked", tone: "info" },
  PICKUP: { label: "Pickup", tone: "info" },
  AT_ORIGIN: { label: "At Origin", tone: "info" },
  IN_TRANSIT: { label: "In Transit", tone: "warning" },
  AT_PORT: { label: "At Port", tone: "warning" },
  CUSTOMS: { label: "Customs", tone: "warning" },
  RELEASED: { label: "Released", tone: "info" },
  IN_TRANSIT_INLAND: { label: "In Transit Inland", tone: "warning" },
  DELIVERED: { label: "Delivered", tone: "success" },
}

export const CUSTOMS_DECLARATION_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  DOCUMENTS_ATTACHED: { label: "Documents Attached", tone: "info" },
  VALIDATED: { label: "Validated", tone: "info" },
  SUBMITTED: { label: "Submitted", tone: "brand" },
  UNDER_ASSESSMENT: { label: "Under Assessment", tone: "warning" },
  AWAITING_PAYMENT: { label: "Awaiting Payment", tone: "warning" },
  UNDER_REVIEW: { label: "Under Review", tone: "warning" },
  RELEASED: { label: "Released", tone: "success" },
  CLEARED: { label: "Cleared", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
}

export const CUSTOMS_DECLARATION_TYPE_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  IMPORT: { label: "Import", tone: "info" },
  EXPORT: { label: "Export", tone: "brand" },
  TRANSIT: { label: "Transit", tone: "faint" },
}

export const SUPPLIER_INVOICE_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  PENDING: { label: "Pending", tone: "faint" },
  MATCHED: { label: "Matched", tone: "info" },
  MISMATCHED: { label: "Mismatch", tone: "danger" },
  PARTIALLY_PAID: { label: "Partly paid", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
}

export const SALES_ORDER_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  CONFIRMED: { label: "Confirmed", tone: "info" },
  PARTIALLY_SHIPPED: { label: "Partly delivered", tone: "warning" },
  SHIPPED: { label: "Delivered", tone: "brand" },
  INVOICED: { label: "Invoiced", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
}

export const SALES_INVOICE_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  ISSUED: { label: "Issued", tone: "info" },
  PARTIALLY_PAID: { label: "Partly paid", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  VOID: { label: "Void", tone: "faint" },
}

export const DELIVERY_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DISPATCHED: { label: "Dispatched", tone: "info" },
  DELIVERED: { label: "Delivered", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
}

export const CUSTOMER_RETURN_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  REQUESTED: { label: "Awaiting goods", tone: "warning" },
  RECEIVED: { label: "Received", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
}

export const SUPPLIER_RETURN_STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "faint" },
  SHIPPED: { label: "Shipped, awaiting credit", tone: "warning" },
  CREDITED: { label: "Credited", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
}
