/**
 * Creates the site's "Products" menu sections and their categories, in the design's order.
 * Idempotent: a section or category that already exists (same name, case-insensitive) isn't
 * duplicated; an existing category is only given its section if it has none. Nothing is deleted
 * and no other category is touched. New categories start active and without products.
 *
 *   node --env-file=.env scripts/db/menu-sections.mjs
 *   # Production (the image has `pg` but not this folder):
 *   docker exec -i trebol-api node --input-type=module - < menu-sections.mjs
 */
import pg from 'pg';

const MENU = [
  ['Roses', ['Fresh-Cut Roses', 'Garden Roses', 'Spray Roses', 'Preserved Roses']],
  ['Flowers', ['Alstroemerias', 'Aster', 'Bells of Ireland', 'Carnations', 'Ranunculus', 'Strawflowers']],
  ['Fillers', ["Baby's Breath", 'Craspedias', 'Dianthus Green Ball', 'Hypericum Berry', 'Solidago', 'Statice']],
  ['Greenery', ['Eucalyptus', 'Leather Leaf', 'Ruscus']],
  ['Tinted Roses', ['Painted Roses', 'Splash & Glitter', 'Tinted Bunches']],
  ['Bouquets', ['Single Rose Bouquet', '3 Roses Bouquet', '6 Roses Bouquet', 'Dozen Roses Bouquet']],
];

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL is missing');

const client = new pg.Client({ connectionString: DATABASE_URL });
await client.connect();
const counts = { sectionsCreated: 0, categoriesCreated: 0, categoriesAssigned: 0, categoriesKept: 0 };
try {
  await client.query('begin');
  for (const [sectionIndex, [sectionName, categoryNames]] of MENU.entries()) {
    let { rows: [section] } = await client.query(
      'select cat_sec_id as id from category_sections where lower(cat_sec_name) = lower($1)',
      [sectionName],
    );
    if (!section) {
      ({ rows: [section] } = await client.query(
        'insert into category_sections (cat_sec_name, cat_sec_position) values ($1, $2) returning cat_sec_id as id',
        [sectionName, sectionIndex],
      ));
      counts.sectionsCreated++;
      console.log(`+ section ${sectionName}`);
    }
    for (const [position, name] of categoryNames.entries()) {
      const { rows: [existing] } = await client.query(
        'select cat_id as id, cat_cat_sec_id as "sectionId" from categories where lower(cat_name) = lower($1)',
        [name],
      );
      if (!existing) {
        await client.query(
          'insert into categories (cat_name, cat_cat_sec_id, cat_position) values ($1, $2, $3)',
          [name, section.id, position],
        );
        counts.categoriesCreated++;
        console.log(`  + ${sectionName} › ${name}`);
      } else if (!existing.sectionId) {
        await client.query(
          'update categories set cat_cat_sec_id = $1, cat_position = $2, cat_updated_at = now() where cat_id = $3',
          [section.id, position, existing.id],
        );
        counts.categoriesAssigned++;
        console.log(`  ~ ${sectionName} › ${name} (existing, now in this section)`);
      } else {
        counts.categoriesKept++;
      }
    }
  }
  await client.query('commit');
  console.log(counts);
} catch (error) {
  await client.query('rollback');
  throw error;
} finally {
  await client.end();
}
