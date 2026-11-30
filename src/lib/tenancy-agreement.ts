export interface TenancyAgreementInput {
  tenantName?: string;
  propertyName?: string;
  propertyLocation?: string;
  unitNumber?: string;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  monthlyRent?: number;
  totalRentAmount?: number;
  depositAmount?: number;
  durationMonths?: number;
  boreholeWaterRate?: number;
  compoundCleaningRate?: number;
  hasSmartLock?: boolean;
  gracePeriodDays?: number;
}

export interface TenancyClause {
  id: string;
  text: string;
}

export interface TenancySection {
  heading?: string;
  clauses: TenancyClause[];
}

export interface ResolvedTenancyAgreementData {
  title: string;
  landlordName: string;
  tenantName: string;
  propertyDisplay: string;
  startDateFormatted: string;
  endDateFormatted: string;
  periodLabel: string;
  monthlyRentFormatted: string;
  totalRentFormatted: string;
  depositFormatted: string;
  boreholeWaterFormatted: string;
  compoundCleaningFormatted: string;
  intro: string;
  sections: TenancySection[];
}

function formatDate(date?: string | Date | null): string {
  if (!date) return "the agreed start date";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "the agreed start date";
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatGhs(amount: number): string {
  return `GH₵ ${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildTenancyAgreementData(
  input: TenancyAgreementInput
): ResolvedTenancyAgreementData {
  const landlordName = "WUNKAT ENTERPRISE";
  const tenantName = input.tenantName?.trim() || "Tenant";
  const propertyName = input.propertyName?.trim() || "the Property";
  const locationPart = input.propertyLocation?.trim()
    ? ` (${input.propertyLocation.trim()})`
    : input.unitNumber?.trim()
      ? ` (Unit ${input.unitNumber.trim()})`
      : "";
  const propertyDisplay = `${propertyName}${locationPart}`;

  const startDate = input.startDate ? new Date(input.startDate) : null;
  let endDate = input.endDate ? new Date(input.endDate) : null;

  let durationMonths = input.durationMonths || 12;
  if (
    !input.durationMonths &&
    startDate &&
    endDate &&
    !Number.isNaN(startDate.getTime()) &&
    !Number.isNaN(endDate.getTime())
  ) {
    const monthsDiff = Math.max(
      1,
      Math.round(
        (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30.4375)
      )
    );
    durationMonths = monthsDiff;
  } else if (!endDate && startDate && !Number.isNaN(startDate.getTime())) {
    endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + durationMonths);
  }

  const startDateFormatted = formatDate(startDate);
  const endDateFormatted = endDate ? formatDate(endDate) : "One (1) year from start";

  const periodLabel =
    durationMonths === 12
      ? "One (1) year"
      : `${durationMonths} month${durationMonths === 1 ? "" : "s"}`;

  const totalRent =
    typeof input.totalRentAmount === "number" && input.totalRentAmount > 0
      ? input.totalRentAmount
      : (input.monthlyRent || 0) * durationMonths;

  const monthlyRent =
    typeof input.monthlyRent === "number" && input.monthlyRent > 0
      ? input.monthlyRent
      : durationMonths > 0
        ? totalRent / durationMonths
        : 0;

  const depositAmount =
    typeof input.depositAmount === "number" && input.depositAmount >= 0
      ? input.depositAmount
      : monthlyRent * 2;

  const monthlyRentFormatted = formatGhs(monthlyRent);
  const totalRentFormatted = formatGhs(totalRent);
  const depositFormatted = formatGhs(depositAmount);
  const boreholeWaterFormatted =
    typeof input.boreholeWaterRate === "number" && input.boreholeWaterRate > 0
      ? formatGhs(input.boreholeWaterRate)
      : "GH₵ (as communicated by Management)";
  const compoundCleaningFormatted =
    typeof input.compoundCleaningRate === "number" && input.compoundCleaningRate > 0
      ? formatGhs(input.compoundCleaningRate)
      : "GH₵ (as communicated by Management)";

  const hasSmartLock = Boolean(input.hasSmartLock);
  const gracePeriodDays = input.gracePeriodDays || 7;

  const generalClauses: TenancyClause[] = [
    {
      id: "1.",
      text: `The period of the tenancy is for ${periodLabel} from the start of this tenancy (${startDateFormatted} to ${endDateFormatted}).`,
    },
    {
      id: "2.",
      text: `The rent is ${monthlyRentFormatted} per month which will sum up to ${totalRentFormatted}. The Tenant agrees to pay the rent clear of all deductions at the times specified whether formally demanded or not, and the rent shall be paid in Cash or at the bank.`,
    },
    {
      id: "3.",
      text: `A deposit of ${depositFormatted} is required which shall be refunded to the Tenant upon the expiration of the tenancy agreement and shall be used to offset any damages caused by the Tenant. In the case where no deposit has been made, the deposit shall be deducted from the rent advance and the Tenancy Agreement shall end one month before expiration of the Tenancy Agreement.`,
    },
    {
      id: "4.",
      text: `The Tenant as named in this agreement (${tenantName}) must occupy the accommodation (${propertyDisplay}) only as his/her private residence. The accommodation must not be used for illegal or immoral purposes.`,
    },
    {
      id: "5.",
      text: "The Landlord is entitled to increase the rent at any time with at least three (3) months' notice of any rent increase given by the Landlord.",
    },
    {
      id: "6.",
      text: "The Landlord is entitled to inspect the apartment within every six (6) months.",
    },
    {
      id: "6.1",
      text: "Rent renewal payment is expected to be paid one (1) month before the rent actually expires.",
    },
  ];

  if (hasSmartLock) {
    generalClauses.push(
      {
        id: "6.2",
        text: `The door to the apartment automatically locks when the rent expires and the ${gracePeriodDays}-day grace period ends without renewal.`,
      },
      {
        id: "6.3",
        text: "The apartment door uses a personal entry code (PIN) for entry which is generated by management.",
      }
    );
  }

  const sections: TenancySection[] = [
    {
      clauses: generalClauses,
    },
    ...(hasSmartLock
      ? [
          {
            heading: "Electronic Door Lock & Room Access",
            clauses: [
              {
                id: "6.4",
                text: "Personal Entry Code & Confidentiality: Management generates a personal door PIN for the Tenant's room entry. The Tenant agrees to keep this PIN strictly private, not share it with unauthorized persons, and accept full responsibility for any temporary guest codes issued. If the Tenant suspects their PIN has been compromised, they must notify Management immediately for a reset.",
              },
              {
                id: "6.5",
                text: `Grace Period & Automatic Access Revocation: Upon rent expiration, the Tenant is granted a ${gracePeriodDays}-day grace period to complete renewal, during which reminders will be sent that room access will be lost soon. If renewal payment is not received by the end of the grace period, or if the tenancy is terminated or forfeited due to breach (including unpaid rent under Clause 11.1 or illegal activity under Clause 11), the Tenant's door PIN and remote room access will be automatically revoked and the door will remain locked until arrears or the matter is resolved. On the official move-out date, the door PIN expires automatically at 11:59 PM.`,
              },
              {
                id: "6.6",
                text: "No Tampering or Bypassing: The Tenant must not tamper with, dismantle, reset, reprogram, cover, paint over, remove batteries from, or attempt to bypass the electronic door lock or its sensors, and must not install extra padlocks, latches, or replacement locks without prior written consent from Management. Any physical damage, forced entry, or tampering with the lock unit will be repaired or replaced at the Tenant's sole cost and may be deducted from the security deposit under Clause 3.",
              },
              {
                id: "6.7",
                text: "Maintenance & Emergency Entry: The Tenant agrees to report any lock malfunction, keypad issue, or low-battery alert to Management promptly rather than forcing the door or attempting repairs. Management retains authorized emergency/master access strictly for urgent safety matters, repairs, or scheduled inspections in accordance with Clause 7.16.",
              },
            ],
          },
        ]
      : []),
    {
      heading: "Tenant's Obligations",
      clauses: [
        {
          id: "7.",
          text: "The Tenant covenants with the Landlord as follows:",
        },
        {
          id: "7.1",
          text: "The Tenant is solely liable for the payment of all charges for the supply of utilities (water, electricity, etc.) supplied to the property during the tenancy and to indemnify the Landlord in respect thereof.",
        },
        {
          id: "7.2",
          text: `The Tenant may use the water supply from the borehole provided by the Landlord at a monthly rate of ${boreholeWaterFormatted}, and the water provided is for domestic use only.`,
        },
        {
          id: "7.3",
          text: `All Tenants have to pay for the cleaning of the compound and surrounding areas of the property at a monthly rate of ${compoundCleaningFormatted}. This is compulsory for all Tenants without exception.`,
        },
        {
          id: "7.4",
          text: "Not to make any alteration to the Property. Not to change the internal or external colour of the Property without the prior consent of the Landlord, and not to suspend or affix to the ceilings, walls, or contents of the Property by any means whatsoever any pictures, posters, or other articles. The Tenant also agrees not to punch holes, drill, or put nails on any part of the Property without the consent of the Landlord.",
        },
        {
          id: "7.5",
          text: "The Tenant is not entitled to assign the tenancy, sub-let any part of the accommodation, take in lodgers or other paying guests, or otherwise part with possession of any part of the accommodation without the prior written permission of the Landlord.",
        },
        {
          id: "7.6",
          text: "Not to keep any animal, bird, or reptile on the Property without the consent of the Landlord.",
        },
        {
          id: "7.7",
          text: "Not to commit or allow members of the Tenant's household or visitors to commit any criminal offence, harassment, or threat of harassment, or interfere with the peace and comfort of or cause offence to any other Tenant.",
        },
        {
          id: "7.8",
          text: "Not to commit nuisance, intimidation, or physical, verbal, or written abuse against other Tenants.",
        },
        {
          id: "7.9",
          text: "Not to permit or suffer any television, hi-fi, radio, Wi-Fi, musical instrument, or other sound-producing equipment to be audible and cause nuisance or annoyance to other Tenants.",
        },
        {
          id: "7.10",
          text: "Not to make any duplicate keys to the Property nor add any new locks without the prior consent of the Landlord.",
        },
        {
          id: "7.11",
          text: "To make good all damage occasioned to the Property or any building of which the property forms part which arises:",
        },
        {
          id: "7.11.1",
          text: "Through the stopping up, bursting, overflowing, or leakage of any tap, bath, washbasin, lavatory, sink, cistern, heater, pipe fitting, or water apparatus due to the negligence of the Tenant.",
        },
        {
          id: "7.11.2",
          text: "Through the discharge into any of the drains or sewers serving the Property of any oil, grease, or other deleterious matter to the drainage system, and to reimburse to the Landlord all costs incurred in consequence.",
        },
        {
          id: "7.11.3",
          text: "To keep the interior of the Property (including the glass in the windows) during the tenancy in as good and clean a state of repair, condition, and decoration as the Property is at the commencement of the tenancy, and to make good all damages and breakages to the Property which may occur during the tenancy (fair wear and tear excepted).",
        },
        {
          id: "7.12",
          text: "The Tenant and those living with or visiting the Tenant will take responsible care not to cause or allow damage to be caused to the accommodation, decoration, fixtures, fittings, common parts, and the property of other Tenants.",
        },
        {
          id: "7.13",
          text: "Pounding of all kinds of food should be done at the designated areas provided at the forecourt/compound.",
        },
        {
          id: "7.14",
          text: "Drying of clothes or any kind of material should be done on the drying lines provided at the back of the Property. No drying of clothes or any materials should be done on the veranda pillars or in the verandas/porch.",
        },
        {
          id: "7.15",
          text: "No Tenant properties should be placed or stored in the veranda/porch. No cooking of any kind should be done in the veranda/porch.",
        },
        {
          id: "7.16",
          text: "To permit the Landlord and all persons authorized by the Landlord at all reasonable times to enter the Property for the purpose of examining the state of repair and decoration of the Property.",
        },
        {
          id: "7.17",
          text: "If the Tenant's goods or any goods belonging to members of the Tenant's household shall not have been removed from the Property when the tenancy ends, the Tenant shall pay to the Landlord damages at a rate equal to the Rent then payable for the Property until the Tenant shall have removed all such goods; and if any such goods remain in the Property the Landlord is not liable for the safekeeping of the Tenant's property and shall remove the goods and dispose of them as the Landlord/Landlord's Representative sees fit.",
        },
        {
          id: "7.18",
          text: "The apartment or room will be nicely painted and neatly cleaned and everything fixed before the Tenant moves in, and the Tenant is expected to leave the room in the same condition when packing out.",
        },
        {
          id: "7.19",
          text: "When the tenancy ends, to deliver to the Landlord all keys to the Property.",
        },
      ],
    },
    {
      heading: "Landlord's Obligations",
      clauses: [
        {
          id: "8.",
          text: "The Landlord agrees with the Tenant as follows:",
        },
        {
          id: "8.1",
          text: "That the Tenant paying the rent and performing the obligations on the part of the Tenant may enjoy the Property during the tenancy without unlawful interruption from the Landlord or any person claiming under or in trust for the Landlord.",
        },
      ],
    },
    {
      heading: "Termination by the Tenant",
      clauses: [
        {
          id: "9.",
          text: "If the Tenant requires terminating this agreement, the Tenant must give notice to the Landlord and the period of notice shall not be less than three (3) months.",
        },
        {
          id: "10.",
          text: "If the Tenant voluntarily decides to terminate the Tenancy Agreement before its expiration, the following options shall apply: (i) the Tenant may keep the apartment/room till the Tenancy period expires; (ii) he/she with the consent of the Landlord's Representative may bring in an acceptable replacement for the remainder of the Tenancy period; or (iii) allow the Landlord or the Landlord's Representative to rent out the apartment/room and refund the Tenant the rent for his/her remaining period. However, if the Tenancy period expires without either the Tenant or the Landlord/Landlord's Representative finding an acceptable replacement, then the Landlord's Representative is under NO obligation to refund the remaining rent.",
        },
        {
          id: "11.",
          text: "If the Tenant is found to have undertaken any illegal activity in contravention of the laws of Ghana or this Tenancy Agreement, the tenancy shall be terminated with immediate effect and the cost of rectifying the said illegality shall be borne by the Tenant.",
        },
      ],
    },
    {
      heading: "Forfeiture",
      clauses: [
        {
          id: "11.1",
          text: "If at any time any Rent payable under this agreement is outstanding for 14 days after becoming due (whether formally demanded or not), there shall be a breach by the Tenant of the obligations or other provisions of this agreement and the Landlord shall act as deemed fit.",
        },
        {
          id: "12.",
          text: "If the Landlord or Tenant is in material breach of any terms or conditions of the tenancy, either party is entitled to terminate the Tenancy Agreement.",
        },
      ],
    },
  ];

  return {
    title: "WUNKAT ENTERPRISE — Tenancy Agreement",
    landlordName,
    tenantName,
    propertyDisplay,
    startDateFormatted,
    endDateFormatted,
    periodLabel,
    monthlyRentFormatted,
    totalRentFormatted,
    depositFormatted,
    boreholeWaterFormatted,
    compoundCleaningFormatted,
    intro: `The Landlord (${landlordName}) grants and the Tenant (${tenantName}) accepts a tenancy of ${propertyDisplay} on the terms set out below:`,
    sections,
  };
}

