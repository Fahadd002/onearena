import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomUUID } from 'crypto';
import { hashPassword } from 'better-auth/crypto';
import prisma from '../../shared/prisma';
import {
  UserStatus,
  UserRole,
  FixedPeriod,
  PaymentMethod,
  ChargeMode,
} from '../../generated/prisma/enums';

const CATEGORIES = [
  '⚽ Football',
  '🏏 Cricket',
  '🏸 Badminton',
  '🏐 Volleyball',
  '🥅 Futsal',
  '🎾 Tennis',
  '🏀 Basketball',
  '🏑 Hockey',
];

const FACILITIES = [
  '🚗 Parking',
  '🚿 Shower',
  '🚻 Changing Room',
  '🪑 Seating Area',
  '💡 Floodlights',
  '💧 Drinking Water',
  '🧑‍⚕️ First Aid',
  '🔒 Locker',
  '📺 Viewing Area',
  '🧹 Cleaning Service',
  '🛡️ Security',
  '🏆 Equipment Rental',
  '⚽ Sports Equipment',
];

const GATEWAY_CHARGES = [
  {
    paymentMethod: PaymentMethod.SSL_COMMERZ,
    chargeMode: ChargeMode.P,
    chargeValue: 2.5,
  },
];

const SUBSCRIPTION_PLANS = [
  {
    name: '🥈 Silver',
    tierLevel: 1,
    maxTurfs: 3,
    isFreeTrialAllowed: true,
    freeTrialDuration: 14,
    active: true,
    prices: [
      { period: FixedPeriod.MONTHLY, price: 1999 },
      { period: FixedPeriod.QUARTERLY, price: 5499 },
      { period: FixedPeriod.HALF_YEARLY, price: 9999 },
      { period: FixedPeriod.YEARLY, price: 19999 },
    ],
    features: [],
  },
  {
    name: '🥇 Gold',
    tierLevel: 2,
    maxTurfs: 10,
    isFreeTrialAllowed: true,
    freeTrialDuration: 14,
    active: true,
    prices: [
      { period: FixedPeriod.MONTHLY, price: 4999 },
      { period: FixedPeriod.QUARTERLY, price: 13499 },
      { period: FixedPeriod.HALF_YEARLY, price: 24999 },
      { period: FixedPeriod.YEARLY, price: 49999 },
    ],
    features: [],
  },
  {
    name: '💎 Platinum',
    tierLevel: 3,
    maxTurfs: 50,
    isFreeTrialAllowed: true,
    freeTrialDuration: 14,
    active: true,
    prices: [
      { period: FixedPeriod.MONTHLY, price: 9999 },
      { period: FixedPeriod.QUARTERLY, price: 26999 },
      { period: FixedPeriod.HALF_YEARLY, price: 49999 },
      { period: FixedPeriod.YEARLY, price: 99999 },
    ],
    features: [],
  },
];

const DATA_PATH = path.resolve(
  process.cwd(),
  'src/data/bangladesh-locations/bd_locations.json',
);

interface DatasetArea {
  id: number;
  code: string;
  name: string;
  bnName: string;
  slug: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
}

interface DatasetThana {
  id: number;
  code: string;
  name: string;
  bnName: string;
  slug: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
  type: 'upazila' | 'thana';
  parentUpazilaId?: string;
  areas: DatasetArea[];
}

interface DatasetDistrict {
  id: number;
  code: string;
  name: string;
  bnName: string;
  slug: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
  upazilas: DatasetThana[];
}

interface DatasetDivision {
  id: number;
  code: string;
  name: string;
  bnName: string;
  slug: string;
  isActive: boolean;
  districts: DatasetDistrict[];
}

interface Dataset {
  version: string;
  generatedAt: string;
  country: { id: number; code: string; name: string; bnName: string };
  divisions: DatasetDivision[];
}

function dedupAreas(areas: DatasetArea[]): DatasetArea[] {
  const seen = new Set<string>();
  const result: DatasetArea[] = [];
  for (const area of areas) {
    const key = area.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(area);
  }
  return result;
}

