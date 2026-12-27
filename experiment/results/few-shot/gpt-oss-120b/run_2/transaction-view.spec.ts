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
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *  - cy.loginByXstate()
 *  - cy.switchUser()
 *  - cy.createTransaction()
 *  - cy.database()
 *  - cy.getBySel / cy.getBySelLike()
 */

describe('Transaction View', () => {
  const userA = { username: 'user1' };
  const userB = { username: 'user2' };
  const defaultPassword = Cypress.env('defaultPassword');

  before(() => {
    // Reset & seed the test database once for the whole suite
    cy.task('db:seed');
  });

  /**
   * Helper – navigate to a transaction detail page given its id.
   */
  const openTransactionDetail = (transactionId: string) => {
    // The list view uses a data-test that contains the id, e.g. `transaction-item-<id>`
    cy.getBySelLike(`transaction-item-${transactionId}`).click();
    // Verify we are on the detail page
    cy.getBySel('transaction-detail-header')
      .should('be.visible')
      .and('contain', 'Transaction Detail');
  };

  /**
   * Scenario 1 – View a transaction and like it.
   */
  it('should display transaction details and allow liking a transaction', () => {
    // Log in as userA
    cy.loginByXstate(userA.username, default
