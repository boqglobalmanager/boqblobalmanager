/**
 * Computes line-by-line landed cost for supplier offers.
 * Every duty/freight/clearance input passed in is treated as user/estimate data
 * unless explicitly marked as an official customs source.
 */
export function computeOfferLandedCost(offer) {
  const quantity = Number(offer.quantity || 0);
  const unitPrice = Number(offer.unit_price || 0);
  const productSubtotal = quantity * unitPrice;

  const freight = Number(offer.freight || 0);
  const insurance = Number(offer.insurance || 0);
  const customsDuty = Number(offer.customs_duty || 0);
  const importTax = Number(offer.import_tax || 0);
  const clearanceCharges = Number(offer.clearance_charges || 0);
  const portCharges = Number(offer.port_charges || 0);
  const localTransport = Number(offer.local_transport || 0);
  const additionalCosts = Number(offer.additional_costs || 0);

  const extraCosts =
    freight +
    insurance +
    customsDuty +
    importTax +
    clearanceCharges +
    portCharges +
    localTransport +
    additionalCosts;

  const totalLandedCost = productSubtotal + extraCosts;
  const unitLandedCost = quantity > 0 ? totalLandedCost / quantity : 0;

  return {
    supplierName: offer.supplier_name || "Unnamed Offer",
    currency: offer.currency || "USD",
    quantity,
    productSubtotal,
    extraCosts,
    totalLandedCost,
    unitLandedCost,
    deliveryLeadTimeDays: offer.delivery_lead_time_days ?? null,
    paymentTerms: offer.payment_terms || "Unspecified",
    technicalNotes: offer.technical_notes || "Pending technical verification",
    isDutyOfficial: Boolean(offer.is_duty_official)
  };
}

export function rankOffersByLandedCost(offers = []) {
  return offers
    .map((offer, index) => ({
      index,
      ...computeOfferLandedCost(offer)
    }))
    .sort((a, b) => a.totalLandedCost - b.totalLandedCost);
}