import {
  searchSuppliers,
  searchWebSuppliers,
  createSupplierRecord,
  updateSupplierVerification
} from "../services/supplier-service.js";

export const SUPPLIER_STATUSES = Object.freeze([
  "unverified",
  "research_completed",
  "verification_pending",
  "verified",
  "rejected",
  "suspended"
]);

export {
  searchSuppliers,
  searchWebSuppliers,
  createSupplierRecord,
  updateSupplierVerification
};