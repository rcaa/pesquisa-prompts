/// <reference types="cypress" />

/**
 * Transaction View acceptance tests for Cypress Real World App
 *
 * Covers:
 *  - Viewing a transaction detail page
 *  - Liking a transaction (and verifying like count updates)
 *  - Adding a comment to a transaction
 *  - Accepting a pending payment request
 *  - Rejecting a pending payment request
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *  - cy.loginByXstate(username, password?)
 *  - cy.getBySel(selector)
 *  - cy.getBySelLike(selector)
 *  - cy.database(operation, entity, query, logTask?)
 *
 * The backend test‑data routes expose a `seed` endpoint and a generic
 * `GET /testData/:entity` endpoint that returns all records for a given
 * entity.  The `db:seed` task is used to reset the DB before the suite.
 */

describe('Transaction View', () => {
  const username = 'testuser'; // default seeded user
  const password = Cypress.env('defaultPassword');

  /**
   * Seed the database once for the whole suite and log in before each test.
   */
  before(() => {
    // Reset DB to a known state
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Ensure we start each test with a fresh authenticated session
    cy.loginByXstate(username, password);
    // Wait for the main transaction feed to be ready
    cy.getBySel('list-skeleton').should('not.be.visible');
    cy.getBySelLike('transaction-item-').should('have.length.greaterThan', 0);
  });

  /**
   * Helper – navigate to a transaction detail page given its id.
   */
  const visitTransactionDetail = (transactionId: string) => {
    // The UI uses a route like `/transactions/:transactionId`
    cy.visit(`/transactions/${transactionId}`);
    // Ensure the detail header is present
    cy.getBySel('transaction-detail-header').should('be.visible');
  };

  /**
   * 1️⃣ View transaction details
   */
  it('should display transaction details when a transaction is selected', () => {
    // Click the first transaction in the feed
    cy.getBySelLike('transaction-item-')
      .first()
      .invoke('attr', 'data-test')
      .then((attr) => {
        // attr looks like "transaction-item-<id>"
        const transactionId = attr?.replace('transaction-item-', '');
        expect(transactionId).to.exist;
        cy.wrap(transactionId).as('selectedTxId');
        cy.getBySelLike(`transaction-item-${transactionId}`).click();
      });

    // Verify the detail view loads
    cy.get('@selectedTxId').then((txId) => {
      cy.getBySel('transaction-detail-header').should('contain', 'Transaction Detail');
      cy.get(`[data-test=transaction-item-${txId}]`).should('be.visible');
    });
  });

  /**
   * 2️⃣ Like a transaction and verify the like count increments
   */
  it('should like a transaction and update the like count', () => {
    // Pick a transaction from the list
    cy.getBySelLike('transaction-item-')
      .first()
      .invoke('attr', 'data-test')
      .then((attr) => {
        const txId = attr?.replace('transaction-item-', '');
        expect(txId).to.exist;
        cy.wrap(txId).as('txId');
        cy.getBySelLike(`transaction-item-${txId}`).click();
      });

    cy.get('@txId').then((txId) => {
      const likeCountSel = `[data-test=transaction-like-count-${txId}]`;
      const likeBtnSel = `[data-test=transaction-like-button-${txId}]`;

      // Capture the initial like count
      cy.get(likeCountSel)
        .invoke('text')
        .then((text) => {
          const initialCount = Number(text.trim()) || 0;

          // Intercept the like request
          cy.server();
          cy.route('POST', `/likes/${txId}`).as('likeRequest');

          // Click the like button
          cy.get(likeBtnSel).should('not.be.disabled').click();

          // Wait for the backend call to finish
          cy.wait('@likeRequest');

          // Verify the UI reflects the new count and button becomes disabled
          cy.get(likeCountSel).should('have.text', `${initialCount + 1}`);
          cy.get(likeBtnSel).should('be.disabled');
        });
    });
  });

  /**
   * 3️⃣ Add a comment to a transaction
   */
  it('should add a comment to a transaction', () => {
    // Choose a transaction
    cy.getBySelLike('transaction-item-')
      .first()
      .invoke('attr', 'data-test')
      .then((attr) => {
        const txId = attr?.replace('transaction-item-', '');
        expect(txId).to.exist;
        cy.wrap(txId).as('txId');
        cy.getBySelLike(`transaction-item-${txId}`).click();
      });

    cy.get('@txId').then((txId) => {
      const commentInputSel = `[data-test=transaction-comment-input-${txId}]`;
      const commentText = `Cypress comment ${Date.now()}`;

      // Intercept the comment POST request
      cy.server();
      cy.route('POST', `/comments/${txId}`).as('postComment');

      // Type the comment and submit (Enter key triggers Formik submit)
      cy.get(commentInputSel).type(`${commentText}{enter}`);

      // Wait for the request to complete
      cy.wait('@postComment');

      // The new comment should appear in the comment list
      cy.contains(commentText).should('be.visible');
    });
  });

  /**
   * Helper – fetch a pending request transaction where the logged‑in user is the receiver.
   */
  const getPendingRequestForCurrentUser = (): Cypress.Chainable<any> => {
    // Resolve the current user id from the auth service
    return cy.window({ log: false }).then((win) => {
      const user = (win as any).authService.state.context.user;
      expect(user).to.have.property('id');
      const userId = user.id;

      // Query the seeded DB for a pending request where this user is the receiver
      return cy
        .task('find:database', {
          entity: 'transactions',
          query: { requestStatus: 'pending', receiverId: userId },
        })
        .then((tx) => {
          // If none exist, the test will be skipped
          if (!tx) {
            Cypress.log({
              name: 'skip',
              message: 'No pending request transaction found for the current user',
            });
            return null;
          }
          return tx;
        });
    });
  };

  /**
   * 4️⃣ Accept a pending payment request
   */
  it('should accept a pending payment request', () => {
    getPendingRequestForCurrentUser().then((tx) => {
      if (!tx) {
        // Skip the test gracefully when no suitable transaction exists
        return cy.log('Skipping accept‑request test – no pending request for user');
      }

      const txId = tx.id;
      visitTransactionDetail(txId);

      const acceptBtnSel = `[data-test=transaction-accept-request-${txId}]`;
      const rejectBtnSel = `[data-test=transaction-reject-request-${txId}]`;

      // Intercept the PATCH request that updates the request status
      cy.server();
      cy.route('PATCH', `/transactions/${txId}`).as('updateRequest');

      // Click Accept
      cy.get(acceptBtnSel).should('be.visible').click();

      // Wait for the backend update
      cy.wait('@updateRequest');

      // After acceptance the accept/reject buttons should disappear
      cy.get(acceptBtnSel).should('not.exist');
      cy.get(rejectBtnSel).should('not.exist');

      // Optionally verify the UI reflects the new status (e.g., no pending badge)
      // The component does not render status text, so we just ensure buttons are gone.
    });
  });

  /**
   * 5️⃣ Reject a pending payment request
   */
  it('should reject a pending payment request', () => {
    getPendingRequestForCurrentUser().then((tx) => {
      if (!tx) {
        // Skip the test gracefully when no suitable transaction exists
        return cy.log('Skipping reject‑request test – no pending request for user');
      }

      const txId = tx.id;
      visitTransactionDetail(txId);

      const acceptBtnSel = `[data-test=transaction-accept-request-${txId}]`;
      const rejectBtnSel = `[data-test=transaction-reject-request-${txId}]`;

      // Intercept the PATCH request that updates the request status
      cy.server();
      cy.route('PATCH', `/transactions/${txId}`).as('updateRequest');

      // Click Reject
      cy.get(rejectBtnSel).should('be.visible').click();

      // Wait for the backend update
      cy.wait('@updateRequest');

      // After rejection the accept/reject buttons should disappear
      cy.get(acceptBtnSel).should('not.exist');
      cy.get(rejectBtnSel).should('not.exist');
    });
  });
});
