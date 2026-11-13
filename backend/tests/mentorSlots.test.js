import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import mentorSlotsRoutes from "../routes/mentor.slots.routes.js";

const TEST_SECRET = process.env.JWT_SECRET;
let server;
let baseUrl;
let mentorAccounts = [];

const makeToken = (account) => jwt.sign(
  {
    id: account.user_id,
    uid: account.user_id,
    userId: account.uuid_id,
    role: "mentor",
  },
  TEST_SECRET,
  { expiresIn: "10m" },
);

before(async () => {
  assert.ok(TEST_SECRET, "JWT_SECRET must be configured for the integration test");
  const result = await pool.query(
    `SELECT m.id AS mentor_id, u.id AS user_id, au.uuid_id
     FROM mentors m
     JOIN users u ON u.id = m.user_id
     JOIN auth_users au ON au.id = u.auth_user_id
     WHERE au.uuid_id IS NOT NULL
     ORDER BY m.id
     LIMIT 2`,
  );
  mentorAccounts = result.rows;
  assert.ok(mentorAccounts.length >= 2, "Two mentor accounts are required to test ownership scoping");

  const app = express();
  app.use(express.json());
  app.use("/api/v1/slots", mentorSlotsRoutes);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await pool.end();
});

test("Mentor slots persist in PostgreSQL and reject duplicate date/time slots", async () => {
  const [owner, otherMentor] = mentorAccounts;
  const ownerToken = makeToken(owner);
  const otherMentorToken = makeToken(otherMentor);
  const Tuesday = new Date(Date.now() + 400 * 24 * 60 * 60 * 1000);
  while (Tuesday.getUTCDay() !== 2) Tuesday.setUTCDate(Tuesday.getUTCDate() + 1);
  const tuesdayDate = Tuesday.toISOString().slice(0, 10);
  const Wednesday = new Date(Tuesday);
  Wednesday.setUTCDate(Wednesday.getUTCDate() + 1);
  const wednesdayDate = Wednesday.toISOString().slice(0, 10);

  const request = (path, token, options = {}) => fetch(`${baseUrl}/api/v1/slots${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const create = (date, day, time) => request("/", ownerToken, {
    method: "POST",
    body: JSON.stringify({ date, day, time, duration: "30 min" }),
  });

  try {
    const first = await create(tuesdayDate, "Tue", "10:30 AM");
    assert.equal(first.status, 201);
    const firstData = await first.json();
    assert.equal(firstData.date, tuesdayDate);
    assert.equal(firstData.day, "Tue");

    const duplicate = await create(tuesdayDate, "Tue", "10:30 AM");
    assert.equal(duplicate.status, 409);

    const raceResults = await Promise.all([
      create(tuesdayDate, "Tue", "11:30 AM"),
      create(tuesdayDate, "Tue", "11:30 AM"),
    ]);
    assert.deepEqual(raceResults.map((response) => response.status).sort(), [201, 409]);

    const differentDay = await create(wednesdayDate, "Wed", "10:30 AM");
    assert.equal(differentDay.status, 201);
    const differentDayData = await differentDay.json();

    const booked = await request("/bookings", ownerToken, {
      method: "POST",
      body: JSON.stringify({
        slotId: differentDayData.id,
        studentName: "Sessions Integration Test",
        email: "sessions-integration@example.test",
        notes: "Persisted booking details",
      }),
    });
    assert.equal(booked.status, 201);
    const bookedData = await booked.json();

    const bookingDetailsResponse = await request(
      `/bookings/${differentDayData.id}`,
      ownerToken,
    );
    assert.equal(bookingDetailsResponse.status, 200);
    const bookingDetails = await bookingDetailsResponse.json();
    assert.equal(bookingDetails.bookingId, bookedData.booking.bookingId);
    assert.equal(bookingDetails.studentName, "Sessions Integration Test");
    assert.equal(bookingDetails.notes, "Persisted booking details");

    const firstList = await request("/weekly", ownerToken);
    const firstListData = await firstList.json();
    const visibleSlots = firstListData.filter((slot) => (
      [tuesdayDate, wednesdayDate].includes(slot.date)
      && ["10:30 AM", "11:30 AM"].includes(slot.time)
    ));
    assert.equal(visibleSlots.length, 3);

    const refreshedList = await request("/weekly", ownerToken);
    assert.equal(refreshedList.status, 200);
    assert.deepEqual(await refreshedList.json(), firstListData);

    const otherMentorList = await request("/weekly", otherMentorToken);
    const otherMentorSlots = await otherMentorList.json();
    assert.equal(otherMentorList.status, 200);
    assert.equal(otherMentorSlots.some((slot) => (
      [tuesdayDate, wednesdayDate].includes(slot.date)
      && ["10:30 AM", "11:30 AM"].includes(slot.time)
    )), false);

    const cancelled = await request(
      `/bookings/${bookedData.booking.bookingId}/cancel`,
      ownerToken,
      { method: "POST", body: JSON.stringify({}) },
    );
    assert.equal(cancelled.status, 200);
    const afterCancellation = await request("/weekly", ownerToken);
    const restoredSlot = (await afterCancellation.json()).find(
      (slot) => slot.id === differentDayData.id,
    );
    assert.equal(restoredSlot.status, "Available");
  } finally {
    await pool.query(
      "DELETE FROM mentor_session_slots WHERE mentor_id = $1 AND slot_date = ANY($2::date[])",
      [owner.mentor_id, [tuesdayDate, wednesdayDate]],
    );
  }
});
