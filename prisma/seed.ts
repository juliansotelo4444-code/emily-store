import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { DEFAULT_CONFIG, DEFAULT_PRODUCTS, DEFAULT_SLIDES } from '../server/data/defaults.js';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  await prisma.storeConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      noticeText: DEFAULT_CONFIG.noticeText,
      noticeActive: DEFAULT_CONFIG.noticeActive,
      whatsappPhone: DEFAULT_CONFIG.whatsappPhone,
    },
  });

  const existingSlides = await prisma.carouselSlide.count();
  if (existingSlides === 0) {
    await prisma.carouselSlide.createMany({
      data: DEFAULT_SLIDES.map((s) => ({
        imageUrl: s.imageUrl,
        title: s.title,
        subtitle: s.subtitle,
        order: s.order,
      })),
    });
    console.log(`Seeded ${DEFAULT_SLIDES.length} carousel slides.`);
  }

  const existingProducts = await prisma.product.count();
  if (existingProducts === 0) {
    await prisma.product.createMany({
      data: DEFAULT_PRODUCTS.map((p) => ({
        name: p.name,
        price: p.price,
        artist: p.artist,
        category: p.category,
        imageUrl: p.imageUrl,
        sizes: p.sizes,
        observations: p.observations,
        inStock: p.inStock,
        isNew: p.isNew,
      })),
    });
    console.log(`Seeded ${DEFAULT_PRODUCTS.length} products.`);
  }

  console.log('Database seed completed.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
