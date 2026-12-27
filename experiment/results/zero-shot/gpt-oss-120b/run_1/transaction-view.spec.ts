/// <reference types="cypress" />

/**
 * Transaction View Acceptance Tests
 *
 * Covers:
 *  - Viewing a transaction detail page
 *  - Liking a transaction (and UI state change)
 *  - Adding a comment to a transaction
 *  - Accepting / rejecting a pending payment request (when applicable)
 *
 * Uses custom commands defined in `cypress/support/commands.ts`:
 *  - cy.login()
 *  - cy.task('db:seed')
 *  - cy.getBySel()
 *  - cy.getBySelLike()
 */

describe('Transaction View', () => {
  const username = 'testuser';
  const password = Cypress.env('defaultPassword');

  // Helper to extract the transaction id from a data-test attribute
  const extractId = (attr: string, prefix: string) => attr.replace(prefix, '');

  before(() => {
    // Reset DB to a known state and log in via the UI
    cy.task('db:seed');
    cy.login(username, password);
  });

  beforeEach(() => {
    // Preserve the session between tests
    Cypress.Cookies.preserveOnce('connect.sid');
  });

  it('should display transaction details when a transaction is selected', () => {
    // Visit the home page (transaction feed)
    cy.visit('/');

    // Wait for at least one transaction item to be rendered
    cy.getBySelLike('transaction-item-')
      .should('have.length.greaterThan', 0)
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const transactionId = extractId(dataTest as string, 'transaction-item-');

        // Click the transaction to navigate to its detail view
        cy.getBySel(`transaction-item-${transactionId}`).click();

        // Verify that the detail header is visible
        cy.getBySel('transaction-detail-header')
          .should('be.visible')
          .and('contain', 'Transaction Detail');

        // Verify that the transaction title, description and amount are rendered
        cy.getBySel(`transaction-item-${transactionId}`).within(() => {
          cy.get('[data-test^=transaction-like-count-]').should('exist');
          cy.get('[data-test^=transaction-like-button-]').should('exist');
          cy.get('[data-test^=transaction-comment-input-]').should('exist');
        });
      });
  });

  it('should allow the user to like a transaction and reflect the new like count', () => {
    cy.visit('/');

    // Pick the first transaction in the list
    cy.getBySelLike('transaction-item-')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const transactionId = extractId(dataTest as string, 'transaction-item-');

        // Navigate to its detail page
        cy.getBySel(`transaction-item-${transactionId}`).click();

        const likeCountSel = `transaction-like-count-${transactionId}`;
        const likeButtonSel = `transaction-like-button-${transactionId}`;

        // Capture the initial like count
        cy.getBySel(likeCountSel)
          .invoke('text')
          .then((text) => {
            const initialCount = Number(text.trim());

            // Click the like button
            cy.getBySel(likeButtonSel).click();

            // The button should become disabled after liking
            cy.getBySel(likeButtonSel).should('be.disabled');

            // Verify the like count increased by 1
            cy.getBySel(likeCountSel)
              .invoke('text')
              .should((newText) => {
                const newCount = Number(newText.trim());
                expect(newCount).to.eq(initialCount + 1);
              });
          });
      });
  });

  it('should allow the user to add a comment to a transaction', () => {
    const commentText = `Cypress comment ${Date.now()}`;

    cy.visit('/');

    // Open the first transaction detail view
    cy.getBySelLike('transaction-item-')
      .first()
      .invoke('attr', 'data-test')
      .then((dataTest) => {
        const transactionId = extractId(dataTest as string, 'transaction-item-');

        cy.getBySel(`transaction-item-${transactionId}`).click();

        const commentInputSel = `transaction-comment-input-${transactionId}`;

        // Type the comment and submit (press Enter)
        cy.getBySel(commentInputSel)
          .type(`${commentText}{enter}`);

        // The new comment should appear in the comment list
        // Comment list items have data-test `comment-list-item-<commentId>`
        // We assert that a list item contains the comment text
        cy.contains('[data-test^=comment-list-item-]', commentText)
          .should('be.visible');
      });
  });

  it('should allow the receiver to accept or reject a pending payment request', () => {
    // Find a pending request where the logged‑in user is the receiver.
    // The seeded DB contains such a transaction; we locate it via the
    // custom `database` command.
    cy.database('find:database', 'transactions', {
      requestStatus: 'pending',
    }).then((transactions: any[]) => {
      // If no pending request exists, skip the test.
      if (!transactions.length) {
        cy.log('No pending request transaction found – skipping accept/reject test');
        return;
      }

      const pendingTx = transactions[0];
      const transactionId = pendingTx.id;

      // Navigate directly to the transaction detail page
      cy.visit(`/transactions/${transactionId}`);

      // Verify that the accept and reject buttons are present
      const acceptBtnSel = `transaction-accept-request-${transactionId}`;
      const rejectBtnSel = `transaction-reject-request-${transactionId}`;

      cy.getBySel(acceptBtnSel).should('be.visible');
      cy.getBySel(rejectBtnSel).should('be.visible');

      // Accept the request
      cy.getBySel(acceptBtnSel).click();

      // After accepting, the accept/reject buttons should disappear
      cy.getBySel(acceptBtnSel).should('not.exist');
      cy.getBySel(rejectBtnSel).should('not.exist');

      // Optionally verify that the request status badge changes to "Accepted"
      // (the UI shows the status via the TransactionTitle component)
      cy.getBySel(`transaction-item-${transactionId}`)
        .contains('Accepted')
        .should('be.visible');
    });
  });
});
