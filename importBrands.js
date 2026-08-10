const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

// Read env variables since we'll run with --env-file
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const ws = require('ws');

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in environment");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
  global: { fetch: fetch }, // native fetch in node 20
  realtime: {
     transport: ws
  }
});

async function run() {
  try {
    const text = `Uswatte
Tipi Tip, Uswatte
Glucorasa, Uswatte
Minta, Uswatte
Uswatte Wafers, Uswatte
Uswatte Marie Vitamin, Uswatte
Uswatte Lite Marie, Uswatte
Uswatte Coco Nice, Uswatte
Uswatte Milk Shorties, Uswatte
Uswatte Holos Vanilla, Uswatte
Uswatte Holos Chocolate, Uswatte
Uswatte Cream Cracker, Uswatte
Uswatte Manna Cracker, Uswatte
Uswatte Cheese Letz, Uswatte
Uswatte Chocolate Wafers, Uswatte`;
    const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');

    const newBrands = [];

    // Parse CSV: Brand Name, Parent Brand Name
    for (const line of lines) {
      const parts = line.split(',').map(p => p.trim());
      const brandName = parts[0];
      const parentName = parts.length > 1 ? parts[1] : null;
      if (brandName) {
         newBrands.push({ name: brandName, parentName, is_custom: false });
      }
    }

    console.log(`Parsed ${newBrands.length} brands from file.`);

    // 1. Ensure all parent brands exist
    const uniqueParents = [...new Set(newBrands.map(b => b.parentName).filter(Boolean))];
    
    // Check which ones exist
    const { data: existingAllBrands, error: errFetch1 } = await supabase.from('brands').select('id, name');
    if (errFetch1) throw errFetch1;

    console.log(`Found ${existingAllBrands.length} existing brands in the database.`);

    for (const pName of uniqueParents) {
       const existing = existingAllBrands.find(b => b.name.toLowerCase() === pName.toLowerCase());
       if (!existing) {
          console.log(`Creating missing parent brand: ${pName}`);
          const { error: insErr } = await supabase.from('brands').insert({ name: pName, is_custom: false });
          if (insErr) console.error("Error inserting parent", pName, insErr);
       }
    }

    // 2. Fetch fresh list to have IDs for all parents
    const { data: freshBrands, error: errFetch2 } = await supabase.from('brands').select('id, name');
    if (errFetch2) throw errFetch2;

    let addedCount = 0;
    let updatedCount = 0;

    // 3. Insert or update the actual brands
    for (const b of newBrands) {
       const existingBrand = freshBrands.find(fb => fb.name.toLowerCase() === b.name.toLowerCase());
       
       let parent_id = null;
       if (b.parentName) {
          parent_id = freshBrands.find(fb => fb.name.toLowerCase() === b.parentName.toLowerCase())?.id || null;
       }

       if (!existingBrand) {
          // Insert new brand
          console.log(`Inserting new brand: ${b.name}`);
          const { error: insErr } = await supabase.from('brands').insert({ name: b.name, parent_id, is_custom: false });
          if (insErr) {
             console.error(`Error inserting brand ${b.name}:`, insErr);
          } else {
             addedCount++;
          }
       } else {
          // Update existing brand with parent_id if it's different
          // Wait, existingBrand doesn't have parent_id in our freshBrands fetch, let's just update all to ensure consistency
          console.log(`Updating existing brand: ${b.name} (Parent: ${b.parentName || 'None'})`);
          const { error: updErr } = await supabase.from('brands').update({ parent_id }).eq('id', existingBrand.id);
          if (updErr) {
             console.error(`Error updating brand ${b.name}:`, updErr);
          } else {
             updatedCount++;
          }
       }
    }

    console.log(`Done! Added ${addedCount} new brands. Updated ${updatedCount} existing brands.`);

  } catch (error) {
    console.error("Script failed:", error);
  }
}

run();
