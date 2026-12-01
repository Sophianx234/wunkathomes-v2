export function calculateListingSecurityDeposit(listing: {
  listingType?: string | null;
  price?: number | null;
  autoCalculateSecurityDeposit?: boolean | null;
  securityDepositAmount?: number | null;
}): number {
  if (listing.listingType === "For_Sale" || listing.listingType === "Sale") {
    return 0;
  }
  if (
    listing.autoCalculateSecurityDeposit === false &&
    typeof listing.securityDepositAmount === "number" &&
    !Number.isNaN(listing.securityDepositAmount) &&
    listing.securityDepositAmount >= 0
  ) {
    return listing.securityDepositAmount;
  }
  return (listing.price || 0) * 2;
}

export function calculateMilestones(start: Date, end: Date) {
  const totalDurationMs = end.getTime() - start.getTime();

  return {
    milestone1: {
      triggerDate: new Date(start.getTime() + totalDurationMs * 0.5),
      sent: false,
    },
    milestone2: {
      triggerDate: new Date(start.getTime() + totalDurationMs * 0.75),
      sent: false,
    },
    milestone3: {
      triggerDate: new Date(start.getTime() + totalDurationMs * 0.9),
      sent: false,
    },
    expired: { sent: false },
  };
}

