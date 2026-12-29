'use server';

import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/config/DbConnect';
import SmartLock from '@/models/smartlock';
import AccessLog from '@/models/accesslog';
import { getDevicesByUser } from '@/lib/tuya';
import { getSession } from '@/lib/session';

async function requireAdminOrManager() {
  const session = await getSession();
  if (!session?.userId || !['Admin', 'Manager'].includes(session.role)) {
    throw new Error('Unauthorized access attempt.');
  }
  return session;
}

/**
 * Syncs all devices from the Tuya Cloud and saves new ones to the database.
 */
export async function syncLocksFromCloud() {
  try {
    await requireAdminOrManager();
    await connectToDatabase();
    
    // Clean up any legacy development mock locks
    await SmartLock.deleteMany({
      $or: [
        { tuyaDeviceId: { $regex: /_mock_/i } },
        { name: { $regex: /\(Mock/i } }
      ]
    });

    // Fetch all real devices from Tuya Cloud across all configured accounts
    const tuyaDevices = await getDevicesByUser();
    
    let newLocksAdded = 0;

    // Loop through each device and add/update DB
    for (const device of tuyaDevices) {
      // Parse Tuya status array if available
      let batteryLevel = 'high';
      let batteryPercentage = null;
      let lockState = 'unknown';
      let doorState = 'unknown';

      if (Array.isArray(device.status)) {
        for (const stat of device.status) {
          if (stat.code === 'residual_electricity' || stat.code === 'battery_percentage') {
            const val = Number(stat.value);
            if (!isNaN(val)) {
              batteryPercentage = val;
              batteryLevel = val <= 20 ? 'low' : 'high';
            }
          } else if (stat.code === 'battery_state') {
            batteryLevel = stat.value;
          } else if (stat.code === 'doorcontact_state') {
            doorState = (stat.value === 'open' || stat.value === true) ? 'open' : 'closed';
          } else if (stat.code === 'closed_opened_status' || stat.code === 'open_close_status' || stat.code === 'lock_state') {
            lockState = (stat.value === 'unlocked' || stat.value === 'open' || stat.value === true) ? 'unlocked' : 'locked';
          }
        }
      }

      const existing = await SmartLock.findOne({ tuyaDeviceId: device.id });
      
      if (!existing) {
        await SmartLock.create({
          tuyaDeviceId: device.id,
          name: device.name,
          status: device.online ? 'unassigned' : 'offline',
          batteryLevel,
          batteryPercentage,
          lockState,
          doorState
        });
        newLocksAdded++;
      } else {
        // Update existing lock with fresh telemetry from Tuya
        await SmartLock.updateOne({ _id: existing._id }, { 
          $set: {
            batteryLevel,
            batteryPercentage,
            lockState,
            doorState,
            status: existing.status === 'unassigned' && device.online ? 'unassigned' : (device.online ? 'online' : 'offline'),
            // optionally auto-update name if it's unassigned
            ...(existing.status === 'unassigned' && existing.name !== device.name ? { name: device.name } : {})
          }
        });
      }
    }

    revalidatePath('/admin/smartlocks');
    return { success: true, message: `Synced successfully. ${newLocksAdded} new locks found.` };
  } catch (error: any) {
    console.error('Failed to sync Tuya locks:', error);
    return { success: false, error: error.message || 'Failed to sync locks' };
  }
}

/**
 * Renames a lock in the database.
 */
export async function renameSmartLock(lockId: string, newName: string) {
  try {
    await requireAdminOrManager();
    await connectToDatabase();
    await SmartLock.findByIdAndUpdate(lockId, { name: newName });
    revalidatePath('/admin/smartlocks');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: 'Failed to rename lock' };
  }
}

/**
 * Assigns a smart lock to a specific property or listing.
 */
export async function assignLockToProperty(lockId: string, propertyId: string, listingId?: string) {
  try {
    await requireAdminOrManager();
    await connectToDatabase();

    const lock = await SmartLock.findByIdAndUpdate(
      lockId,
      { 
        propertyId,
        listingId: listingId || null,
        status: 'online'
      },
      { new: true }
    );

    if (!lock) throw new Error('Lock not found');

    revalidatePath('/admin/properties');
    return { success: true, lock: JSON.parse(JSON.stringify(lock)) };
  } catch (error: any) {
    console.error('Failed to assign lock:', error);
    return { success: false, error: error.message || 'Failed to assign lock' };
  }
}

