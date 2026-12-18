import 'dotenv/config';
import { prisma } from '../lib/prisma.js';

/**
 * Read-only dry-run audit script that inspects Supabase PostgreSQL for
 * duplicate MembershipPlan rows, duplicate Equipment names, duplicate Subscriptions,
 * or stale open AttendanceLog sessions without modifying any data.
 */
async function main(): Promise<void> {
  const [plans, equipment, subscriptions, staleOpenLogs] = await Promise.all([
    prisma.membershipPlan.findMany({
      select: { id: true, gymId: true, name: true, billingCycle: true, isActive: true },
    }),
    prisma.equipment.findMany({
      select: { id: true, gymId: true, name: true, category: true, qrCode: true },
    }),
    prisma.subscription.findMany({
      select: { id: true, userId: true, planId: true, createdAt: true, receiptNumber: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.attendanceLog.findMany({
      where: {
        checkOutTime: null,
        checkInTime: { lt: new Date(Date.now() - 3 * 60 * 60 * 1000) },
      },
      select: { id: true, gymId: true, userId: true, checkInTime: true },
    }),
  ]);

  // Check duplicate membership plans per (gymId, normalized name, billingCycle)
  const planBuckets = new Map<string, string[]>();
  for (const plan of plans) {
    const key = `${plan.gymId}::${plan.name.trim().toLowerCase()}::${plan.billingCycle}`;
    const list = planBuckets.get(key) ?? [];
    list.push(plan.id);
    planBuckets.set(key, list);
  }
  const duplicatePlans = Array.from(planBuckets.entries()).filter(([, ids]) => ids.length > 1);

  // Check duplicate equipment names per gym
  const equipBuckets = new Map<string, string[]>();
  for (const eq of equipment) {
    const key = `${eq.gymId}::${eq.name.trim().toLowerCase()}`;
    const list = equipBuckets.get(key) ?? [];
    list.push(eq.id);
    equipBuckets.set(key, list);
  }
  const duplicateEquipment = Array.from(equipBuckets.entries()).filter(
    ([, ids]) => ids.length > 1,
  );

  // Check rapid (<15s) same-(userId, planId) subscriptions
  const rapidSubPairs: Array<{ userId: string; planId: string; ids: string[] }> = [];
  for (let i = 1; i < subscriptions.length; i++) {
    const prev = subscriptions[i - 1]!;
    const curr = subscriptions[i]!;
    if (
      prev.userId === curr.userId &&
      prev.planId === curr.planId &&
      curr.createdAt.getTime() - prev.createdAt.getTime() < 15_000
    ) {
      rapidSubPairs.push({
        userId: curr.userId,
        planId: curr.planId,
        ids: [prev.id, curr.id],
      });
    }
  }

  console.log('=== GymSpottr Dry-Run Database Duplicacy Report (Read-Only) ===');
  console.log(`Total MembershipPlans inspected: ${plans.length}`);
  console.log(`Duplicate MembershipPlan groups: ${duplicatePlans.length}`);
  if (duplicatePlans.length > 0) console.log(duplicatePlans);

  console.log(`Total Equipment inspected: ${equipment.length}`);
  console.log(`Duplicate Equipment name groups: ${duplicateEquipment.length}`);
  if (duplicateEquipment.length > 0) console.log(duplicateEquipment);

  console.log(`Total Subscriptions inspected: ${subscriptions.length}`);
  console.log(`Rapid (<15s) duplicate subscription pairs: ${rapidSubPairs.length}`);
  if (rapidSubPairs.length > 0) console.log(rapidSubPairs);

  console.log(`Stale open AttendanceLogs (>3h): ${staleOpenLogs.length}`);
}

main()
  .catch((err) => {
    console.error('Dry-run audit failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
