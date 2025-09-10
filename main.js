import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createRequire } from "module";
import { readdirSync, readFileSync } from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const serviceAccount = require("./serviceAccountKey.json");

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();
const collectionsDir = './collection_list';
const flatCollections = ["admin-access", "vr-details", "zone-details"];

async function uploadCollections() {
  console.log("🚀 Starting Firestore data upload...");

  try {
    const files = readdirSync(collectionsDir);

    for (const file of files) {
      if (path.extname(file) === '.json') {
        const collectionName = path.basename(file, '.json');
        const filePath = path.join(collectionsDir, file);
        
        console.log(`\n📥 Processing ${file}...`);

        const fileContent = readFileSync(filePath, 'utf8');
        const data = JSON.parse(fileContent);

        if (flatCollections.includes(collectionName)) {
            console.log(`  Uploading as flat collection '${collectionName}'...`);
            if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
              const docIds = Object.keys(data);
              for (const docId of docIds) {
                await db.collection(collectionName).doc(docId).set(data[docId]);
              }
              console.log(`  ✅ Added ${docIds.length} documents to '${collectionName}' collection.`);
            } else {
              console.log(`  ⚠️ Skipping ${file}. Data for flat collection is not a JSON object.`);
            }
        } else {
            const parts = collectionName.split('-');
            if (parts.length >= 3) {
              const country = parts[0];
              const zoneCode = parts[1];
              const phase = parts.slice(2).join('-');
      
              console.log(`  Uploading as nested collection: ${country} -> ${zoneCode} -> ${phase}`);
              const collectionRef = db.collection(country).doc(zoneCode).collection(phase);

              if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
                const docIds = Object.keys(data);
                for (const docId of docIds) {
                  await collectionRef.doc(docId).set(data[docId]);
                }
                console.log(`  ✅ Added ${docIds.length} documents to '${country}/${zoneCode}/${phase}'.`);
              } else {
                console.log(`  ⚠️ Skipping ${file}. Data for nested collection is not a JSON object.`);
              }
            } else {
              console.log(`  ⚠️ Skipping ${file}. Filename does not match expected pattern for nested or flat collections.`);
            }
        }
      }
    }

    // Create the zone-master collection
    console.log("\n✨ Creating 'zone-master' collection...");
    await db.collection('zone-master').doc('placeholder').set({
      info: 'This collection was created automatically. You can add your documents here.'
    });
    console.log("  ✅ 'zone-master' collection created.");

    console.log("\n\n🎉 All collections processed successfully!");
  } catch (error) {
    console.error("❌ Upload failed:", error);
    process.exit(1);
  }
}

uploadCollections();
 