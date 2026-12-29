import { NextResponse } from "next/server";
import crypto from "crypto";
import { connectToDatabase } from "@/config/DbConnect";
import Transaction from "@/models/transaction";
import Lease from "@/models/lease";
import Listing from "@/models/listing";
import User from "@/models/user";
import mongoose from "mongoose";
import { sendEmail } from "@/lib/resend";
import React from "react";
import PaymentReceiptEmail from "@/components/email/payment-reciept-mail";
import RenewalConfirmationEmail from "@/components/email/renewal-confirmation-mail";
import SmartLock from "@/models/smartlock";
import { calculateListingSecurityDeposit, calculateMilestones } from "@/lib/lease-utils";
import { createTemporaryPin, deleteTemporaryPin } from "@/lib/tuya";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-paystack-signature");

    if (!signature) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Verify Paystack Signature
    const hash = crypto
      .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY as string)
      .update(rawBody)
      .digest("hex");

    if (hash !== signature) {
      console.warn("[WEBHOOK SECURITY] Invalid Paystack signature.");
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const event = JSON.parse(rawBody);
    if (event.event !== "charge.success") {
      return new NextResponse("OK", { status: 200 }); // Ignore other events
    }

    const { reference, amount, metadata, currency, id, channel, fees, paid_at } = event.data;
    const amountPaidInGhs = amount / 100;
    const paystackFee = fees ? fees / 100 : 0;
    
    // Safety check - Did we already process this?
    await connectToDatabase();
    const existingTx = await Transaction.findOne({ reference });
    if (existingTx && existingTx.status === "Success") {
      return new NextResponse("Already processed", { status: 200 });
    }

    // =========================================================================
    // FLOW 1: LEASE RENEWAL
    // =========================================================================
    if (metadata?.isRenewal && metadata?.leaseId) {
      const existingLease = await Lease.findById(metadata.leaseId).populate("listingId");
      if (!existingLease || !existingLease.listingId) {
        console.error(`[WEBHOOK ERROR] Renewal Lease ${metadata.leaseId} not found.`);
        return new NextResponse("Lease not found", { status: 404 });
      }

      const rentDuration = metadata?.rentDuration || 1;
      const roomType = existingLease.listingId.roomType || "Empty";
      const listingType = existingLease.listingId.listingType || existingLease.listingId.propertyId?.type || "Rent";
      const isRent = listingType !== "Sale" && listingType !== "For_Sale";

      const basePrice = existingLease.listingId.price || 0;
      const serverExpectedPrice = isRent ? basePrice * rentDuration : basePrice;

      if (amountPaidInGhs < serverExpectedPrice - 1) {
        console.error(`[WEBHOOK SECURITY] Underpayment! Paid: ${amountPaidInGhs}, Owed: ${serverExpectedPrice}`);
        return new NextResponse("Partial payment", { status: 400 });
      }

      const now = new Date();
      const currentEndDate = existingLease.endDate ? new Date(existingLease.endDate) : now;
      const baseDateForExtension = currentEndDate > now ? currentEndDate : now;
      const newEndDate = new Date(baseDateForExtension);

      if (isRent) {
        if (roomType === "Furnished") {
          newEndDate.setDate(newEndDate.getDate() + rentDuration);
        } else {
          newEndDate.setMonth(newEndDate.getMonth() + rentDuration);
        }
      } else {
        newEndDate.setFullYear(newEndDate.getFullYear() + 1);
      }

      const newDynamicReminders = calculateMilestones(baseDateForExtension, newEndDate);

      const dbSession = await mongoose.startSession();
      let duplicateTx = false;
      await dbSession.withTransaction(async () => {
        const txCheck = await Transaction.findOne({ reference }).session(dbSession);
        if (txCheck && txCheck.status === "Success") {
          duplicateTx = true;
          return;
        }

        existingLease.endDate = newEndDate;
        existingLease.reminders = newDynamicReminders;
        if (existingLease.status === "Expired") existingLease.status = "Active";
        await existingLease.save({ session: dbSession });

        await Transaction.create([{
          userId: existingLease.userId,
          listingId: existingLease.listingId._id,
          leaseId: existingLease._id,
          amount: amountPaidInGhs,
          currency: currency || "GHS",
          paymentPurpose: "Lease_Renewal",
          reference,
          transactionReference: reference,
          paystackTransactionId: id.toString(),
          channel: channel || "card",
          paystackFee,
          status: "Success",
          paidAt: new Date(paid_at),
        }], { session: dbSession });
      });
      await dbSession.endSession();

      if (duplicateTx) {
        return new NextResponse("Already processed", { status: 200 });
      }

      // Refresh Tuya smart lock PIN validity to match the renewed endDate
      try {
        const leaseWithPin = await Lease.findById(existingLease._id).select("+smartLockPin +smartLockPinId");
        const lock =
          (await SmartLock.findOne({ listingId: existingLease.listingId._id })) ||
          (existingLease.listingId.propertyId
            ? await SmartLock.findOne({ propertyId: existingLease.listingId.propertyId, listingId: null })
            : null);

        if (lock?.tuyaDeviceId && leaseWithPin?.smartLockPin) {
          if (leaseWithPin.smartLockPinId) {
            try {
              await deleteTemporaryPin(lock.tuyaDeviceId, leaseWithPin.smartLockPinId);
            } catch {}
          }
          const pinResult = await createTemporaryPin({
            deviceId: lock.tuyaDeviceId,
            pin: leaseWithPin.smartLockPin,
            name: `Tenant_${existingLease._id.toString().slice(-4)}`,
            effectiveTime: Date.now(),
            invalidTime: newEndDate.getTime(),
          });
          if (pinResult?.id) {
            await Lease.findByIdAndUpdate(existingLease._id, { smartLockPinId: pinResult.id.toString() });
          }
        }
      } catch (pinRefreshErr) {
        console.error("[NON-FATAL] Failed to extend Tuya PIN validity on renewal:", pinRefreshErr);
      }

      // Send Renewal Email
      const user = await User.findById(existingLease.userId).select("email");
      if (user?.email) {
        sendEmail({
          to: user.email,
          subject: `Lease Renewal Confirmed: ${existingLease.listingId.title}`,
          react: React.createElement(RenewalConfirmationEmail, {
            propertyTitle: existingLease.listingId.title,
            newEndDate: newEndDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
          }),
        }).catch((err) => console.error("[NON-FATAL] Failed to send renewal email via webhook:", err));
      }
      return new NextResponse("OK", { status: 200 });
    }

    // =========================================================================
    // FLOW 2: INITIAL LEASE (UPFRONT RENT)
    // =========================================================================
    if (metadata?.isInitialLease && metadata?.listingId) {
      const listing = await Listing.findById(metadata.listingId);
      if (!listing) return new NextResponse("Listing not found", { status: 404 });
      if (listing.status === "Rented") return new NextResponse("Already rented", { status: 400 });

      const startDate = new Date(metadata.selectedMoveInDate || Date.now());
      const endDate = new Date(startDate);
      
      const roomType = listing.roomType || "Empty";
      const rentDuration = metadata?.rentDuration || (roomType === "Furnished" ? 1 : 3);
      const isRent = listing.listingType !== "For_Sale";
      const basePrice = listing.price || 0;
      const securityDeposit = calculateListingSecurityDeposit(listing);
      const serverExpectedPrice = isRent ? basePrice * rentDuration + securityDeposit : basePrice;

      if (amountPaidInGhs < serverExpectedPrice - 1) {
        console.error(`[WEBHOOK SECURITY] Initial Lease Underpayment! Paid: ${amountPaidInGhs}, Owed: ${serverExpectedPrice}`);
        return new NextResponse("Partial payment", { status: 400 });
      }

      if (isRent) {
        if (roomType === "Furnished") {
          endDate.setDate(endDate.getDate() + rentDuration);
        } else {
          endDate.setMonth(endDate.getMonth() + rentDuration);
        }
      } else {
        endDate.setFullYear(endDate.getFullYear() + 1);
      }

      const dynamicReminders = calculateMilestones(startDate, endDate);
      const userId = metadata.userId;

      const dbSession = await mongoose.startSession();
      let newLeaseId = null;
      let duplicateTx = false;
      await dbSession.withTransaction(async () => {
        const txCheck = await Transaction.findOne({ reference }).session(dbSession);
        if (txCheck && txCheck.status === "Success") {
          duplicateTx = true;
          return;
        }

        const typedSignature = metadata?.signature || "Pre-Signed";
        const timestamp = new Date();
        const signaturePayload = `${metadata.listingId}:${userId}:${typedSignature}:Webhook-IP:Webhook-UserAgent:${timestamp.toISOString()}`;
        const documentHash = crypto.createHash("sha256").update(signaturePayload).digest("hex");

        const newLease = await Lease.create([{
          listingId: metadata.listingId,
          userId: userId,
          totalRentAmount: amountPaidInGhs,
          startDate,
          endDate,
          reminders: dynamicReminders,
          status: "Awaiting_Admin_Approval",
          signatureAudit: {
            isSigned: true,
            signedAt: timestamp,
            ipAddress: "Webhook-IP",
            userAgent: "Webhook-UserAgent",
            typedName: typedSignature,
            documentHash: documentHash,
          },
        }], { session: dbSession });
        
        newLeaseId = newLease[0]._id;

        await Transaction.create([{
          userId,
          listingId: metadata.listingId,
          leaseId: newLeaseId,
          amount: amountPaidInGhs,
          currency: currency || "GHS",
          paymentPurpose: "Upfront_Rent",
          reference,
          transactionReference: reference,
          paystackTransactionId: id.toString(),
          channel: channel || "card",
          paystackFee,
          status: "Success",
          paidAt: new Date(paid_at),
        }], { session: dbSession });

        listing.status = "Rented";
        await listing.save({ session: dbSession });
      });
      await dbSession.endSession();

      if (duplicateTx) {
        return new NextResponse("Already processed", { status: 200 });
      }

      // Send Receipt Email
      const user = await User.findById(userId).select("email");
      if (user?.email) {
        sendEmail({
          to: user.email,
          subject: `Payment Confirmed: ${listing.title}`,
          react: React.createElement(PaymentReceiptEmail, {
            propertyTitle: listing.title,
            amount: amountPaidInGhs,
            reference,
          }),
        }).catch((err) => console.error("[NON-FATAL] Failed to send receipt via webhook:", err));
      }
      return new NextResponse("OK", { status: 200 });
    }

    return new NextResponse("Unhandled Event", { status: 200 });
  } catch (error: any) {
    console.error("[WEBHOOK FATAL ERROR]:", error.message);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