/**
 * Gets all unassigned locks for the admin dropdown.
 */
export async function getUnassignedLocks() {
  try {
    await requireAdminOrManager();
    await connectToDatabase();
    const locks = await SmartLock.find({ status: 'unassigned' }).lean();
    return { success: true, locks: JSON.parse(JSON.stringify(locks)) };
  } catch (error: any) {
    return { success: false, error: 'Failed to fetch unassigned locks' };
  }
}

/**
 * Remotely unlocks a smart lock for emergency access.
 */
export async function remoteUnlockAction(tuyaDeviceId: string) {
  try {
    const session = await requireAdminOrManager();
    const { remoteUnlock } = await import('@/lib/tuya');
    await connectToDatabase();
    await remoteUnlock(tuyaDeviceId);
    
    const lock = await SmartLock.findOne({ tuyaDeviceId });
    if (lock) {
      await AccessLog.create({
        lockId: lock._id,
        propertyId: lock.propertyId,
        action: 'REMOTE_UNLOCK',
        actorId: session.userId,
        actorType: 'Admin',
        performedBy: 'Admin'
      });
    }

    revalidatePath('/admin/smartlocks');
    revalidatePath('/admin/manage/tenants');
    return { success: true, message: 'Door unlocked successfully.' };
  } catch (error: any) {
    console.error('Failed to remote unlock:', error);
    return { success: false, error: error.message || 'Failed to unlock door' };
  }
}

/**
 * Generates a short-lived temporary PIN for vendors/maintenance.
 */
export async function generateVendorPinAction(tuyaDeviceId: string, hoursValid: number = 2, customName?: string) {
  try {
    const session = await requireAdminOrManager();
    const { createTemporaryPin } = await import('@/lib/tuya');
    
    // Generate a random 7 digit PIN
    const generatedPin = Array.from(crypto.getRandomValues(new Uint8Array(7)))
      .map(n => (n % 10).toString())
      .join('');
      
    const effectiveTime = Date.now();
    const invalidTime = effectiveTime + (hoursValid * 60 * 60 * 1000);

    await connectToDatabase();
    
    const name = customName || `Vendor_${Math.floor(Math.random() * 1000)}`;
    const result = await createTemporaryPin({
      deviceId: tuyaDeviceId,
      pin: generatedPin,
      name,
      effectiveTime,
      invalidTime
    });

    const lock = await SmartLock.findOne({ tuyaDeviceId });
    if (lock) {
      lock.activeTempPins.push({
        pinId: result?.id?.toString() || Math.random().toString(),
        name,
        pinMasked: `***${generatedPin.slice(-4)}`,
        validFrom: new Date(effectiveTime),
        expiresAt: new Date(invalidTime)
      });
      await lock.save();

      await AccessLog.create({
        lockId: lock._id,
        propertyId: lock.propertyId,
        action: 'TEMP_PIN_CREATED',
        actorId: session.userId,
        actorType: 'Admin',
        performedBy: 'Admin', 
        metadata: { targetName: name, expiresAt: new Date(invalidTime) }
      });
    }

    revalidatePath('/admin/manage/tenants');
    revalidatePath('/admin/smartlocks');
    return { success: true, pin: generatedPin, message: `Created vendor PIN valid for ${hoursValid} hours.` };
  } catch (error: any) {
    console.error('Failed to generate vendor PIN:', error);
    return { success: false, error: error.message || 'Failed to generate PIN' };
  }
}

/**
 * Resets a tenant's PIN (Revokes old Tuya PIN if tracked, creates new 1-year PIN, updates DB, logs, and emails tenant)
 */
