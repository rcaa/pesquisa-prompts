/// <reference types="cypress" />

/**
 * Transaction View Acceptance Tests
 *
 * Covers:
 *  - Viewing a transaction detail page
 *  - Liking a transaction
 *  - Adding a comment to a transaction
 *  - Accepting / rejecting a pending payment request (receiver flow)
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *  - cy.loginByXstate()
 *  - cy.loginByApi()
 *  - cy.database()
 *  - cy.getBySel() / cy.getBySelLike()
 */

describe('Transaction View', () => {
  // Seed the DB once for the whole suite
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Helper to open the first transaction in the feed and expose its id as an alias.
   */
  const openFirstTransaction = () => {
    // Grab the first transaction item, extract its id and click it
    cy.getBySelLike('transaction-item')
      .first()
      .as('firstTxItem')
      .invoke('attr', 'data-test')
      .then((attr) => {
        // data-test format: transaction-item-<id>
        const id = attr?.replace('transaction-item-', '');
        if (!id) {
          throw new Error('Could not extract transaction id from data-test attribute');
        }
        cy.wrap(id).as('transactionId');
      });

    cy.get('@firstTxItem').click();

    // Verify we are on the detail page
    cy.location('pathname').should('include', '/transactions/');
    cy.getBySel('transaction-detail-header').should('be.visible');
  };

  /**
   * Before each test we log in as a regular user (user1) and ensure the feed is loaded.
   */
  beforeEach(() => {
    // `user1` is part of the seeded data set
    cy.loginByXstate('user1');
    // Wait for the transaction feed to be rendered
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 1)
      .and('be.visible');
  });

  it('displays transaction details when a transaction is selected', () => {
    openFirstTransaction();

    // The transaction detail component should render the core UI pieces
    cy.get('[data-test^=transaction-item-]').should('exist');
    cy.get('[data-test^=transaction-like-count-]').should('exist');
    cy.get('[data-test^=transaction-comment-input-]').should('exist');
  });

  it('allows the user to like a transaction', () => {
    openFirstTransaction();

    // Capture the initial like count
    cy.get('[data-test^=transaction-like-count-]')
      .first()
      .invoke('text')
      .then((text) => {
        const initialCount = Number(text.trim());

        // Intercept the like request
        cy.server();
        cy.route('POST', '/likes/*').as('likeRequest');

        // Click the like button
        cy.get('[data-test^=transaction-like-button-]').first().click();

        // Wait for the backend call to finish
        cy.wait('@likeRequest');

        // Verify the UI count increased by one
        cy.get('[data-test^=transaction-like-count-]')
          .first()
          .should(($cnt) => {
            const newCount = Number($cnt.text().trim());
            expect(newCount).to.eq(initialCount + 1);
          });
      });
  });

  it('allows the user to comment on a transaction', () => {
    const commentText = `Cypress comment ${Date.now()}`;

    openFirstTransaction();

    // Intercept the comment POST request
    cy.server();
    cy.route('POST', '/comments/*').as('commentRequest');

    // Type the comment and submit (Formik submits on Enter)
    cy.get('[data-test^=transaction-comment-input-]')
      .first()
      .type(`${commentText}{enter}`);

    // Wait for the request to complete
    cy.wait('@commentRequest');

    // The new comment should appear in the comment list
    cy.get('[data-test^=comment-list-item-]')
      .contains(commentText)
      .should('be.visible');
  });

  describe('Payment request handling (receiver flow)', () => {
    /**
     * This suite logs in as a user that is the *receiver* of a pending request.
     * It queries the seeded DB for such a transaction, navigates directly to its
     * detail page, and then tests both accept and reject actions.
     */
    const receiverUsername = 'user2'; // assumed to exist in seed data

    beforeEach(() => {
      // Log in via API so we have the user payload (including id)
      cy.loginByApi(receiverUsername).then((loginResp) => {
        const receiverId = loginResp.body.user.id as string;
        cy.wrap(receiverId).as('receiverId');
      });
    });

    const navigateToPendingRequest = () => {
      // Find a pending transaction where the logged‑in user is the receiver
      cy.get<string>('@receiverId').then((receiverId) => {
        cy.database('filter', 'transactions', {
          requestStatus: 'pending',
          receiverId,
        }).then((transactions) => {
          expect(transactions).to.have.length.greaterThan(0);
          const tx = transactions[0];
          const txId = tx.id as string;
          cy.wrap(txId).as('pendingTxId');

          // Visit the detail page directly
          cy.visit(`/transactions/${txId}`);

          // Ensure the accept/reject buttons are present
          cy.get(`[data-test="transaction-accept-request-${txId}"]`).should('be.visible');
          cy.get(`[data-test="transaction-reject-request-${txId}"]`).should('be.visible');
        });
      });
    };

    it('allows the receiver to accept a pending payment request', () => {
      navigateToPendingRequest();

      cy.get<string>('@pendingTxId').then((txId) => {
        // Intercept the PATCH request that updates the request status
        cy.server();
        cy.route('PATCH', `/transactions/${txId}`).as('updateRequest');

        // Click the Accept button
        cy.get(`[data-test="transaction-accept-request-${txId}"]`).click();

        // Wait for the backend update
        cy.wait('@updateRequest');

        // After acceptance the action buttons should disappear
        cy.get(`[data-test="transaction-accept-request-${txId}"]`).should('not.exist');
        cy.get(`[data-test="transaction-reject-request-${txId}"]`).should('not.exist');
      });
    });

    it('allows the receiver to reject a pending payment request', () => {
      navigateToPendingRequest();

      cy.get<string>('@pendingTxId').then((txId) => {
        // Intercept the PATCH request that updates the request status
        cy.server();
        cy.route('PATCH', `/transactions/${txId}`).as('updateRequest');

        // Click the Reject button
        cy.get(`[data-test="transaction-reject-request-${txId}"]`).click();

        // Wait for the backend update
        cy.wait('@updateRequest');

        // After rejection the action buttons should disappear
        cy.get(`[data-test="transaction-accept-request-${txId}"]`).should('not.exist');
        cy.get(`[data-test="transaction-reject-request-${txId}"]`).should('not.exist');
      });
    });
  });
});
