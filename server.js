const express = require("express");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { Pool } = require("pg");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");
const zlib = require("zlib");


function applyCleanPhotoArchive() {
  const archivePath = path.join(__dirname, "ateres_clean_tablecloth_photo_update.zip");
  if (!fs.existsSync(archivePath)) return;

  const zip = fs.readFileSync(archivePath);
  const allowedRoot = path.resolve(__dirname, "public", "inventory");
  const allowedPrefix = allowedRoot + path.sep;
  const minEocdSize = 22;
  let eocd = -1;

  // Locate the ZIP end-of-central-directory record. The central directory
  // contains the real sizes, so archives using data descriptors are supported.
  for (let i = zip.length - minEocdSize; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Photo archive has no valid ZIP directory.");

  const diskNumber = zip.readUInt16LE(eocd + 4);
  const centralDisk = zip.readUInt16LE(eocd + 6);
  const entriesOnDisk = zip.readUInt16LE(eocd + 8);
  const entryCount = zip.readUInt16LE(eocd + 10);
  const centralSize = zip.readUInt32LE(eocd + 12);
  let offset = zip.readUInt32LE(eocd + 16);

  if (diskNumber || centralDisk || entriesOnDisk !== entryCount) {
    throw new Error("Multi-disk photo archives are not supported.");
  }
  if (entryCount === 0xffff || centralSize === 0xffffffff || offset === 0xffffffff) {
    throw new Error("ZIP64 photo archives are not supported.");
  }
  if (offset + centralSize > eocd) throw new Error("Photo archive directory is incomplete.");

  let written = 0;
  for (let index = 0; index < entryCount; index++) {
    if (offset + 46 > zip.length || zip.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error("Photo archive contains an invalid directory entry.");
    }

    const flags = zip.readUInt16LE(offset + 8);
    const method = zip.readUInt16LE(offset + 10);
    const compressedSize = zip.readUInt32LE(offset + 20);
    const uncompressedSize = zip.readUInt32LE(offset + 24);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const localOffset = zip.readUInt32LE(offset + 42);
    const entryEnd = offset + 46 + nameLength + extraLength + commentLength;
    if (entryEnd > zip.length) throw new Error("Photo archive directory entry is incomplete.");

    const rawName = zip.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    offset = entryEnd;

    const fileName = rawName.replace(/\\/g, "/");
    if (!fileName.startsWith("public/inventory/") || fileName.endsWith("/")) continue;
    if (!/\.(jpe?g|png|webp)$/i.test(fileName)) continue;

    const target = path.resolve(__dirname, fileName);
    if (target !== allowedRoot && !target.startsWith(allowedPrefix)) {
      throw new Error("Photo archive contains an unsafe file path.");
    }
    if (flags & 0x01) throw new Error("Encrypted photo archive entries are not supported.");
    if (localOffset + 30 > zip.length || zip.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error("Photo archive contains an invalid local file header.");
    }

    const localNameLength = zip.readUInt16LE(localOffset + 26);
    const localExtraLength = zip.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > zip.length) throw new Error("Photo archive contains an incomplete image.");

    const compressed = zip.subarray(dataStart, dataEnd);
    let contents;
    if (method === 0) contents = compressed;
    else if (method === 8) contents = zlib.inflateRawSync(compressed);
    else throw new Error("Photo archive uses an unsupported compression method.");

    if (contents.length !== uncompressedSize) {
      throw new Error("An image in the photo archive failed its size check.");
    }

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
    written++;
  }

  if (!written) throw new Error("Photo archive contained no inventory images.");
  console.log("Applied " + written + " clean tablecloth photos and swatches.");
}

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DATABASE_URL = process.env.DATABASE_URL;

