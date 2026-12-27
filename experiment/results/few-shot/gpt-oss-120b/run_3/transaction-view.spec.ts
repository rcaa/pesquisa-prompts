/// <reference types="cypress" />

/**
 * Transaction View – Cypress Real World App
 *
 * Covers:
 *  • Viewing a transaction detail page
 *  • Liking a transaction
 *  • Adding a comment
 *  • Accepting / rejecting a pending payment request
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 * and the API routes exposed by the backend.
 */

describe('Transaction View', () => {
  const defaultUser = 'user1'; // seeded user – password comes from env defaultPassword
  const receiverUser = 'user2'; // user that receives a pending request in the seed data
  const commentText = 'Cypress comment';

  beforeEach(() => {
    // Reset & seed the DB, then log in via XState (fast & reliable)
    cy.task('db:seed');
    cy.login