async function createOrUpdateUser(
  email: string,
  data: {
    name: string;
    role: UserRole;
    status: UserStatus;
    emailVerified: boolean;
    needPasswordChange: boolean;
  }
) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return prisma.user.update({ where: { email }, data });
  }
  return prisma.user.create({ data: { email, ...data } });
}

async function createOrUpdateAccount(userId: string, password: string) {
  const existing = await prisma.account.findFirst({ where: { userId } });
  const hashedPassword = await hashPassword(password);
  if (existing) {
    return prisma.account.update({
      where: { id: existing.id },
      data: {
        accountId: userId,
        providerId: 'credential',
        issuer: 'local:credential',
        password: hashedPassword,
      },
    });
  }
  return prisma.account.create({
    data: {
      id: randomUUID(),
      userId,
      accountId: userId,
      providerId: 'credential',
      issuer: 'local:credential',
      password: hashedPassword,
    },
  });
}

async function createSession(userId: string) {
  const token = randomBytes(32).toString('hex');
  return prisma.session.create({
    data: {
      id: randomUUID(),
      token,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      userId,
      ipAddress: '127.0.0.1',
      userAgent: 'SeedScript/1.0',
    },
  });
}

export async function seedLocations() {
  try {
    console.log('📖 Reading Bangladesh locations dataset...');
    let raw: string;
    try {
      raw = fs.readFileSync(DATA_PATH, 'utf-8');
    } catch (err) {
      if (err instanceof Error && 'code' in err && err.code === 'ENOENT') {
        console.warn(`Location dataset not found at ${DATA_PATH}; skipping locations and preserving existing records.`);
        return;
      }
      throw err;
    }
    const data: Dataset = JSON.parse(raw);

    console.log(`📊 Found ${data.divisions.length} divisions in dataset`);

    // Clear existing location data for idempotent seeding
    await prisma.area.deleteMany();
    await prisma.thana.deleteMany();
    await prisma.district.deleteMany();
    await prisma.division.deleteMany();

    let divCount = 0;
    let distCount = 0;
    let thanaCount = 0;
    let areaCount = 0;
    let areaSkipCount = 0;

    for (const division of data.divisions) {
      if (!division.name || !division.name.trim()) {
        console.log(`  ⚠️  Skipping division without name:`, division);
        continue;
      }
      const districtsCreate = division.districts
          .filter((d) => d.name && d.name.trim())
          .map((district) => {
        const thanasCreate = district.upazilas
          .filter((thana) => thana.name && thana.name.trim())
          .map((thana) => {
            const areas = dedupAreas(thana.areas.filter((a) => a.name && a.name.trim()));
            areaSkipCount += thana.areas.length - areas.length;
            areaCount += areas.length;
            thanaCount++;
            return {
              code: thana.code,
              name: thana.name,
              bnName: thana.bnName,
              slug: thana.slug,
              postalCode: thana.postalCode,
              latitude: thana.latitude,
              longitude: thana.longitude,
              isActive: thana.isActive,
              type: thana.type,
              parentUpazilaId: null,
              areas: {
                create: areas.map((area) => ({
                  code: area.code,
                  name: area.name,
                  bnName: area.bnName,
                  slug: area.slug,
                  postalCode: area.postalCode,
                  latitude: area.latitude,
                  longitude: area.longitude,
                  isActive: area.isActive,
                })),
              },
            };
          });
        distCount++;
        return {
          code: district.code,
          name: district.name,
          bnName: district.bnName,
          slug: district.slug,
          postalCode: district.postalCode,
          latitude: district.latitude,
          longitude: district.longitude,
          isActive: district.isActive,
          thanas: {
            create: thanasCreate,
          },
        };
      });

      await prisma.division.create({
        data: {
          code: division.code,
          name: division.name,
          bnName: division.bnName,
          slug: division.slug,
          isActive: division.isActive,
          districts: {
            create: districtsCreate,
          },
        },
      });
      divCount++;

      console.log(`  ✓ ${division.name} (${division.districts.length} districts)`);
    }

    console.log('\n✅ Seed complete:');
    console.log(`   Divisions: ${divCount}`);
    console.log(`   Districts: ${distCount}`);
    console.log(`   Thanas/Upazilas: ${thanaCount}`);
    console.log(`   Areas: ${areaCount} (skipped ${areaSkipCount} duplicates)`);
  } catch (err) {
    console.error('❌ Location seed failed:', err);
    throw err;
  }
}

