import '../src/env.js';
import { PrismaClient } from '@prisma/client';
import { TEAMS, inningsStart } from '../src/simulator/teams.js';
if (!process.env.DATABASE_URL) {
  console.error('Seed stopped: set DATABASE_URL to your rotated Neon pooled connection string in the project-root .env.');
  process.exit(1);
}
const prisma = new PrismaClient();
const state = inningsStart({ innings: 1, cycle: 1, inningsId: 1 });
try { await prisma.$queryRaw`SELECT 1`; } catch (error) { console.error(`Seed stopped: database connection failed (${error.errorCode || error.code || error.name}). Check rotated DATABASE_URL and network access.`); await prisma.$disconnect(); process.exit(1); }
try {
  for (const [name, { id, shortName, players }] of Object.entries(TEAMS)) {
    await prisma.team.upsert({ where: { id }, update: {}, create: { id, name, shortName } });
    await prisma.player.createMany({ data: players.map((player, i) => ({ id: `${id}-${i + 1}`, name: player, teamId: id })), skipDuplicates: true });
  }
  await prisma.match.upsert({ where:{id:'demo'}, update:{}, create:{id:'demo',homeTeamId:'metro',awayTeamId:'harbour',state} });
  console.log('Demo match seeded.');
} catch(error) {
  console.error(`Seed stopped: database schema or connection unavailable (${error.errorCode || error.code || error.name}). Run npm run db:migrate first; verify Neon URLs if migration already succeeded.`);
  process.exitCode=1;
} finally { await prisma.$disconnect(); }
