/// <reference types="cypress" />

/**
 * Transaction View Acceptance Tests
 *
 * Covers:
 *  - Viewing a transaction detail page
 *  - Liking a transaction (like count increments and button disables)
 *  - Adding a comment (comment appears in the list)
 *  - Accepting / rejecting a pending payment request
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 * and the database task helpers for seeding and querying test data.
 */

describe('Transaction View', () => {
  // Seed the DB once per spec run
  before(() => {
    cy.task('db:seed');
  });

  // Log in before each test case
  beforeEach(() => {
    // Use the XState login helper (default user from seed)
    cy.loginByXstate('user1');
    // Ensure we are on the home feed where transactions are listed
    cy.visit('/');
  });

  /**
   * Helper to open the first transaction in the feed.
   * Returns the transaction id extracted from the data-test attribute.
   */
  const openFirstTransaction = (): Cypress.Chainable<string> => {
    // Transaction items have data-test="transaction-item-<id>"
    return cy
      .get('[data-test^=transaction-item-]')
      .first()
      .invoke('attr', 'data-test')
      .then((attr) => {
        const id = attr?.replace('transaction-item-', '');
        if (!id) {
          throw new Error('Unable to extract transaction id from data-test attribute');
        }
        // Click the item to navigate to the detail view
        cy.get(`[data-test=transaction-item-${id}]`).click();
        return cy.wrap(id);
      });
  };

  it('displays transaction details correctly', () => {
    openFirstTransaction().then((transactionId) => {
      // Header should be visible
      cy.getBySel('transaction-detail-header')
        .should('be.visible')
        .and('contain', 'Transaction Detail');

      // Verify the transaction container is rendered
      cy.get(`[data-test=transaction-item-${transactionId}]`).should('be.visible');

      // Basic fields – avatar group, title, description, amount
      cy.get(`[data-test=transaction-item-${transactionId}]`).within(() => {
        cy.get('img[alt="sender"]').should('exist');
        cy.get('img[alt="receiver"]').
