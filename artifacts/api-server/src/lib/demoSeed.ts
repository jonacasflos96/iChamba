import { eq, inArray, sql } from "drizzle-orm";
import {
  db,
  demoClientsTable,
  demoSeedControlTable,
  quoteRequestsTable,
  ratingsTable,
  techniciansTable,
} from "@workspace/db";
import {
  demoClients,
  demoJobDescriptions,
  demoRatingSets,
  demoReviewComments,
  demoReviewDates,
  demoTechnicians,
} from "../data/demo-technicians";

const seedLockId = 584193721;

function earlierDate(date: string, days: number) {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
}

export async function seedDemoData(): Promise<void> {
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${seedLockId})`);

    await tx.insert(demoSeedControlTable)
      .values({ id: 1, enabled: true })
      .onConflictDoNothing({ target: demoSeedControlTable.id });
    const [control] = await tx.select({ enabled: demoSeedControlTable.enabled })
      .from(demoSeedControlTable)
      .where(eq(demoSeedControlTable.id, 1))
      .limit(1);
    if (!control?.enabled) return { seeded: false, technicians: 0 };

    const clientSeeds = demoTechnicians.flatMap((technician, technicianIndex) =>
      [0, 1, 2, 3].map((reviewIndex) => {
        const reviewDate = demoReviewDates[(technicianIndex + reviewIndex) % demoReviewDates.length];
        return {
          demoKey: `${technician.demoKey}-client-${reviewIndex + 1}`,
          firstName: demoClients[(technicianIndex * 4 + reviewIndex) % demoClients.length],
          zone: technician.zone,
          isDemo: true,
          createdAt: new Date(`${reviewDate}T12:00:00.000Z`),
        };
      }),
    );

    await tx.insert(demoClientsTable).values(clientSeeds).onConflictDoUpdate({
      target: demoClientsTable.demoKey,
      set: {
        zone: sql`excluded.zone`,
      },
    });
    const clients = await tx.select({
      id: demoClientsTable.id,
      demoKey: demoClientsTable.demoKey,
    }).from(demoClientsTable)
      .where(inArray(demoClientsTable.demoKey, clientSeeds.map((client) => client.demoKey)));
    const clientsByKey = new Map(clients.map((client) => [client.demoKey, client.id]));

    const technicianSeeds = demoTechnicians.map((technician) => ({
      ownerId: null,
      firstName: technician.firstName,
      trade: technician.trade,
      zone: technician.zone,
      whatsappPhone: "0000000000",
      yearsExperience: technician.yearsExperience,
      startingPriceMxn: technician.startingPriceMxn,
      description: technician.description,
      status: "Verified",
      identityVerified: technician.identityVerified,
      portraitUrl: `/api/storage/public-objects/${technician.imageKey}.jpg`,
      serviceTags: technician.serviceTags,
      availability: technician.availability,
      responseTime: technician.responseTime,
      isDemo: true,
      demoKey: technician.demoKey,
      demoCompletedJobs: technician.demoCompletedJobs,
    }));
    await tx.insert(techniciansTable).values(technicianSeeds).onConflictDoUpdate({
      target: techniciansTable.demoKey,
      set: {
        zone: sql`excluded.zone`,
        startingPriceMxn: sql`excluded.starting_price_mxn`,
        identityVerified: sql`excluded.identity_verified`,
        portraitUrl: sql`excluded.portrait_url`,
        serviceTags: sql`excluded.service_tags`,
        availability: sql`excluded.availability`,
        responseTime: sql`excluded.response_time`,
        demoCompletedJobs: sql`excluded.demo_completed_jobs`,
      },
    });

    const techRows = await tx.select({
      id: techniciansTable.id,
      demoKey: techniciansTable.demoKey,
    }).from(techniciansTable)
      .where(inArray(techniciansTable.demoKey, demoTechnicians.map((technician) => technician.demoKey)));
    const techniciansByKey = new Map(techRows.map((technician) => [technician.demoKey, technician.id]));

    const reviewSeeds = demoTechnicians.flatMap((technician, technicianIndex) => {
      const technicianId = techniciansByKey.get(technician.demoKey);
      if (technicianId == null) return [];
      const comments = demoReviewComments[technician.trade];
      const descriptions = demoJobDescriptions[technician.trade];
      const ratingSet = demoRatingSets[technicianIndex % demoRatingSets.length];
      return [0, 1, 2, 3].map((reviewIndex) => {
        const clientDemoKey = `${technician.demoKey}-client-${reviewIndex + 1}`;
        const reviewDate = demoReviewDates[(technicianIndex + reviewIndex) % demoReviewDates.length];
        const demoClientId = clientsByKey.get(clientDemoKey);
        if (demoClientId == null) {
          throw new Error(`Missing seeded demo client: ${clientDemoKey}`);
        }
        return {
          requestKey: `${technician.demoKey}-request-${reviewIndex + 1}`,
          ratingKey: `${technician.demoKey}-rating-${reviewIndex + 1}`,
          technicianId,
          demoClientId,
          clientFirstName: demoClients[(technicianIndex * 4 + reviewIndex) % demoClients.length],
          zone: technician.zone,
          repairDescription: descriptions[(technicianIndex + reviewIndex) % descriptions.length],
          preferredDate: earlierDate(reviewDate, 8),
          status: "Completed",
          isDemo: true,
          requestCreatedAt: new Date(`${earlierDate(reviewDate, 5)}T12:00:00.000Z`),
          ratingCreatedAt: new Date(`${reviewDate}T12:00:00.000Z`),
          stars: ratingSet[reviewIndex],
          comment: comments[(technicianIndex * 2 + reviewIndex) % comments.length],
        };
      });
    });

    await tx.insert(quoteRequestsTable).values(reviewSeeds.map((review) => ({
      technicianId: review.technicianId,
      clientId: null,
      demoClientId: review.demoClientId ?? null,
      clientFirstName: review.clientFirstName,
      zone: review.zone,
      repairDescription: review.repairDescription,
      preferredDate: review.preferredDate,
      status: review.status,
      ratingTokenHash: null,
      isDemo: review.isDemo,
      demoKey: review.requestKey,
      createdAt: review.requestCreatedAt,
    }))).onConflictDoUpdate({
      target: quoteRequestsTable.demoKey,
      set: {
        zone: sql`excluded.zone`,
      },
    });

    const requests = await tx.select({
      id: quoteRequestsTable.id,
      demoKey: quoteRequestsTable.demoKey,
    }).from(quoteRequestsTable)
      .where(inArray(quoteRequestsTable.demoKey, reviewSeeds.map((review) => review.requestKey)));
    const requestsByKey = new Map(requests.map((request) => [request.demoKey, request.id]));

    await tx.insert(ratingsTable).values(reviewSeeds.flatMap((review) => {
      const quoteRequestId = requestsByKey.get(review.requestKey);
      if (quoteRequestId == null) return [];
      return [{
        quoteRequestId,
        technicianId: review.technicianId,
        stars: review.stars,
        comment: review.comment,
        isDemo: true,
        demoKey: review.ratingKey,
        createdAt: review.ratingCreatedAt,
      }];
    })).onConflictDoNothing();

    return { seeded: true, technicians: techRows.length };
  });

  if (result.seeded) {
    console.info(`[iChamba] Demo data is ready (${result.technicians} technician profiles).`);
  } else {
    console.info("[iChamba] Demo data seeding is disabled.");
  }
}