export async function resetTenantPinAction(tuyaDeviceId: string, leaseId: string, sendNotification: boolean = true) {
  try {
    const session = await requireAdminOrManager();
    const { createTemporaryPin, deleteTemporaryPin } = await import('@/lib/tuya');
    await connectToDatabase();

    const Lease = (await import('@/models/lease')).default;
    const existingLease = await Lease.findById(leaseId)
      .select('+smartLockPinId')
      .populate('userId', 'email name')
      .populate('listingId', 'title');

    if (existingLease?.smartLockPinId) {
      try {
        await deleteTemporaryPin(tuyaDeviceId, existingLease.smartLockPinId);
      } catch (cleanupErr) {
        console.warn('Could not delete previous Tuya tenant PIN:', cleanupErr);
      }
    }
    
    // Cryptographically secure 7-digit PIN
    const generatedPin = Array.from(crypto.getRandomValues(new Uint8Array(7)))
      .map(n => (n % 10).toString())
      .join('');
      
    const effectiveTime = Date.now();
    const invalidTime = effectiveTime + (365 * 24 * 60 * 60 * 1000); // Valid for 1 year

    // 1. Sync to Tuya Hardware
    const pinResult = await createTemporaryPin({
      deviceId: tuyaDeviceId,
      pin: generatedPin,
      name: `Tenant_${leaseId.slice(-4)}`,
      effectiveTime,
      invalidTime
    });

    // 2. Update DB
    const lease = await Lease.findByIdAndUpdate(leaseId, {
      smartLockPin: generatedPin,
      smartLockPinId: pinResult?.id?.toString() || undefined,
    });

    const lock = await SmartLock.findOne({ tuyaDeviceId });
    if (lock && lease) {
      await AccessLog.create({
        lockId: lock._id,
        propertyId: lock.propertyId,
        action: 'PIN_RESET',
        actorId: session.userId,
        actorType: 'Admin',
        performedBy: 'Admin',
        metadata: { leaseId: lease._id }
      });
    }

    if (sendNotification && existingLease?.userId?.email && existingLease?.listingId?.title) {
      const { sendEmail } = await import('@/lib/resend');
      const LeaseActivationEmail = (await import('@/components/email/lease-activation-mail')).default;
      const React = await import('react');
      await sendEmail({
        to: existingLease.userId.email,
        subject: `Updated Room PIN: ${existingLease.listingId.title}`,
        react: React.createElement(LeaseActivationEmail, {
          pin: generatedPin,
          propertyTitle: existingLease.listingId.title,
          userName: existingLease.userId.name,
        }),
      }).catch((err) => console.error('Failed to send PIN reset email:', err));
    }
    
    revalidatePath('/admin/manage/tenants');
    revalidatePath('/admin/smartlocks');
    revalidatePath('/admin/manage/access-control');
    return { success: true, pin: generatedPin, message: 'Tenant PIN reset successfully.' };
  } catch (error: any) {
    console.error('Failed to reset tenant PIN:', error);
    return { success: false, error: error.message || 'Failed to reset PIN' };
  }
}

/**
 * Revokes a tenant's smart lock PIN during move-out / lease termination.
 */
export async function revokeTenantPinAction(tuyaDeviceId: string, leaseId: string) {
  try {
    const session = await requireAdminOrManager();
    const { deleteTemporaryPin } = await import('@/lib/tuya');
    await connectToDatabase();

    const Lease = (await import('@/models/lease')).default;
    const lease = await Lease.findById(leaseId).select('+smartLockPinId');
    if (lease?.smartLockPinId) {
      await deleteTemporaryPin(tuyaDeviceId, lease.smartLockPinId);
    }

    await Lease.findByIdAndUpdate(leaseId, {
      $unset: { smartLockPin: 1, smartLockPinId: 1 },
    });

    const lock = await SmartLock.findOne({ tuyaDeviceId });
    if (lock) {
      await AccessLog.create({
        lockId: lock._id,
        propertyId: lock.propertyId,
        action: 'PIN_REVOKED',
        actorId: session.userId,
        actorType: 'Admin',
        performedBy: 'Admin',
        metadata: { leaseId: lease?._id || leaseId },
      });
    }

    revalidatePath('/admin/manage/tenants');
    revalidatePath('/admin/smartlocks');
    revalidatePath('/admin/manage/access-control');
    return { success: true, message: 'Tenant PIN revoked successfully.' };
  } catch (error: any) {
    console.error('Failed to revoke tenant PIN:', error);
    return { success: false, error: error.message || 'Failed to revoke tenant PIN' };
  }
}

/**
 * Revokes a temporary vendor PIN manually before it expires.
 */
