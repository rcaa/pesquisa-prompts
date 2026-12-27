/// <reference types="cypress" />

/**
 * Transaction View Acceptance Tests
 *
 * Covers:
 *  - Viewing a transaction detail page
 *  - Liking a transaction
 *  - Adding a comment to a transaction
 *  - Accepting / rejecting a pending payment request (when applicable)
 *
 * The tests rely on the custom commands defined in `cypress/support/commands.ts`
 * and the database helper tasks defined in `cypress/plugins/index.ts`.
 */

describe('Transaction View', () => {
  // Seed the DB once for the whole suite
  before(() => {
    cy.task('db:seed');
  });

  // Log in before each test – the seed creates a user called `testuser1`
  beforeEach(() => {
    cy.loginByXstate('testuser1');
    // Ensure we start from the transaction list page
    cy.visit('/');
    // Wait for the list to be rendered
    cy.getBySelLike('transaction-item-')
      .should('have.length.greaterThan', 0);
  });

  /**
   * Helper – opens the first transaction in the list and returns its id.
   */
  const openFirstTransaction = (): Cypress.Chainable<string> => {
    return cy
      .getBySelLike('transaction-item-')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        // data-test looks like "transaction-item-<id>"
        const transactionId = dataTest?.replace('transaction-item-', '');
        if (!transactionId) {
          throw new Error('Could not extract transaction id from data-test attribute');
        }
        // Click to navigate to the detail view
        cy.getBySel(`transaction-item-${transactionId}`).click();
        // Verify we are on the detail page
        cy.getBySel('transaction-detail-header')
          .should('be.visible')
          .and('contain', 'Transaction Detail');
        return transactionId;
      });
  };

  it('should display transaction details correctly', () => {
    openFirstTransaction().then((transactionId) => {
      // Basic assertions on the detail view
      cy.getBySel(`transaction-item-${transactionId}`).should('be.visible');
      cy.getBySel(`transaction-like-count-${transactionId}`).should('exist');
      cy.getBySel(`transaction-like-button-${transactionId}`).should('be.enabled');
      cy.get(`[data-test=transaction-comment-input-${transactionId}]`).should('exist');
    });
  });

  it('should allow the user to like a transaction', () => {
    openFirstTransaction().then((transactionId) => {
      const likeCountSel = `transaction-like-count-${transactionId}`;
      const likeButtonSel = `transaction-like-button-${transactionId}`;

      // Capture the initial like count
      cy.getBySel(likeCountSel)
        .invoke('text')
        .then((text) => {
          const initialCount = Number(text.trim()) || 0;

          // Click the like button
          cy.getBySel(likeButtonSel).click();

          // The button becomes disabled after a successful like
          cy.getBySel(likeButtonSel).should('be.disabled');

          // Verify the count increased by 1
          cy.getBySel(likeCountSel)
            .should('have.text', `${initialCount + 1}`);
        });
    });
  });

  it('should allow the user to add a comment to a transaction', () => {
    const commentText = `Cypress comment ${Date.now()}`;

    openFirstTransaction().then((transactionId) => {
      const commentInputSel = `transaction-comment-input-${transactionId}`;

      // Type the comment and submit (press Enter)
      cy.get(`[data-test=${commentInputSel}]`).type(`${commentText}{enter}`);

      // The comment list appears after the comment is posted
      cy.getBySelLike('comment-list-item-')
        .should('contain', commentText);
    });
  });

  it('should allow the receiver to accept or reject a pending payment request', () => {
    // Find a pending request where the current user is the receiver.
    // If none exists, the test will be skipped.
    cy.database('find:database', {
      entity: 'transactions',
      query: { requestStatus: 'pending' },
    }).then((transactions: any[]) => {
      const pendingTx = transactions.find((tx) => tx.receiver?.username === 'testuser1');

      if (!pendingTx) {
        // No suitable transaction – skip the test gracefully.
        cy.log('No pending request for the logged‑in user; skipping accept/reject test');
        return;
      }

      const transactionId = pendingTx.id;

      // Navigate directly to the transaction detail page
      cy.visit(`/transactions/${transactionId}`);

      // Ensure the accept / reject buttons are visible
      const acceptBtn = `transaction-accept-request-${transactionId}`;
      const rejectBtn = `transaction-reject-request-${transactionId}`;

      cy.getBySel(acceptBtn).should('be.visible');
      cy.getBySel(rejectBtn).should('be.visible');

      // Accept the request
      cy.getBySel(acceptBtn).click();

      // After acceptance the buttons should disappear (state changes to success)
      cy.getBySel(acceptBtn).should('not.exist');
      cy.getBySel(rejectBtn).should('not.exist');

      // Verify the transaction status badge updates (optional – depends on UI)
      // Example: a status chip with text "Accepted"
      cy.getBySel(`transaction-item-${transactionId}`)
        .should('contain', 'Accepted');
    });
  });
});
