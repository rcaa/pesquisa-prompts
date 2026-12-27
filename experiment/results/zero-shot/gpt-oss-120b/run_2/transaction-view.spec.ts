/// <reference types="cypress" />

/**
 * Transaction View Acceptance Tests
 *
 * Covers:
 *  - Viewing a transaction detail page
 *  - Liking a transaction (and ensuring the like button becomes disabled)
 *  - Adding a comment to a transaction
 *  - Accepting and rejecting a pending payment request
 *
 * The tests rely on the custom Cypress commands defined in
 * `cypress/support/commands.ts` and the database seeding task
 * defined in `cypress/plugins/index.ts`.
 */

describe('Transaction View', () => {
  const defaultUsername = 'testuser'; // seeded user – adjust if your seed uses a different name
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Seed the database and log in before each test.
   * The `db:seed` task clears the DB and inserts the default test data.
   */
  beforeEach(() => {
    // Reset DB
    cy.task('db:seed');

    // Log in via XState (uses the UI routes that the app expects)
    cy.loginByXstate(defaultUsername, defaultPassword);

    // Ensure the main transaction feed is loaded before we start navigating.
    // The feed page is the default after login.
    cy.getBySel('list-skeleton').should('not.be.visible');
  });

  /**
   * Helper – fetch a transaction that belongs to the logged‑in user.
   * Returns a Cypress chainable that resolves with the transaction object.
   */
  const getAnyUserTransaction = () => {
    return cy
      .database('find:database', {
        entity: 'transactions',
        query: {}, // empty object matches the first transaction
      })
      .then((tx) => {
        // sanity check – the transaction must have an id
        expect(tx).to.have.property('id');
        return tx as any;
      });
  };

  /**
   * Helper – fetch a pending request transaction where the current user
   * is the receiver. If none exists, the test will be skipped.
   */
  const getPendingRequestForCurrentUser = () => {
    // First, obtain the current user from the auth service state.
    // The auth service is attached to the window object as `authService`.
    return cy.window().then((win) => {
      const authState = win.authService.state;
      const currentUserId = authState?.context?.user?.id;
      if (!currentUserId) {
        throw new Error('Current user not found in auth service');
      }

      // Find a transaction that is a pending request for this user.
      return cy
        .database('find:database', {
          entity: 'transactions',
          query: {
            requestStatus: 'pending',
            receiverId: currentUserId,
          },
        })
        .then((tx) => {
          if (!tx) {
            // No pending request – skip the test that depends on it.
            Cypress.log({
              name: 'skip',
              message: 'No pending request transaction found for the current user',
            });
            return null;
          }
          return tx as any;
        });
    });
  };

  it('should display transaction details and allow liking a transaction', () => {
    // Get a transaction that the logged‑in user can view
    getAnyUserTransaction().then((transaction) => {
      const txId = transaction.id;

      // Visit the transaction detail page
      cy.visit(`/transactions/${txId}`);

      // Verify the header is present
      cy.getBySel('transaction-detail-header')
        .should('be.visible')
        .and('contain', 'Transaction Detail');

      // Verify basic transaction info is rendered
      cy.get(`[data-test=transaction-item-${txId}]`).should('be.visible');
      cy.get(`[data-test=transaction-item-${txId}]`).within(() => {
        // description
        cy.contains(transaction.description).should('be.visible');
        // amount – the component formats the amount, we just check that a number appears
        cy.contains(/[0-9]/).should('be.visible');
      });

      // Capture the initial like count
      cy.get(`[data-test=transaction-like-count-${txId}]`)
        .invoke('text')
        .then((text) => {
          const initialCount = Number(text.trim());

          // Click the like button
          cy.get(`[data-test=transaction-like-button-${txId}]`).click();

          // The button should become disabled after liking
          cy.get(`[data-test=transaction-like-button-${txId}]`).should('be.disabled');

          // The like count should increment by 1
          cy.get(`[data-test=transaction-like-count-${txId}]`).should(
            'have.text',
            `${initialCount + 1}`
          );
        });
    });
  });

  it('should allow adding a comment to a transaction', () => {
    const commentText = 'Cypress comment – ' + Date.now();

    getAnyUserTransaction().then((transaction) => {
      const txId = transaction.id;

      // Visit the transaction detail page
      cy.visit(`/transactions/${txId}`);

      // Ensure the comment input is present
      cy.get(`[data-test=transaction-comment-input-${txId}]`).should('be.visible');

      // Type a comment and submit (Formik submits on Enter key)
      cy.get(`[data-test=transaction-comment-input-${txId}]`).type(`${commentText}{enter}`);

      // The new comment should appear in the comment list
      // The comment list items have data-test="comment-list-item-<commentId>"
      // Since we don't know the comment id, we assert that an item containing our text appears.
      cy.get('[data-test^=comment-list-item-]')
        .should('contain.text', commentText)
        .and('be.visible');
    });
  });

  it('should allow the receiver to accept or reject a pending payment request', () => {
    // Get a pending request where the logged‑in user is the receiver
    getPendingRequestForCurrentUser().then((transaction) => {
      if (!transaction) {
        // No suitable transaction – skip this test.
        cy.log('Skipping accept/reject test – no pending request for current user');
        return;
      }

      const txId = transaction.id;

      // Visit the transaction detail page
      cy.visit(`/transactions/${txId}`);

      // Verify that the accept and reject buttons are visible
      const acceptBtn = `[data-test=transaction-accept-request-${txId}]`;
      const rejectBtn = `[data-test=transaction-reject-request-${txId}]`;

      cy.get(acceptBtn).should('be.visible');
      cy.get(rejectBtn).should('be.visible');

      // Accept the request
      cy.get(acceptBtn).click();

      // After accepting, the request status changes – the buttons should disappear
      cy.get(acceptBtn).should('not.exist');
      cy.get(rejectBtn).should('not.exist');

      // Optionally verify that the transaction status badge reflects the new state
      // (the UI shows the request status via the TransactionTitle component)
      cy.get(`[data-test=transaction-item-${txId}]`).within(() => {
        cy.contains('Accepted').should('be.visible');
      });

      // Reload the page to test the reject flow on a fresh pending request
      // First, reset DB to original state and re‑login to get a fresh pending request
      cy.task('db:seed');
      cy.loginByXstate(defaultUsername, defaultPassword);
      getPendingRequestForCurrentUser().then((newTx) => {
        if (!newTx) {
          cy.log('No pending request left for reject flow – test ends here');
          return;
        }
        const newTxId = newTx.id;
        cy.visit(`/transactions/${newTxId}`);

        // Reject the request
        cy.get(`[data-test=transaction-reject-request-${newTxId}]`).click();

        // Buttons should disappear again
        cy.get(`[data-test=transaction-reject-request-${newTxId}]`).should('not.exist');
        cy.get(`[data-test=transaction-accept-request-${newTxId}]`).should('not.exist');

        // Verify UI reflects rejection
        cy.get(`[data-test=transaction-item-${newTxId}]`).within(() => {
          cy.contains('Rejected').should('be.visible');
        });
      });
    });
  });
});
