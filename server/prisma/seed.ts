// Seed script: puts starter data in the database.
// Run with: npm run db:seed
//
// Creates the demo account with 12 months of data, using the same code as the
// "Try demo" button. Running it again resets the demo account (no duplicates).
import { prisma } from '../src/lib/prisma.js';
import { startDemo } from '../src/services/demo.service.js';

async function main() {
  const demoUser = await startDemo();
  const transactionCount = await prisma.transaction.count({ where: { userId: demoUser.id } });
  console.log(`Seed done: demo user id=${demoUser.id} with ${transactionCount} transactions.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
