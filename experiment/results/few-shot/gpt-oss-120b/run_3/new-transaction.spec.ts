/// <reference types="cypress" />

/**
 * Cypress Real World App – New Transaction feature tests
 *
 * Covers:
 *  • Contact search & selection
 *  • Payment & Request transaction flows
 *  • Form validation (required amount & description)
 *  • Post‑creation UI (step three) and persistence verification
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *  – cy.login()
 *  – cy.database()
 *  – cy.getBySel() / cy.getBySelLike()
 */

describe('New Transaction Flow', () => {
  // -------------------------------------------------------------------------
  // Global test data
  // -------------------------------------------------------------------------
  const primaryUser = { username: 'testuser' }; // seeded default user
  const contactUser = { username: 'testuser2' }; // another seeded user

  // -------------------------------------------------------------------------
  // Hooks
  // -------------------------------------------------------------------------
  beforeEach(() => {
    // Reset & seed the in‑memory DB
    cy.task('db:seed');

    // Resolve the two users we will work with and
