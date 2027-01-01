import * as dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function triggerDemo() {
  try {
    // Parse arguments: milestone (50, 75, 90, expired) and optional email
    const milestoneArg = process.argv[2] || 'expired';
    const targetEmail = process.argv[3]; 

    console.log(`\n🛠️  Preparing Demo State for: ${milestoneArg.toUpperCase()}`);

    // Dynamically import to ensure env variables are loaded first
    const { connectToDatabase } = await import('../src/config/DbConnect');
    const mongoose = (await import('mongoose')).default;
    const Lease = (await import('../src/models/lease')).default;
    const User = (await import('../src/models/user')).default;
    await import('../src/models/listing'); // Ensure Listing is registered for populate

    await connectToDatabase();

    // 1. Find User/Lease
    let lease;
    if (targetEmail) {
      const user = await User.findOne({ email: targetEmail });
      if (!user) {
        console.error(`❌ User ${targetEmail} not found. Please check the email.`);
        process.exit(1);
      }
      lease = await Lease.findOne({ userId: user._id })
        .sort({ createdAt: -1 })
        .populate('listingId', 'title')
        .populate('userId', 'email name');
    } else {
      // Auto-select the most relevant lease (Active, Pending Verification, or Expired) if no email is provided
      lease = await Lease.findOne({
        status: { $in: ['Active', 'Pending_Verification', 'Awaiting_Admin_Approval', 'Expired'] },
      })
        .sort({ createdAt: -1 })
        .populate('listingId', 'title')
        .populate('userId', 'email name');
        
      if (lease) {
         console.log(`ℹ️  No email provided. Auto-selected lease for ${lease.userId?.email || 'Unknown'} (Status: ${lease.status})`);
      }
    }

    if (!lease) {
      console.error(`❌ No lease found to target. Ensure there is at least one lease in the DB.`);
      process.exit(1);
    }

    const now = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    // Calculate total lease duration to realistically shift the dates
    const durationMs = lease.endDate && lease.startDate 
      ? (lease.endDate.getTime() - lease.startDate.getTime())
      : (365 * 24 * 60 * 60 * 1000);

    // Initialize reminders object if it doesn't exist
    if (!lease.reminders) lease.reminders = {};

    switch (milestoneArg) {
      case 'movein':
      case 'pre-movein': {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);

        lease.startDate = tomorrow;
        lease.endDate = new Date(tomorrow.getTime() + (durationMs > 0 ? durationMs : 365 * 24 * 60 * 60 * 1000));
        lease.status = 'Active';
        break;
      }
      case '50':
        if (!lease.reminders.milestone1) lease.reminders.milestone1 = {};
        lease.reminders.milestone1.triggerDate = yesterday;
        lease.reminders.milestone1.sent = false;
        
        // Shift dates so we are exactly at 50%
        lease.startDate = new Date(now.getTime() - (durationMs * 0.5));
        lease.endDate = new Date(now.getTime() + (durationMs * 0.5));
        lease.status = 'Active';
        break;
      case '75':
        if (!lease.reminders.milestone2) lease.reminders.milestone2 = {};
        lease.reminders.milestone2.triggerDate = yesterday;
        lease.reminders.milestone2.sent = false;
        
        // Shift dates so we are exactly at 75%
        lease.startDate = new Date(now.getTime() - (durationMs * 0.75));
        lease.endDate = new Date(now.getTime() + (durationMs * 0.25));
        lease.status = 'Active';
        break;
      case '90':
        if (!lease.reminders.milestone3) lease.reminders.milestone3 = {};
        lease.reminders.milestone3.triggerDate = yesterday;
        lease.reminders.milestone3.sent = false;
        
        // Shift dates so we are exactly at 90%
        lease.startDate = new Date(now.getTime() - (durationMs * 0.90));
        lease.endDate = new Date(now.getTime() + (durationMs * 0.10));
        lease.status = 'Active';
        break;
      case 'expired':
      default:
        // Ensure status is Active so the check-subscriptions cron query { status: 'Active' } processes it
        lease.status = 'Active';
        lease.endDate = yesterday;
        lease.startDate = new Date(yesterday.getTime() - durationMs); // Keep total duration same
        
        if (!lease.reminders.expired) lease.reminders.expired = {};
        lease.reminders.expired.triggerDate = yesterday;
        lease.reminders.expired.sent = false;
        break;
    }

    await lease.save();
    console.log(`✅ Lease for "${lease.listingId.title}" updated in DB for milestone: ${milestoneArg}.`);

    if (milestoneArg === 'movein' || milestoneArg === 'pre-movein') {
      console.log(`\n🎉 Move-In Demo State Prepared!`);
      console.log(` - Tenant: ${lease.userId.name} (${lease.userId.email})`);
      console.log(` - Property: ${lease.listingId.title}`);
      console.log(` - Lease start date set to TOMORROW: ${lease.startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`);
      console.log(`\n💡 Open the user dashboard to observe:`);
      console.log(` • Badge: 'Move-In Pending' / 'Starting Tomorrow'`);
      console.log(` • Smart Lock PIN: 'Available on Move-In' (Locked, masked on server)`);
      console.log(` • Remote Unlock: Disabled ('Active on Move-in')`);
      console.log(` • Guest Passes: Hidden until move-in\n`);
      await mongoose.disconnect();
      process.exit(0);
    }

    // 3. Trigger the Cron Route Automatically
    console.log("🚀 Triggering the check-subscriptions cron job...");
    
    const API_URL = "http://localhost:3000/api/cron/check-subscriptions";
    const CRON_SECRET = process.env.CRON_SECRET_KEY || "";

    try {
      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${CRON_SECRET}`
        }
      });

      const rawText = await response.text();
      let data: any = rawText;
      try {
        data = JSON.parse(rawText);
      } catch {}

      if (response.ok) {
        console.log("🎉 Cron job executed successfully!");
        console.log("Response:", data);
        console.log("\n💡 Demo instructions:");
        console.log(" - Check the user's email inbox for the reminder/expiry email.");
        if (milestoneArg === 'expired') {
          console.log(" - The lease status is now 'Expired'.");
          console.log(" - Any Smart Lock PINs for this tenant have been wiped.");
        }
      } else {
        console.error(`❌ Cron job failed (HTTP ${response.status}). Server responded with:`, data);
      }
    } catch(e: any) {
        console.log("⚠️ Could not reach the Next.js API.");
        console.log(`   Ensure your Next.js server is running (npm run dev) on port 3000.`);
        console.log(`   Error Details: ${e.message}`);
    }

    await mongoose.disconnect();
    process.exit(0);

  } catch (error) {
    console.error("❌ An error occurred:", error);
    process.exit(1);
  }
}

triggerDemo();