if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12 || !SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error("Set ADMIN_PASSWORD (at least 12 characters) and SESSION_SECRET (at least 32 characters).");
  process.exit(1);
}
if (!DATABASE_URL) {
  console.error("Set DATABASE_URL to your Neon PostgreSQL connection string.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});
pool.on("error", err => console.error("Unexpected PostgreSQL pool error:", err.message));

const seedItems = [["White/Gold Speckled","Tablecloths","Patterns","White / Gold","Buffet","White / Gold · Patterns. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","4","Please handle with care and return in good condition."],["White Sequin","Tablecloths","Sequin","White","Round","White · Sequin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","6","Please handle with care and return in good condition."],["White Threaded Sequin","Tablecloths","Sequin","White","Round","White · Sequin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","12","Please handle with care and return in good condition."],["White Terylene","Tablecloths","Terylene","White","Round","White · Terylene. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","10","Please handle with care and return in good condition."],["White Chiffon Runners","Tablecloths","Runners","White","Runner","White · Runners. Runner style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","10","Please handle with care and return in good condition."],["White Rose Runners","Tablecloths","Runners","White","Runner","White · Runners. Runner style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","8","Please handle with care and return in good condition."],["Blue/Grey/Cream Stripe Organza","Tablecloths","Organza","Blue / Grey / Cream","Round + Buffet","Blue / Grey / Cream · Organza. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","18","Please handle with care and return in good condition."],["Black/Cream Givenchy Lace","Tablecloths","Lace","Black / Cream","Round + Buffet","Black / Cream · Lace. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","20","Please handle with care and return in good condition."],["Silver Pinch","Tablecloths","Textured","Silver","Round + Buffet","Silver · Textured. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","15","Please handle with care and return in good condition."],["Silver Sequin","Tablecloths","Sequin","Silver","Round + Buffet","Silver · Sequin. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","16","Please handle with care and return in good condition."],["Silver Brocade","Tablecloths","Brocade","Silver","Tablet + Buffet","Silver · Brocade. Tablet + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","11","Please handle with care and return in good condition."],["Silver/White Chain","Tablecloths","Patterns","Silver / White","Round + Buffet","Silver / White · Patterns. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","20","Please handle with care and return in good condition."],["White and Beige Geo","Tablecloths","Patterns","White / Beige","Buffet","White / Beige · Patterns. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","9","Please handle with care and return in good condition."],["Gold & Cream Stripe Organza","Tablecloths","Organza","Gold / Cream","Buffet","Gold / Cream · Organza. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","15","Please handle with care and return in good condition."],["Cream/Gold Marble Reversible","Tablecloths","Reversible","Cream / Gold","Round + Buffet","Cream / Gold · Reversible. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","7","Please handle with care and return in good condition."],["Green Damask","Tablecloths","Damask","Green","Buffet","Green · Damask. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","2","Please handle with care and return in good condition."],["Raw Burlap","Tablecloths","Burlap","Natural","Runner + Buffet","Natural · Burlap. Runner + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","9","Please handle with care and return in good condition."],["Gold Burlap","Tablecloths","Burlap","Gold","Buffet","Gold · Burlap. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","12","Please handle with care and return in good condition."],["Sage with Gold Embroidery","Tablecloths","Embroidered","Sage / Gold","Buffet","Sage / Gold · Embroidered. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","10","Please handle with care and return in good condition."],["Black/Gold Givenchy Lace","Tablecloths","Lace","Black / Gold","Round + Buffet","Black / Gold · Lace. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","16","Please handle with care and return in good condition."],["Gold/Silver/Black Splatter","Tablecloths","Patterns","Gold / Silver / Black","Buffet","Gold / Silver / Black · Patterns. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","8","Please handle with care and return in good condition."],["Black Crushed Velvet","Tablecloths","Velvet","Black","Round + Buffet","Black · Velvet. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","19","Please handle with care and return in good condition."],["Black & White Polka Dot","Tablecloths","Patterns","Black / White","Round + Buffet","Black / White · Patterns. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","20","Please handle with care and return in good condition."],["Half Moon Black Sequin","Tablecloths","Sequin","Black","Round + Buffet","Black · Sequin. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","15","Please handle with care and return in good condition."],["Black Terylene","Tablecloths","Terylene","Black","Buffet","Black · Terylene. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","6","Please handle with care and return in good condition."],["Hunter Green Satin","Tablecloths","Satin","Hunter Green","Round + Buffet","Hunter Green · Satin. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","6","Please handle with care and return in good condition."],["Hunter Green Sequin","Tablecloths","Sequin","Hunter Green","Round","Hunter Green · Sequin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","5","Please handle with care and return in good condition."],["Lime Green Satin","Tablecloths","Satin","Lime Green","Buffet","Lime Green · Satin. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","7","Please handle with care and return in good condition."],["Green Leaf","Tablecloths","Patterns","Green","Round","Green · Patterns. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","6","Please handle with care and return in good condition."],["Navy/White Stripe","Tablecloths","Patterns","Navy / White","Round + Buffet + Runner","Navy / White · Patterns. Round + Buffet + Runner style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","17","Please handle with care and return in good condition."],["Navy Velvet","Tablecloths","Velvet","Navy","Round + Buffet","Navy · Velvet. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","16","Please handle with care and return in good condition."],["Royal Blue Satin","Tablecloths","Satin","Royal Blue","Round","Royal Blue · Satin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","13","Please handle with care and return in good condition."],["Turquoise Pintuck","Tablecloths","Textured","Turquoise","Buffet","Turquoise · Textured. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","12","Please handle with care and return in good condition."],["Powder Blue Terylene","Tablecloths","Terylene","Powder Blue","Round","Powder Blue · Terylene. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","5","Please handle with care and return in good condition."],["Smokey Blue","Tablecloths","Solid","Smokey Blue","Round + Buffet","Smokey Blue · Solid. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","18","Please handle with care and return in good condition."],["Light Blue Crushed Velvet","Tablecloths","Velvet","Light Blue","Round","Light Blue · Velvet. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","9","Please handle with care and return in good condition."],["Blue & White Toile","Tablecloths","Patterns","Blue / White","Round + Buffet","Blue / White · Patterns. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","10","Please handle with care and return in good condition."],["Light Blue Silver Metallic","Tablecloths","Metallic","Light Blue / Silver","Buffet","Light Blue / Silver · Metallic. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","4","Please handle with care and return in good condition."],["Sea Foam Circles","Tablecloths","Patterns","Sea Foam","Buffet","Sea Foam · Patterns. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","2","Please handle with care and return in good condition."],["Mint Green Terylene","Tablecloths","Terylene","Mint Green","Round","Mint Green · Terylene. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","8","Please handle with care and return in good condition."],["Purple Iridescent","Tablecloths","Iridescent","Purple","Round","Purple · Iridescent. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","8","Please handle with care and return in good condition."],["Purple Blossom","Tablecloths","Floral Prints","Purple","Round","Purple · Floral Prints. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","4","Please handle with care and return in good condition."],["Lavender Terylene","Tablecloths","Terylene","Lavender","Round","Lavender · Terylene. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","4","Please handle with care and return in good condition."],["Baby Pink Crushed Velvet","Tablecloths","Velvet","Baby Pink","Round + Buffet","Baby Pink · Velvet. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","6","Please handle with care and return in good condition."],["Blush Satin","Tablecloths","Satin","Blush","Round + Buffet","Blush · Satin. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","12","Please handle with care and return in good condition."],["Spring Blossom","Tablecloths","Floral Prints","Multicolor","Round + Buffet","Multicolor · Floral Prints. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","10","Please handle with care and return in good condition."],["Coral Satin","Tablecloths","Satin","Coral","Round","Coral · Satin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","7","Please handle with care and return in good condition."],["Fuchsia Pinch","Tablecloths","Textured","Fuchsia","Round + Runner","Fuchsia · Textured. Round + Runner style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900","16","Please handle with care and return in good condition."],["Gold Letters","Centrepieces","Decorative Letters","Gold","Letters","Gold · Decorative Letters. Letters style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","1","Please handle with care and return in good condition."],["Glass Gold Pyramid","Centrepieces","Sculptures","Gold / Glass","Pyramid","Gold / Glass · Sculptures. Pyramid style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","10","Please handle with care and return in good condition."],["White Eiffel Vase","Centrepieces","Vases","White","Tall Vase","White · Vases. Tall Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","13","Please handle with care and return in good condition."],["White Silk Florals","Centrepieces","Florals","White","Silk Arrangement","White · Florals. Silk Arrangement style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","21","Please handle with care and return in good condition."],["White Trees","Centrepieces","Trees","White","Small + Tall","White · Trees. Small + Tall style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","9","Please handle with care and return in good condition."],["Gold Mega Stemmed Cups","Centrepieces","Vases","Gold","Stemmed Cup","Gold · Vases. Stemmed Cup style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Silver Floral Chandeliers","Centrepieces","Chandeliers","Silver","Chandelier","Silver · Chandeliers. Chandelier style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["White Gold-Geo Vase","Centrepieces","Vases","White / Gold","Geometric Vase","White / Gold · Vases. Geometric Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","12","Please handle with care and return in good condition."],["Gold Circle Centerpiece","Centrepieces","Sculptures","Gold","Circle","Gold · Sculptures. Circle style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","7","Please handle with care and return in good condition."],["White Bud Vases","Centrepieces","Vases","White","Bud Vase","White · Vases. Bud Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","5","Please handle with care and return in good condition."],["Large Beige Donut Vases","Centrepieces","Vases","Beige","Donut Vase","Beige · Vases. Donut Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","9","Please handle with care and return in good condition."],["Glass Teardrop Bud Vases","Centrepieces","Vases","Clear Glass","Teardrop Vase","Clear Glass · Vases. Teardrop Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","12","Please handle with care and return in good condition."],["Clear Glass Bud Vases","Centrepieces","Vases","Clear Glass","Bud Vase","Clear Glass · Vases. Bud Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","28","Please handle with care and return in good condition."],["Navy Donut Vases","Centrepieces","Vases","Navy","Donut Vase","Navy · Vases. Donut Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","3","Please handle with care and return in good condition."],["White Donut Vases","Centrepieces","Vases","White","Donut Vase","White · Vases. Donut Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","8","Please handle with care and return in good condition."],["Gold Oversized Circle Vases","Centrepieces","Vases","Gold","Circle Vase","Gold · Vases. Circle Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Gold Hammered Vases","Centrepieces","Vases","Gold","Hammered Vase","Gold · Vases. Hammered Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Gold Ball Vases","Centrepieces","Vases","Gold","Ball Vase","Gold · Vases. Ball Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Gold Mosaic Vases","Centrepieces","Vases","Gold","Mosaic Vase","Gold · Vases. Mosaic Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Black Test Tube Vases","Centrepieces","Vases","Black","Test Tube Vase","Black · Vases. Test Tube Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","3","Please handle with care and return in good condition."],["Large Tulip Vases","Centrepieces","Vases","Clear Glass","Large Vase","Clear Glass · Vases. Large Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["White Large Rose Balls","Centrepieces","Florals","White","Rose Ball","White · Florals. Rose Ball style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Gold Wireframe Glass Vase","Centrepieces","Vases","Gold / Glass","Wireframe Vase","Gold / Glass · Vases. Wireframe Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Gold Wood Hexagons","Centrepieces","Geometric Decor","Gold / Wood","Hexagon","Gold / Wood · Geometric Decor. Hexagon style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","12","Please handle with care and return in good condition."],["Tall Glass/Gold Pillar Candle Holders","Centrepieces","Candle Holders","Gold / Glass","Pillar","Gold / Glass · Candle Holders. Pillar style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","6","Please handle with care and return in good condition."],["Gold Claw Tea Light Holder","Centrepieces","Candle Holders","Gold","Tea Light","Gold · Candle Holders. Tea Light style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","8","Please handle with care and return in good condition."],["Black Pillar Candle Holders","Centrepieces","Candle Holders","Black","Pillar","Black · Candle Holders. Pillar style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","9","Please handle with care and return in good condition."],["Black & Gold Candles","Centrepieces","Candles","Black / Gold","Pillar Candle","Black / Gold · Candles. Pillar Candle style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","6","Please handle with care and return in good condition."],["Black Candle Sticks","Centrepieces","Candle Holders","Black","Candlestick","Black · Candle Holders. Candlestick style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","18","Please handle with care and return in good condition."],["Ornate Candelabra","Centrepieces","Candelabras","Gold","Ornate","Gold · Candelabras. Ornate style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Crystal Candelabra","Centrepieces","Candelabras","Clear Crystal","Crystal","Clear Crystal · Candelabras. Crystal style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","6","Please handle with care and return in good condition."],["Gem Tealight Holder","Centrepieces","Candle Holders","Crystal","Tealight","Crystal · Candle Holders. Tealight style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","1","Please handle with care and return in good condition."],["Silver String Balls","Centrepieces","Decorative Orbs","Silver","Ball","Silver · Decorative Orbs. Ball style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","20","Please handle with care and return in good condition."],["Gold Semi Circle","Centrepieces","Sculptures","Gold","Semi Circle","Gold · Sculptures. Semi Circle style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Gold Statues","Centrepieces","Sculptures","Gold","Statue","Gold · Sculptures. Statue style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["White/Blue Wicker Carriage","Centrepieces","Themed Decor","White / Blue","Carriage","White / Blue · Themed Decor. Carriage style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","2","Please handle with care and return in good condition."],["Large Tefillin Box","Centrepieces","Themed Decor","Neutral","Decorative Box","Neutral · Themed Decor. Decorative Box style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","24","Please handle with care and return in good condition."],["Small Pink Rose Balls","Centrepieces","Florals","Pink","Rose Ball","Pink · Florals. Rose Ball style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","12","Please handle with care and return in good condition."],["White Rose Balls","Centrepieces","Florals","White","Rose Ball","White · Florals. Rose Ball style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","32","Please handle with care and return in good condition."],["Assorted Faux Flowers","Centrepieces","Florals","Assorted","Flower Stems","Assorted · Florals. Flower Stems style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","1","Please handle with care and return in good condition."],["White Feathers","Centrepieces","Florals & Feathers","White","Tall Feathers","White · Florals & Feathers. Tall Feathers style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","51","Please handle with care and return in good condition."],["Assorted Candles","Centrepieces","Candles","Assorted","Assorted","Assorted · Candles. Assorted style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","1","Please handle with care and return in good condition."],["LED Tea Lights","Centrepieces","Candle Holders","Warm White","LED Tealight","Warm White · Candle Holders. LED Tealight style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900","1","Please handle with care and return in good condition."]];

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS items (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Other',
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
      quantity_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
      instructions TEXT NOT NULL DEFAULT '',
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      subcategory TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '',
      shape TEXT NOT NULL DEFAULT '',
      swatch_url TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS requests (
      id BIGSERIAL PRIMARY KEY,
      item_id BIGINT NOT NULL REFERENCES items(id),
      borrower_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE items ADD COLUMN IF NOT EXISTS quantity_confirmed BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE items ADD COLUMN IF NOT EXISTS swatch_url TEXT NOT NULL DEFAULT '';
    ALTER TABLE items ADD COLUMN IF NOT EXISTS group_name TEXT NOT NULL DEFAULT '';
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS donation_amount NUMERIC(10,2);
    CREATE INDEX IF NOT EXISTS requests_item_dates_idx ON requests(item_id, start_date, end_date);
    CREATE INDEX IF NOT EXISTS requests_status_idx ON requests(status);
  `);
  const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM items");
  if (rows[0].count === 0) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const row of seedItems) {
        await client.query(
          "INSERT INTO items (name,category,subcategory,color,shape,description,image_url,quantity,instructions) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
          row
        );
      }
      await client.query("COMMIT");
      console.log("Seeded " + seedItems.length + " starter inventory listings.");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally { client.release(); }
  }
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  store: new PgSession({ pool, tableName: "user_sessions", createTableIfMissing: true }),
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const adminOnly = (req,res,next) => req.session && req.session.isAdmin ? next() : res.status(401).json({error:"Please log in to the admin dashboard."});
const validDate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const overlaps = (a,b,c,d) => a <= d && c <= b;

async function availability(itemId, start, end) {
  const itemResult = await pool.query("SELECT quantity,quantity_confirmed FROM items WHERE id=$1 AND active=TRUE", [itemId]);
  if (!itemResult.rows.length) return { available:false, nextAvailable:null, message:"This item is not currently listed." };
  const item = itemResult.rows[0];
  if (!item.quantity_confirmed) return { available:false, nextAvailable:null, message:"The Gemach is confirming the quantity for this item. Please contact the Gemach before requesting it." };
  const result = await pool.query("SELECT start_date::text,end_date::text FROM requests WHERE item_id=$1 AND status IN ('approved','checked_out') ORDER BY start_date", [itemId]);
  const bookings = result.rows;
  let enough = true;
  const cursor = new Date(start+"T12:00:00Z"), last = new Date(end+"T12:00:00Z");
  for (let d = cursor; d <= last; d.setUTCDate(d.getUTCDate()+1)) {
    const day = d.toISOString().slice(0,10);
    const used = bookings.filter(b => b.start_date <= day && b.end_date >= day).length;
    if (used >= item.quantity) enough = false;
  }
  if (enough) return { available:true, nextAvailable:start, message:"This item appears available for your requested dates. Your request still needs admin approval." };
  const duration = Math.round((Date.parse(end)-Date.parse(start))/86400000);
  let candidate = new Date(start+"T12:00:00Z");
  for (let tries=0; tries<730; tries++) {
    const s = candidate.toISOString().slice(0,10);
    const eDate = new Date(candidate); eDate.setUTCDate(eDate.getUTCDate()+duration);
    const e = eDate.toISOString().slice(0,10);
    let free = true;
    for (let d = new Date(s+"T12:00:00Z"); d <= eDate; d.setUTCDate(d.getUTCDate()+1)) {
      const day = d.toISOString().slice(0,10);
      const used = bookings.filter(b => b.start_date <= day && b.end_date >= day).length;
      if (used >= item.quantity) { free=false; break; }
    }
    if (free) return { available:false, nextAvailable:s, message:`This item is unavailable for those dates. It is expected to be available starting ${s}.` };
    candidate.setUTCDate(candidate.getUTCDate()+1);
  }
  return { available:false, nextAvailable:null, message:"This item is unavailable for the foreseeable future. Please contact the Gemach." };
}

app.get("/api/items", async (req,res,next) => {
  try {
    const r = await pool.query("SELECT id,name,category,subcategory,color,shape,description,image_url,swatch_url,quantity,quantity_confirmed,instructions,group_name FROM items WHERE active=TRUE ORDER BY category,name");
    // Older database rows may not yet have swatch_url populated. Use the
    // checked-in inventory manifest as a safe read-only fallback so swatches
    // appear without requiring a separate admin import.
    const manifest = JSON.parse(await fs.promises.readFile(path.join(__dirname,"public","inventory.json"),"utf8"));
    const normalize = value => String(value||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
    const byImage = new Map(manifest.items.filter(x=>x.image_url).map(x=>[x.image_url,x.swatch_url || ""]));
    const byName = new Map(manifest.items.filter(x=>x.swatch_url).map(x=>[normalize(x.name),x.swatch_url]));
    res.json(r.rows.map(item=>({
      ...item,
      // The checked-in manifest is authoritative for known inventory photos,
      // including an intentionally blank swatch when no separate swatch exists.
      swatch_url: byImage.has(item.image_url) ? byImage.get(item.image_url) : (item.swatch_url || byName.get(normalize(item.name)) || "")
    })));
  } catch(e){next(e);}
});
app.get("/api/availability", async (req,res,next) => {
  try {
    const { itemId,start,end } = req.query;
    if (!itemId || !validDate(start) || !validDate(end) || end < start) return res.status(400).json({error:"Choose valid start and return dates."});
    res.json(await availability(Number(itemId),start,end));
  } catch(e){next(e);}
});
app.post("/api/requests", async (req,res,next) => {
  try {
    const {itemId,name,email="",phone="",donationAmount,startDate,endDate,notes=""} = req.body;
    const phoneDigits = String(phone).replace(/\D/g,"");
    const donation = Number(donationAmount);
    const emailValue = String(email||"").trim();
    if (!itemId || !name?.trim() || phoneDigits.length < 7 || (emailValue && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) || !Number.isFinite(donation) || donation < 1 || donation > 10000 || !validDate(startDate) || !validDate(endDate) || endDate < startDate)
      return res.status(400).json({error:"Please enter your name, a valid phone number, a donation of at least $1, and valid borrowing dates. Email is optional."});
    const item = await pool.query("SELECT id,quantity_confirmed FROM items WHERE id=$1 AND active=TRUE",[Number(itemId)]);
    if (!item.rows.length) return res.status(404).json({error:"That item is no longer listed."});
    if (!item.rows[0].quantity_confirmed) return res.status(409).json({error:"The Gemach is confirming the quantity for this item. Please contact the Gemach before requesting it."});
    const check = await availability(Number(itemId),startDate,endDate);
    if (!check.available) return res.status(409).json({error:check.message,nextAvailable:check.nextAvailable});
    const result = await pool.query("INSERT INTO requests (item_id,borrower_name,email,phone,start_date,end_date,notes,donation_amount) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
      [Number(itemId),name.trim().slice(0,120),emailValue.slice(0,200),String(phone).trim().slice(0,50),startDate,endDate,String(notes).slice(0,1000),donation.toFixed(2)]);
    res.status(201).json({ok:true,requestId:result.rows[0].id,message:"Your request has been sent. It is pending Gemach approval."});
  } catch(e){next(e);}
});
app.post("/api/requests/batch", async (req,res,next) => {
  const client = await pool.connect();
  try {
    const {itemIds,name,email="",phone="",donationAmount,startDate,endDate,notes=""} = req.body;
    const ids = [...new Set((Array.isArray(itemIds)?itemIds:[]).map(Number))];
    const phoneDigits = String(phone).replace(/\D/g,"");
    const donation = Number(donationAmount);
    const emailValue = String(email||"").trim();
    if (!ids.length || ids.length>10 || ids.some(id=>!Number.isSafeInteger(id)||id<1) ||
        !name?.trim() || phoneDigits.length<7 ||
        (emailValue && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) ||
        !Number.isFinite(donation) || donation<1 || donation>10000 ||
        !validDate(startDate) || !validDate(endDate) || endDate<startDate)
      return res.status(400).json({error:"Please select up to 10 options and enter your name, a valid phone number, a donation of at least $1, and valid borrowing dates."});
    const selected = await pool.query("SELECT id,name,quantity_confirmed FROM items WHERE id=ANY($1::bigint[]) AND active=TRUE ORDER BY id", [ids]);
    if (selected.rows.length!==ids.length) return res.status(404).json({error:"One or more selected options are no longer listed."});
    for (const item of selected.rows) {
      if (!item.quantity_confirmed) return res.status(409).json({error:"The Gemach is confirming the quantity for "+item.name+". Please contact the Gemach before requesting it."});
      const check = await availability(item.id,startDate,endDate);
      if (!check.available) return res.status(409).json({error:item.name+": "+check.message});
    }
    await client.query("BEGIN");
    const requestIds=[];
    for (let i=0;i<selected.rows.length;i++) {
      const item=selected.rows[i];
      const result=await client.query(
        "INSERT INTO requests (item_id,borrower_name,email,phone,start_date,end_date,notes,donation_amount) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
        [item.id,name.trim().slice(0,120),emailValue.slice(0,200),String(phone).trim().slice(0,50),startDate,endDate,String(notes).slice(0,1000),i===0?donation.toFixed(2):"0.00"]
      );
      requestIds.push(result.rows[0].id);
    }
    await client.query("COMMIT");
    res.status(201).json({ok:true,requestIds,count:requestIds.length,message:"Your request for "+selected.rows.map(x=>x.name).join(" and ")+" has been sent together. It is pending Gemach approval. Your donation pledge was recorded once for the full request."});
  } catch(e) { try{await client.query("ROLLBACK")}catch{} next(e); }
  finally { client.release(); }
});
app.post("/api/admin/login", loginLimiter, (req,res,next) => {
  if (req.body.password !== ADMIN_PASSWORD) return res.status(401).json({error:"Incorrect password."});
  req.session.regenerate(err => {
    if (err) return next(err);
    req.session.isAdmin = true; req.session.save(saveErr => saveErr ? next(saveErr) : res.json({ok:true}));
  });
});
app.post("/api/admin/logout", adminOnly, (req,res) => req.session.destroy(() => res.json({ok:true})));
app.get("/api/admin/me", (req,res) => res.json({loggedIn:!!req.session?.isAdmin}));
app.get("/api/admin/overview", adminOnly, async (req,res,next) => {
  try {
    const [items,requests] = await Promise.all([
      pool.query("SELECT * FROM items ORDER BY active DESC,category,name"),
      pool.query(`SELECT r.*,i.name AS item_name FROM requests r JOIN items i ON i.id=r.item_id ORDER BY
        CASE r.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 WHEN 'checked_out' THEN 2 ELSE 3 END, r.created_at DESC`)
    ]);
    res.json({items:items.rows,requests:requests.rows});
  } catch(e){next(e);}
});
app.post("/api/admin/items", adminOnly, async (req,res,next) => {
  try {
    const {name,category="Other",subcategory="",color="",shape="",description="",imageUrl="",quantity=1,instructions=""} = req.body;
    if (!name?.trim() || !Number.isInteger(Number(quantity)) || Number(quantity)<1 || Number(quantity)>500) return res.status(400).json({error:"Enter an item name and a quantity from 1 to 500."});
    const r = await pool.query("INSERT INTO items (name,category,subcategory,color,shape,description,image_url,quantity,instructions) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id",
      [name.trim().slice(0,120),String(category).slice(0,60),String(subcategory).slice(0,80),String(color).slice(0,80),String(shape).slice(0,80),String(description).slice(0,1000),String(imageUrl).slice(0,1000),Number(quantity),String(instructions).slice(0,500)]);
    res.json({ok:true,id:r.rows[0].id});
  } catch(e){next(e);}
});
app.post("/api/admin/import-inventory", adminOnly, async (req,res,next) => {
  const client = await pool.connect();
  try {
    const manifest = JSON.parse(await fs.promises.readFile(path.join(__dirname,"public","inventory.json"),"utf8"));
    if (!Array.isArray(manifest.items) || manifest.items.length !== 92) return res.status(400).json({error:"The inventory file did not contain the expected 92 listings."});
    const normalize = value => String(value||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
    const aliases = {
      whitethreadedsequence:"whitethreadedsequin",
      whitechifonrunners:"whitechiffonrunners",
      whitebluewhickercarriage:"whitebluewickercarriage",
      largeteffilinbox:"largetefillinbox",
      fusciapinch:"fuchsiapinch",
      goldmosiacvases:"goldmosaicvases"
    };
    const keyFor = name => aliases[normalize(name)] || normalize(name);
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(734920184)");
    const existing = await client.query("SELECT id,name FROM items ORDER BY id FOR UPDATE");
    const byKey = new Map();
    const duplicateIds = [];
    const manifestKeys = new Set(manifest.items.map(item => keyFor(item.name)));
    for (const row of existing.rows) {
      const key = keyFor(row.name);
      if (!byKey.has(key)) byKey.set(key,row);
      else if (manifestKeys.has(key)) duplicateIds.push({id:row.id,keepId:byKey.get(key).id});
    }
    for (const duplicate of duplicateIds) {
      await client.query("UPDATE requests SET item_id=$1 WHERE item_id=$2",[duplicate.keepId,duplicate.id]);
      await client.query("DELETE FROM items WHERE id=$1",[duplicate.id]);
    }
    let updated=0, inserted=0, unconfirmed=0;
    for (const item of manifest.items) {
      const quantityConfirmed = !/quantity not specified/i.test(item.description||"");
      if (!quantityConfirmed) unconfirmed++;
      const category = item.category === "Centerpieces" ? "Centerpieces" : item.category;
      const values = [item.name,category,item.subcategory||"",item.color||"",item.shape||"",item.description||"",item.image_url||"",Math.max(1,Number(item.quantity)||1),item.instructions||"",quantityConfirmed,item.swatch_url||"",item.group_name||""];
      const match = byKey.get(keyFor(item.name));
      if (match) {
        await client.query("UPDATE items SET name=$1,category=$2,subcategory=$3,color=$4,shape=$5,description=$6,image_url=$7,quantity=$8,instructions=$9,quantity_confirmed=$10,swatch_url=$11,group_name=$12 WHERE id=$13", [...values,match.id]);
        updated++;
      } else {
        const result = await client.query("INSERT INTO items (name,category,subcategory,color,shape,description,image_url,quantity,instructions,quantity_confirmed,swatch_url,group_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id",values);
        byKey.set(keyFor(item.name),{id:result.rows[0].id,name:item.name});
        inserted++;
      }
    }
    await client.query("COMMIT");
    res.json({ok:true,updated,inserted,unconfirmed});
  } catch(e) { try{await client.query("ROLLBACK")}catch{} next(e); }
  finally { client.release(); }
});
app.patch("/api/admin/items/:id", adminOnly, async (req,res,next) => {
  try {
    const {name,category,subcategory,color,shape,description,imageUrl,quantity,instructions,active} = req.body;
    const oldResult = await pool.query("SELECT * FROM items WHERE id=$1",[req.params.id]);
    const old=oldResult.rows[0];
    if (!old) return res.status(404).json({error:"Item not found."});
    const q = quantity === undefined ? old.quantity : Number(quantity);
    if (!Number.isInteger(q) || q<1 || q>500) return res.status(400).json({error:"Quantity must be from 1 to 500."});
    await pool.query("UPDATE items SET name=$1,category=$2,subcategory=$3,color=$4,shape=$5,description=$6,image_url=$7,quantity=$8,instructions=$9,active=$10,quantity_confirmed=$11 WHERE id=$12",
      [name ?? old.name,category ?? old.category,subcategory ?? old.subcategory,color ?? old.color,shape ?? old.shape,description ?? old.description,imageUrl ?? old.image_url,q,instructions ?? old.instructions,active === undefined ? old.active : Boolean(active),quantity === undefined ? old.quantity_confirmed : true,req.params.id]);
    res.json({ok:true});
  } catch(e){next(e);}
});
app.patch("/api/admin/requests/:id", adminOnly, async (req,res,next) => {
  const client = await pool.connect();
  try {
    const {status,endDate,notes} = req.body;
    const allowed = ["pending","approved","checked_out","returned","declined","cancelled"];
    if (status && !allowed.includes(status)) return res.status(400).json({error:"Invalid status."});
    await client.query("BEGIN");
    const rResult = await client.query("SELECT * FROM requests WHERE id=$1 FOR UPDATE",[req.params.id]);
    const r = rResult.rows[0];
    if (!r) { await client.query("ROLLBACK"); return res.status(404).json({error:"Request not found."}); }
    const start = String(r.start_date).slice(0,10), oldEnd=String(r.end_date).slice(0,10);
    const nextStatus=status||r.status, nextEnd=endDate||oldEnd;
    if (!validDate(nextEnd) || nextEnd < start) { await client.query("ROLLBACK"); return res.status(400).json({error:"Return date cannot be before pickup date."}); }
    if (["approved","checked_out"].includes(nextStatus)) {
      const itemResult=await client.query("SELECT quantity FROM items WHERE id=$1",[r.item_id]);
      const item=itemResult.rows[0];
      const others=await client.query("SELECT start_date::text,end_date::text FROM requests WHERE item_id=$1 AND id<>$2 AND status IN ('approved','checked_out')",[r.item_id,r.id]);
      for (let d=new Date(start+"T12:00:00Z");d<=new Date(nextEnd+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+1)) {
        const day=d.toISOString().slice(0,10);
        if (others.rows.filter(x=>x.start_date<=day&&x.end_date>=day).length>=item.quantity) { await client.query("ROLLBACK"); return res.status(409).json({error:"Approving this request would double-book the item. Review the calendar first."}); }
      }
    }
    await client.query("UPDATE requests SET status=$1,end_date=$2,notes=$3 WHERE id=$4",[nextStatus,nextEnd,notes ?? r.notes,req.params.id]);
    await client.query("COMMIT"); res.json({ok:true});
  } catch(e) { try{await client.query("ROLLBACK")}catch{} next(e); }
  finally { client.release(); }
});
app.get("*", (req,res) => res.sendFile(path.join(__dirname,"public","index.html")));
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:"A server error occurred. Please try again."});});

try {
  applyCleanPhotoArchive();
} catch (err) {
  // A bad optional photo archive must never take the whole Gemach website offline.
  console.error("Could not apply clean photo archive; keeping existing photos:", err);
}

initializeDatabase().then(() => {
  app.listen(PORT, () => console.log("Gemach site running on port "+PORT+" with PostgreSQL."));
}).catch(err => {
  console.error("Database initialization failed:",err);
  process.exit(1);
});

process.on("SIGTERM", async()=>{await pool.end();process.exit(0)});
process.on("SIGINT", async()=>{await pool.end();process.exit(0)});
