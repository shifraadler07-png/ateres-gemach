const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12 || !SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error("Set ADMIN_PASSWORD (at least 12 characters) and SESSION_SECRET (at least 32 characters).");
  process.exit(1);
}
const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "gemach.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS items (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Other',
 description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', quantity INTEGER NOT NULL DEFAULT 1,
 instructions TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL, borrower_name TEXT NOT NULL,
 email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', start_date TEXT NOT NULL, end_date TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(item_id) REFERENCES items(id)
);
`);
for (const [col, def] of [["subcategory","TEXT NOT NULL DEFAULT ''"],["color","TEXT NOT NULL DEFAULT ''"],["shape","TEXT NOT NULL DEFAULT ''"]]) {
 try { db.exec(`ALTER TABLE items ADD COLUMN ${col} ${def}`); } catch (_) {}
}
const count = db.prepare("SELECT COUNT(*) n FROM items").get().n;
if (!count) {
 const seed = db.prepare("INSERT INTO items (name,category,subcategory,color,shape,description,image_url,quantity,instructions) VALUES (?,?,?,?,?,?,?,?,?)");
 seed.run("White/Gold Speckled","Tablecloths","Patterns","White / Gold","Buffet","White / Gold \u00b7 Patterns. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",4,'Please handle with care and return in good condition.');
 seed.run("White Sequin","Tablecloths","Sequin","White","Round","White \u00b7 Sequin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",6,'Please handle with care and return in good condition.');
 seed.run("White Threaded Sequin","Tablecloths","Sequin","White","Round","White \u00b7 Sequin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",12,'Please handle with care and return in good condition.');
 seed.run("White Terylene","Tablecloths","Terylene","White","Round","White \u00b7 Terylene. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",10,'Please handle with care and return in good condition.');
 seed.run("White Chiffon Runners","Tablecloths","Runners","White","Runner","White \u00b7 Runners. Runner style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",10,'Please handle with care and return in good condition.');
 seed.run("White Rose Runners","Tablecloths","Runners","White","Runner","White \u00b7 Runners. Runner style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",8,'Please handle with care and return in good condition.');
 seed.run("Blue/Grey/Cream Stripe Organza","Tablecloths","Organza","Blue / Grey / Cream","Round + Buffet","Blue / Grey / Cream \u00b7 Organza. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",18,'Please handle with care and return in good condition.');
 seed.run("Black/Cream Givenchy Lace","Tablecloths","Lace","Black / Cream","Round + Buffet","Black / Cream \u00b7 Lace. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",20,'Please handle with care and return in good condition.');
 seed.run("Silver Pinch","Tablecloths","Textured","Silver","Round + Buffet","Silver \u00b7 Textured. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",15,'Please handle with care and return in good condition.');
 seed.run("Silver Sequin","Tablecloths","Sequin","Silver","Round + Buffet","Silver \u00b7 Sequin. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",16,'Please handle with care and return in good condition.');
 seed.run("Silver Brocade","Tablecloths","Brocade","Silver","Tablet + Buffet","Silver \u00b7 Brocade. Tablet + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",11,'Please handle with care and return in good condition.');
 seed.run("Silver/White Chain","Tablecloths","Patterns","Silver / White","Round + Buffet","Silver / White \u00b7 Patterns. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",20,'Please handle with care and return in good condition.');
 seed.run("White and Beige Geo","Tablecloths","Patterns","White / Beige","Buffet","White / Beige \u00b7 Patterns. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",9,'Please handle with care and return in good condition.');
 seed.run("Gold & Cream Stripe Organza","Tablecloths","Organza","Gold / Cream","Buffet","Gold / Cream \u00b7 Organza. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",15,'Please handle with care and return in good condition.');
 seed.run("Cream/Gold Marble Reversible","Tablecloths","Reversible","Cream / Gold","Round + Buffet","Cream / Gold \u00b7 Reversible. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",7,'Please handle with care and return in good condition.');
 seed.run("Green Damask","Tablecloths","Damask","Green","Buffet","Green \u00b7 Damask. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Raw Burlap","Tablecloths","Burlap","Natural","Runner + Buffet","Natural \u00b7 Burlap. Runner + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",9,'Please handle with care and return in good condition.');
 seed.run("Gold Burlap","Tablecloths","Burlap","Gold","Buffet","Gold \u00b7 Burlap. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",12,'Please handle with care and return in good condition.');
 seed.run("Sage with Gold Embroidery","Tablecloths","Embroidered","Sage / Gold","Buffet","Sage / Gold \u00b7 Embroidered. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",10,'Please handle with care and return in good condition.');
 seed.run("Black/Gold Givenchy Lace","Tablecloths","Lace","Black / Gold","Round + Buffet","Black / Gold \u00b7 Lace. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",16,'Please handle with care and return in good condition.');
 seed.run("Gold/Silver/Black Splatter","Tablecloths","Patterns","Gold / Silver / Black","Buffet","Gold / Silver / Black \u00b7 Patterns. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",8,'Please handle with care and return in good condition.');
 seed.run("Black Crushed Velvet","Tablecloths","Velvet","Black","Round + Buffet","Black \u00b7 Velvet. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",19,'Please handle with care and return in good condition.');
 seed.run("Black & White Polka Dot","Tablecloths","Patterns","Black / White","Round + Buffet","Black / White \u00b7 Patterns. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",20,'Please handle with care and return in good condition.');
 seed.run("Half Moon Black Sequin","Tablecloths","Sequin","Black","Round + Buffet","Black \u00b7 Sequin. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",15,'Please handle with care and return in good condition.');
 seed.run("Black Terylene","Tablecloths","Terylene","Black","Buffet","Black \u00b7 Terylene. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",6,'Please handle with care and return in good condition.');
 seed.run("Hunter Green Satin","Tablecloths","Satin","Hunter Green","Round + Buffet","Hunter Green \u00b7 Satin. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",6,'Please handle with care and return in good condition.');
 seed.run("Hunter Green Sequin","Tablecloths","Sequin","Hunter Green","Round","Hunter Green \u00b7 Sequin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",5,'Please handle with care and return in good condition.');
 seed.run("Lime Green Satin","Tablecloths","Satin","Lime Green","Buffet","Lime Green \u00b7 Satin. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",7,'Please handle with care and return in good condition.');
 seed.run("Green Leaf","Tablecloths","Patterns","Green","Round","Green \u00b7 Patterns. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",6,'Please handle with care and return in good condition.');
 seed.run("Navy/White Stripe","Tablecloths","Patterns","Navy / White","Round + Buffet + Runner","Navy / White \u00b7 Patterns. Round + Buffet + Runner style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",17,'Please handle with care and return in good condition.');
 seed.run("Navy Velvet","Tablecloths","Velvet","Navy","Round + Buffet","Navy \u00b7 Velvet. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",16,'Please handle with care and return in good condition.');
 seed.run("Royal Blue Satin","Tablecloths","Satin","Royal Blue","Round","Royal Blue \u00b7 Satin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",13,'Please handle with care and return in good condition.');
 seed.run("Turquoise Pintuck","Tablecloths","Textured","Turquoise","Buffet","Turquoise \u00b7 Textured. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",12,'Please handle with care and return in good condition.');
 seed.run("Powder Blue Terylene","Tablecloths","Terylene","Powder Blue","Round","Powder Blue \u00b7 Terylene. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",5,'Please handle with care and return in good condition.');
 seed.run("Smokey Blue","Tablecloths","Solid","Smokey Blue","Round + Buffet","Smokey Blue \u00b7 Solid. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",18,'Please handle with care and return in good condition.');
 seed.run("Light Blue Crushed Velvet","Tablecloths","Velvet","Light Blue","Round","Light Blue \u00b7 Velvet. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",9,'Please handle with care and return in good condition.');
 seed.run("Blue & White Toile","Tablecloths","Patterns","Blue / White","Round + Buffet","Blue / White \u00b7 Patterns. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",10,'Please handle with care and return in good condition.');
 seed.run("Light Blue Silver Metallic","Tablecloths","Metallic","Light Blue / Silver","Buffet","Light Blue / Silver \u00b7 Metallic. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",4,'Please handle with care and return in good condition.');
 seed.run("Sea Foam Circles","Tablecloths","Patterns","Sea Foam","Buffet","Sea Foam \u00b7 Patterns. Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Mint Green Terylene","Tablecloths","Terylene","Mint Green","Round","Mint Green \u00b7 Terylene. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",8,'Please handle with care and return in good condition.');
 seed.run("Purple Iridescent","Tablecloths","Iridescent","Purple","Round","Purple \u00b7 Iridescent. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",8,'Please handle with care and return in good condition.');
 seed.run("Purple Blossom","Tablecloths","Floral Prints","Purple","Round","Purple \u00b7 Floral Prints. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",4,'Please handle with care and return in good condition.');
 seed.run("Lavender Terylene","Tablecloths","Terylene","Lavender","Round","Lavender \u00b7 Terylene. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",4,'Please handle with care and return in good condition.');
 seed.run("Baby Pink Crushed Velvet","Tablecloths","Velvet","Baby Pink","Round + Buffet","Baby Pink \u00b7 Velvet. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",6,'Please handle with care and return in good condition.');
 seed.run("Blush Satin","Tablecloths","Satin","Blush","Round + Buffet","Blush \u00b7 Satin. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",12,'Please handle with care and return in good condition.');
 seed.run("Spring Blossom","Tablecloths","Floral Prints","Multicolor","Round + Buffet","Multicolor \u00b7 Floral Prints. Round + Buffet style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",10,'Please handle with care and return in good condition.');
 seed.run("Coral Satin","Tablecloths","Satin","Coral","Round","Coral \u00b7 Satin. Round style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",7,'Please handle with care and return in good condition.');
 seed.run("Fuchsia Pinch","Tablecloths","Textured","Fuchsia","Round + Runner","Fuchsia \u00b7 Textured. Round + Runner style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900",16,'Please handle with care and return in good condition.');
 seed.run("Gold Letters","Centrepieces","Decorative Letters","Gold","Letters","Gold \u00b7 Decorative Letters. Letters style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",1,'Please handle with care and return in good condition.');
 seed.run("Glass Gold Pyramid","Centrepieces","Sculptures","Gold / Glass","Pyramid","Gold / Glass \u00b7 Sculptures. Pyramid style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",10,'Please handle with care and return in good condition.');
 seed.run("White Eiffel Vase","Centrepieces","Vases","White","Tall Vase","White \u00b7 Vases. Tall Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",13,'Please handle with care and return in good condition.');
 seed.run("White Silk Florals","Centrepieces","Florals","White","Silk Arrangement","White \u00b7 Florals. Silk Arrangement style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",21,'Please handle with care and return in good condition.');
 seed.run("White Trees","Centrepieces","Trees","White","Small + Tall","White \u00b7 Trees. Small + Tall style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",9,'Please handle with care and return in good condition.');
 seed.run("Gold Mega Stemmed Cups","Centrepieces","Vases","Gold","Stemmed Cup","Gold \u00b7 Vases. Stemmed Cup style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Silver Floral Chandeliers","Centrepieces","Chandeliers","Silver","Chandelier","Silver \u00b7 Chandeliers. Chandelier style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("White Gold-Geo Vase","Centrepieces","Vases","White / Gold","Geometric Vase","White / Gold \u00b7 Vases. Geometric Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",12,'Please handle with care and return in good condition.');
 seed.run("Gold Circle Centerpiece","Centrepieces","Sculptures","Gold","Circle","Gold \u00b7 Sculptures. Circle style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",7,'Please handle with care and return in good condition.');
 seed.run("White Bud Vases","Centrepieces","Vases","White","Bud Vase","White \u00b7 Vases. Bud Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",5,'Please handle with care and return in good condition.');
 seed.run("Large Beige Donut Vases","Centrepieces","Vases","Beige","Donut Vase","Beige \u00b7 Vases. Donut Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",9,'Please handle with care and return in good condition.');
 seed.run("Glass Teardrop Bud Vases","Centrepieces","Vases","Clear Glass","Teardrop Vase","Clear Glass \u00b7 Vases. Teardrop Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",12,'Please handle with care and return in good condition.');
 seed.run("Clear Glass Bud Vases","Centrepieces","Vases","Clear Glass","Bud Vase","Clear Glass \u00b7 Vases. Bud Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",28,'Please handle with care and return in good condition.');
 seed.run("Navy Donut Vases","Centrepieces","Vases","Navy","Donut Vase","Navy \u00b7 Vases. Donut Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",3,'Please handle with care and return in good condition.');
 seed.run("White Donut Vases","Centrepieces","Vases","White","Donut Vase","White \u00b7 Vases. Donut Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",8,'Please handle with care and return in good condition.');
 seed.run("Gold Oversized Circle Vases","Centrepieces","Vases","Gold","Circle Vase","Gold \u00b7 Vases. Circle Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Gold Hammered Vases","Centrepieces","Vases","Gold","Hammered Vase","Gold \u00b7 Vases. Hammered Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Gold Ball Vases","Centrepieces","Vases","Gold","Ball Vase","Gold \u00b7 Vases. Ball Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Gold Mosaic Vases","Centrepieces","Vases","Gold","Mosaic Vase","Gold \u00b7 Vases. Mosaic Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Black Test Tube Vases","Centrepieces","Vases","Black","Test Tube Vase","Black \u00b7 Vases. Test Tube Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",3,'Please handle with care and return in good condition.');
 seed.run("Large Tulip Vases","Centrepieces","Vases","Clear Glass","Large Vase","Clear Glass \u00b7 Vases. Large Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("White Large Rose Balls","Centrepieces","Florals","White","Rose Ball","White \u00b7 Florals. Rose Ball style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Gold Wireframe Glass Vase","Centrepieces","Vases","Gold / Glass","Wireframe Vase","Gold / Glass \u00b7 Vases. Wireframe Vase style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Gold Wood Hexagons","Centrepieces","Geometric Decor","Gold / Wood","Hexagon","Gold / Wood \u00b7 Geometric Decor. Hexagon style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",12,'Please handle with care and return in good condition.');
 seed.run("Tall Glass/Gold Pillar Candle Holders","Centrepieces","Candle Holders","Gold / Glass","Pillar","Gold / Glass \u00b7 Candle Holders. Pillar style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",6,'Please handle with care and return in good condition.');
 seed.run("Gold Claw Tea Light Holder","Centrepieces","Candle Holders","Gold","Tea Light","Gold \u00b7 Candle Holders. Tea Light style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",8,'Please handle with care and return in good condition.');
 seed.run("Black Pillar Candle Holders","Centrepieces","Candle Holders","Black","Pillar","Black \u00b7 Candle Holders. Pillar style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",9,'Please handle with care and return in good condition.');
 seed.run("Black & Gold Candles","Centrepieces","Candles","Black / Gold","Pillar Candle","Black / Gold \u00b7 Candles. Pillar Candle style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",6,'Please handle with care and return in good condition.');
 seed.run("Black Candle Sticks","Centrepieces","Candle Holders","Black","Candlestick","Black \u00b7 Candle Holders. Candlestick style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",18,'Please handle with care and return in good condition.');
 seed.run("Ornate Candelabra","Centrepieces","Candelabras","Gold","Ornate","Gold \u00b7 Candelabras. Ornate style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Crystal Candelabra","Centrepieces","Candelabras","Clear Crystal","Crystal","Clear Crystal \u00b7 Candelabras. Crystal style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",6,'Please handle with care and return in good condition.');
 seed.run("Gem Tealight Holder","Centrepieces","Candle Holders","Crystal","Tealight","Crystal \u00b7 Candle Holders. Tealight style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",1,'Please handle with care and return in good condition.');
 seed.run("Silver String Balls","Centrepieces","Decorative Orbs","Silver","Ball","Silver \u00b7 Decorative Orbs. Ball style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",20,'Please handle with care and return in good condition.');
 seed.run("Gold Semi Circle","Centrepieces","Sculptures","Gold","Semi Circle","Gold \u00b7 Sculptures. Semi Circle style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Gold Statues","Centrepieces","Sculptures","Gold","Statue","Gold \u00b7 Sculptures. Statue style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("White/Blue Wicker Carriage","Centrepieces","Themed Decor","White / Blue","Carriage","White / Blue \u00b7 Themed Decor. Carriage style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",2,'Please handle with care and return in good condition.');
 seed.run("Large Tefillin Box","Centrepieces","Themed Decor","Neutral","Decorative Box","Neutral \u00b7 Themed Decor. Decorative Box style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",24,'Please handle with care and return in good condition.');
 seed.run("Small Pink Rose Balls","Centrepieces","Florals","Pink","Rose Ball","Pink \u00b7 Florals. Rose Ball style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",12,'Please handle with care and return in good condition.');
 seed.run("White Rose Balls","Centrepieces","Florals","White","Rose Ball","White \u00b7 Florals. Rose Ball style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",32,'Please handle with care and return in good condition.');
 seed.run("Assorted Faux Flowers","Centrepieces","Florals","Assorted","Flower Stems","Assorted \u00b7 Florals. Flower Stems style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",1,'Please handle with care and return in good condition.');
 seed.run("White Feathers","Centrepieces","Florals & Feathers","White","Tall Feathers","White \u00b7 Florals & Feathers. Tall Feathers style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",51,'Please handle with care and return in good condition.');
 seed.run("Assorted Candles","Centrepieces","Candles","Assorted","Assorted","Assorted \u00b7 Candles. Assorted style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",1,'Please handle with care and return in good condition.');
 seed.run("LED Tea Lights","Centrepieces","Candle Holders","Warm White","LED Tealight","Warm White \u00b7 Candle Holders. LED Tealight style. Please confirm exact size and care details with the Gemach.","https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900",1,'Please handle with care and return in good condition.');
}
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  store: new SQLiteStore({ db: "sessions.sqlite", dir: dataDir }),
  secret: SESSION_SECRET, resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 8 *  60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));
const loginLimiter = rateLimit({ windowMs: 15 *  60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const adminOnly = (req,res,next) => req.session && req.session.isAdmin ? next() : res.status(401).json({error:"Please log in to the admin dashboard."});
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const overlaps = (a,b,c,d) => a <= d && c <= b;
// Reservations in approved or checked-out status are the only ones that block availability.
// Dates are inclusive. The next free date is calculated after chained bookings where needed.
function availability(itemId, start, end) {
  const item = db.prepare("SELECT quantity FROM items WHERE id=? AND active=1").get(itemId);
  if (!item) return { available:false, nextAvailable:null, message:"This item is not currently listed." };
  const bookings = db.prepare("SELECT start_date,end_date FROM requests WHERE item_id=? AND status IN ('approved','checked_out') ORDER BY start_date").all(itemId);
  let maxConcurrent = 0;
  const dates = new Set();
  for (const b of bookings) {
    if (overlaps(start,end,b.start_date,b.end_date)) {
      const from = new Date(b.start_date+"T12:00:00Z"), to = new Date(b.end_date+"T12:00:00Z");
      for (let d = from; d <= to; d.setUTCDate(d.getUTCDate()+1)) dates.add(d.toISOString().slice(0,10));
    }
  }
  // For quantity > 1, count concurrent reservations for every day in requested period.
  let enough = true;
  const cursor = new Date(start+"T12:00:00Z"), last = new Date(end+"T12:00:00Z");
  for (let d = cursor; d <= last; d.setUTCDate(d.getUTCDate()+1)) {
    const day = d.toISOString().slice(0,10);
    const used = bookings.filter(b => b.start_date <= day && b.end_date >= day).length;
    if (used >= item.quantity) enough = false;
  }
  if (enough) return { available:true, nextAvailable:start, message:"This item appears available for your requested dates. Your request still needs admin approval." };
  // Find earliest date on which a full requested-length period has enough stock.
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

app.get("/api/items", (req,res) => {
  const items = db.prepare("SELECT id,name,category,subcategory,color,shape,description,image_url,quantity,instructions FROM items WHERE active=1 ORDER BY category,name").all();
  res.json(items);
});
app.get("/api/availability", (req,res) => {
  const { itemId,start,end } = req.query;
  if (!itemId || !validDate(start) || !validDate(end) || end < start) return res.status(400).json({error:"Choose valid start and return dates."});
  res.json(availability(Number(itemId),start,end));
});
app.post("/api/requests", (req,res) => {
  const {itemId,name,email,phone="",startDate,endDate,notes=""} = req.body;
  if (!itemId || !name?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email||"") || !validDate(startDate) || !validDate(endDate) || endDate < startDate)
    return res.status(400).json({error:"Please complete your name, valid email, and borrowing dates."});
  const item = db.prepare("SELECT id FROM items WHERE id=? AND active=1").get(Number(itemId));
  if (!item) return res.status(404).json({error:"That item is no longer listed."});
  const check = availability(Number(itemId),startDate,endDate);
  if (!check.available) return res.status(409).json({error:check.message,nextAvailable:check.nextAvailable});
  const result = db.prepare("INSERT INTO requests (item_id,borrower_name,email,phone,start_date,end_date,notes) VALUES (?,?,?,?,?,?,?)")
    .run(Number(itemId),name.trim().slice(0,120),email.trim().slice(0,200),String(phone).slice(0,50),startDate,endDate,String(notes).slice(0,1000));
  res.status(201).json({ok:true,requestId:result.lastInsertRowid,message:"Your request has been sent. It is pending Gemach approval."});
});
app.post("/api/admin/login", loginLimiter, (req,res) => {
  if (req.body.password !== ADMIN_PASSWORD) return res.status(401).json({error:"Incorrect password."});
  req.session.regenerate(err => {
    if (err) return res.status(500).json({error:"Could not start your session."});
    req.session.isAdmin = true; res.json({ok:true});
  });
});
app.post("/api/admin/logout", adminOnly, (req,res) => req.session.destroy(() => res.json({ok:true})));
app.get("/api/admin/me", (req,res) => res.json({loggedIn:!!req.session?.isAdmin}));
app.get("/api/admin/overview", adminOnly, (req,res) => {
  const items = db.prepare("SELECT * FROM items ORDER BY active DESC,category,name").all();
  const requests = db.prepare(`SELECT r.*,i.name item_name FROM requests r JOIN items i ON i.id=r.item_id ORDER BY
    CASE r.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 WHEN 'checked_out' THEN 2 ELSE 3 END, r.created_at DESC`).all();
  res.json({items,requests});
});
app.post("/api/admin/items", adminOnly, (req,res) => {
  const {name,category="Other",subcategory="",color="",shape="",description="",imageUrl="",quantity=1,instructions=""} = req.body;
  if (!name?.trim() || !Number.isInteger(Number(quantity)) || Number(quantity)<1 || Number(quantity)>500) return res.status(400).json({error:"Enter an item name and a quantity from 1 to 500."});
  const r = db.prepare("INSERT INTO items (name,category,subcategory,color,shape,description,image_url,quantity,instructions) VALUES (?,?,?,?,?,?,?,?,?)")
    .run(name.trim().slice(0,120),String(category).slice(0,60),String(subcategory).slice(0,80),String(color).slice(0,80),String(shape).slice(0,80),String(description).slice(0,1000),String(imageUrl).slice(0,1000),Number(quantity),String(instructions).slice(0,500));
  res.json({ok:true,id:r.lastInsertRowid});
});
app.patch("/api/admin/items/:id", adminOnly, (req,res) => {
  const {name,category,subcategory,color,shape,description,imageUrl,quantity,instructions,active} = req.body;
  const old = db.prepare("SELECT * FROM items WHERE id=?").get(req.params.id);
  if (!old) return res.status(404).json({error:"Item not found."});
  db.prepare("UPDATE items SET name=?,category=?,subcategory=?,color=?,shape=?,description=?,image_url=?,quantity=?,instructions=?,active=? WHERE id=?")
    .run(name ?? old.name,category ?? old.category,subcategory ?? old.subcategory,color ?? old.color,shape ?? old.shape,description ?? old.description,imageUrl ?? old.image_url,
      quantity === undefined ? old.quantity : Number(quantity),instructions ?? old.instructions,active === undefined ? old.active : (active?1:0),req.params.id);
  res.json({ok:true});
});
app.patch("/api/admin/requests/:id", adminOnly, (req,res) => {
  const {status,endDate,notes} = req.body;
  const allowed = ["pending","approved","checked_out","returned","declined","cancelled"];
  if (status && !allowed.includes(status)) return res.status(400).json({error:"Invalid status."});
  const r = db.prepare("SELECT * FROM requests WHERE id=?").get(req.params.id);
  if (!r) return res.status(404).json({error:"Request not found."});
  const nextStatus = status || r.status, nextEnd = endDate || r.end_date;
  if (nextEnd < r.start_date) return res.status(400).json({error:"Return date cannot be before pickup date."});
  if (["approved","checked_out"].includes(nextStatus)) {
    const item = db.prepare("SELECT quantity FROM items WHERE id=?").get(r.item_id);
    const others = db.prepare("SELECT * FROM requests WHERE item_id=? AND id<>? AND status IN ('approved','checked_out')").all(r.item_id,r.id);
    for (let d = new Date(r.start_date+"T12:00:00Z"); d <= new Date(nextEnd+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+1)) {
      const day=d.toISOString().slice(0,10);
      if (others.filter(x=>x.start_date<=day && x.end_date>=day).length >= item.quantity) return res.status(409).json({error:"Approving this request would double-book the item. Review the calendar first."});
    }
  }
  db.prepare("UPDATE requests SET status=?,end_date=?,notes=? WHERE id=?").run(nextStatus,nextEnd,notes ?? r.notes,req.params.id);
  res.json({ok:true});
});
app.get("*", (req,res) => res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT, () => console.log(`Gemach site running on port ${PORT}`));