export async function revokeTemporaryPinAction(tuyaDeviceId: string, pinId: string) {
  try {
    const session = await requireAdminOrManager();
    const { deleteTemporaryPin } = await import('@/lib/tuya');
    await connectToDatabase();

    // 1. Delete from hardware
    await deleteTemporaryPin(tuyaDeviceId, pinId);

    // 2. Remove from DB & log
    const lock = await SmartLock.findOne({ tuyaDeviceId });
    if (lock) {
      // Find the pin details before removing
      const pinIndex = lock.activeTempPins.findIndex((p: any) => p.pinId === pinId);
      if (pinIndex !== -1) {
        const pinDetails = lock.activeTempPins[pinIndex];
        
        lock.activeTempPins.splice(pinIndex, 1);
        await lock.save();

        await AccessLog.create({
          lockId: lock._id,
          propertyId: lock.propertyId,
          action: 'PIN_REVOKED',
          actorId: session.userId,
          actorType: 'Admin',
          performedBy: 'Admin',
          metadata: { targetName: pinDetails.name }
        });
      }
    }

    revalidatePath('/admin/manage/tenants');
    revalidatePath('/admin/smartlocks');
    return { success: true, message: 'Temporary PIN revoked successfully.' };
  } catch (error: any) {
    console.error('Failed to revoke PIN:', error);
    return { success: false, error: error.message || 'Failed to revoke PIN' };
  }
}

export async function getLockAuditLogs(lockId: string) {
  try {
    await requireAdminOrManager();
    await connectToDatabase();
    const logs = await AccessLog.find({ lockId })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('actorId', 'name email profilePicture role phone')
      .lean();
      
    // Transform documents for safe client serialization
    return {
      success: true,
      logs: logs.map((log: any) => ({
        _id: log._id.toString(),
        lockId: log.lockId.toString(),
        propertyId: log.propertyId ? log.propertyId.toString() : null,
        action: log.action,
        actorType: log.actorType,
        actorId: log.actorId ? {
          _id: log.actorId._id.toString(),
          name: log.actorId.name,
          email: log.actorId.email,
          profilePicture: log.actorId.profilePicture,
          role: log.actorId.role,
          phone: log.actorId.phone
        } : null,
        performedBy: log.performedBy,
        metadata: log.metadata,
        createdAt: log.createdAt ? log.createdAt.toISOString() : new Date().toISOString(),
      }))
    };
  } catch (error: any) {
    console.error('Error fetching audit logs:', error);
    return { success: false, error: error.message || 'Failed to fetch logs' };
  }
}

/**
 * Deletes a single smart lock from the database while preserving historical access logs.
 */
export async function deleteSmartLockAction(lockId: string) {
  try {
    await requireAdminOrManager();
    await connectToDatabase();

    const lock = await SmartLock.findById(lockId);
    if (!lock) {
      return { success: false, error: 'Smart lock not found.' };
    }

    await SmartLock.findByIdAndDelete(lockId);

    revalidatePath('/admin/smartlocks');
    revalidatePath('/admin/properties');
    revalidatePath('/admin/manage/tenants');
    revalidatePath('/admin/manage/access-control');

    return { success: true, message: `Smart lock "${lock.name}" deleted. Historical audit logs were preserved.` };
  } catch (error: any) {
    console.error('Failed to delete smart lock:', error);
    return { success: false, error: error.message || 'Failed to delete smart lock' };
  }
}

/**
 * Clears all smart locks from the database while preserving historical access logs.
 */
export async function clearAllSmartLocksAction() {
  try {
    await requireAdminOrManager();
    await connectToDatabase();

    const result = await SmartLock.deleteMany({});

    revalidatePath('/admin/smartlocks');
    revalidatePath('/admin/properties');
    revalidatePath('/admin/manage/tenants');
    revalidatePath('/admin/manage/access-control');

    return {
      success: true,
      deletedCount: result.deletedCount,
      message: `Cleared ${result.deletedCount} smart lock${result.deletedCount === 1 ? '' : 's'}. Historical audit logs were preserved.`
    };
  } catch (error: any) {
    console.error('Failed to clear all smart locks:', error);
    return { success: false, error: error.message || 'Failed to clear smart locks' };
  }
}

