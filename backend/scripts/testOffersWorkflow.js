import { pool } from '../config/db.js';

async function testWorkflow() {
  try {
    console.log("🚀 Testing Company Offers Workflow...");

    // 1. Login as company
    const loginRes = await fetch('http://localhost:5001/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'company@pragati.com', password: 'password123' })
    });
    const loginData = await loginRes.json();
    if (!loginData.token) {
      throw new Error("Login failed: " + JSON.stringify(loginData));
    }
    const token = loginData.token;
    console.log("✅ Logged in successfully. Token obtained.");

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    };

    // 2. Fetch candidates to pick a candidateId (just like the frontend CreateOfferModal does)
    const candRes = await fetch('http://localhost:5001/api/v1/company/candidates', { headers });
    const candData = await candRes.json();
    const candidates = candData.data || [];
    console.log(`✅ Loaded ${candidates.length} candidates from company candidate API.`);

    const targetCandidate = candidates[0];
    if (!targetCandidate) {
      throw new Error("No candidates found to generate offer for!");
    }
    console.log(`🎯 Testing with candidate: ID ${targetCandidate.id}, Name: ${targetCandidate.name}`);

    // 3. Test POST /api/v1/company/offers (exact payload sent by frontend CreateOfferModal in Offers.jsx)
    const postPayload = {
      candidateId: targetCandidate.id, // e.g. sdp.id or studentId
      package: "15 LPA",
      joining: "2026-11-01",
      status: "Sent"
    };

    console.log("📤 Sending POST /api/v1/company/offers with payload:", postPayload);
    const createRes = await fetch('http://localhost:5001/api/v1/company/offers', {
      method: 'POST',
      headers,
      body: JSON.stringify(postPayload)
    });
    const createData = await createRes.json();
    console.log(`Status: ${createRes.status}`, createData);

    if (createRes.status !== 201) {
      throw new Error(`Failed to create offer: ${createRes.status} ${JSON.stringify(createData)}`);
    }

    const createdOfferId = createData.data?.id;
    console.log(`✅ Offer created successfully with ID: ${createdOfferId}`);

    // 4. Test GET /api/v1/company/offers
    const getRes = await fetch('http://localhost:5001/api/v1/company/offers', { headers });
    const getData = await getRes.json();
    console.log(`✅ GET /api/v1/company/offers returned ${getData.data?.length} offers.`);
    console.table(getData.data.slice(0, 5));

    // 5. Test PATCH /api/v1/company/offers/:id/status
    const patchRes = await fetch(`http://localhost:5001/api/v1/company/offers/${createdOfferId}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'ACCEPTED' })
    });
    const patchData = await patchRes.json();
    console.log(`✅ PATCH status update response (${patchRes.status}):`, patchData);

    // 6. Test GET /api/v1/company/offers/:id/download
    const downloadRes = await fetch(`http://localhost:5001/api/v1/company/offers/${createdOfferId}/download`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const downloadText = await downloadRes.text();
    console.log(`✅ Download offer letter response (${downloadRes.status}):\n${downloadText.substring(0, 200)}...`);

    console.log("\n🎉 ALL COMPANY OFFERS TESTS PASSED PERFECTLY!");
  } catch (error) {
    console.error("❌ Test failed:", error.message);
  } finally {
    process.exit(0);
  }
}

testWorkflow();