async function seed() {
  try {
    console.log('🌱 Seeding all data...');

    // ----- Categories -----
    console.log('📂 Seeding categories...');
    for (const name of CATEGORIES) {
      await prisma.turfCategory.upsert({
        where: { name },
        update: {},
        create: { name },
      });
      console.log(`  ✓ ${name}`);
    }

    // ----- Facilities -----
    console.log('🏗️ Seeding facilities...');
    for (const name of FACILITIES) {
      await prisma.facility.upsert({
        where: { name },
        update: {},
        create: { name },
      });
      console.log(`  ✓ ${name}`);
    }

    // ----- Bangladesh Locations -----
    await seedLocations();

    // ----- Subscription Plans -----
    console.log('💳 Seeding subscription plans...');
    for (const planData of SUBSCRIPTION_PLANS) {
      const { prices, features, ...plan } = planData;
      const existingPlan = await prisma.subscriptionPlan.findUnique({
        where: { name: plan.name },
      });

      let planRecord;
      if (existingPlan) {
        planRecord = await prisma.subscriptionPlan.update({
          where: { name: plan.name },
          data: plan,
        });
      } else {
        planRecord = await prisma.subscriptionPlan.create({ data: plan });
      }
      console.log(`  ✓ ${plan.name}`);

      for (const price of prices) {
        await prisma.subscriptionPrice.upsert({
          where: {
            planId_period: {
              planId: planRecord.id,
              period: price.period,
            },
          },
          update: { price: price.price },
          create: {
            planId: planRecord.id,
            period: price.period,
            price: price.price,
          },
        });
      }
    }

    // ----- Gateway Charges -----
    console.log('💳 Seeding gateway charges...');
    for (const charge of GATEWAY_CHARGES) {
      const existingCharge = await prisma.gatewayCharge.findFirst({
        where: { paymentMethod: charge.paymentMethod },
      });

      if (existingCharge) {
        await prisma.gatewayCharge.update({
          where: { id: existingCharge.id },
          data: {
            chargeMode: charge.chargeMode,
            chargeValue: charge.chargeValue,
          },
        });
      } else {
        await prisma.gatewayCharge.create({ data: charge });
      }
      console.log(`  ✓ ${charge.paymentMethod} (${charge.chargeMode} ${charge.chargeValue})`);
    }

    // ----- Super Admin -----
    const superAdmin = await createOrUpdateUser('super@admin.com', {
      name: 'Super Admin',
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      needPasswordChange: false,
    });
    await createOrUpdateAccount(superAdmin.id, 'Open@1234');
    await createSession(superAdmin.id);
    console.log('✓ Super admin (super@admin.com / Open@1234)');

    // ----- Demo User -----
    const demoUser = await createOrUpdateUser('user@gmail.com', {
      name: 'Demo User',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      needPasswordChange: false,
    });
    await createOrUpdateAccount(demoUser.id, 'Open@1234');
    await createSession(demoUser.id);
    console.log('✓ Demo user (user@gmail.com / Open@1234)');

    // ----- Owner -----
    const owner = await createOrUpdateUser('owner@gmail.com', {
      name: 'Demo Owner',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      needPasswordChange: false,
    });

    await createOrUpdateAccount(owner.id, 'Open@1234');
    await createSession(owner.id);

    console.log('✓ Owner (owner@gmail.com / Open@1234)');

  } catch (err) {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  void seed();
}
